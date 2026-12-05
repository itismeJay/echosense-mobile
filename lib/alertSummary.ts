import { getExactTranscript, getMatchedTermLabels, severityReasonLabel } from './alertEvidence.ts';
import type { Alert } from './types.ts';

// Plain-language helpers for the teacher-facing alert summary. Every field is
// optional: whatever the backend did not send is skipped, never guessed.

export const AUTOMATED_REVIEW_LINE = 'Automated alert, needs human review.';

export const WHAT_TO_DO = [
  'Check on the students involved.',
  'Talk to them privately.',
  'Refer to the counselor if it repeats or is a threat.',
] as const;

export interface TextSegment {
  text: string;
  match: boolean;
}

function record(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Monitored words for highlighting: matched_terms, else term_categories, else detected_words. */
export function getHighlightTerms(alert: Alert): string[] {
  const fromCategories = Object.values(
    alert.severity_evidence?.term_categories ?? {}
  ).flat();
  const terms = [
    ...getMatchedTermLabels(alert),
    ...fromCategories,
    ...(alert.detected_words ?? []),
  ]
    .map((term) => (typeof term === 'string' ? term.trim() : ''))
    .filter((term) => term.length > 0);
  return [...new Set(terms.map((term) => term.toLowerCase()))];
}

/** Splits text into plain and matched parts (case-insensitive, longest term first). */
export function highlightSegments(text: string, terms: string[]): TextSegment[] {
  const usable = [...new Set(terms.map((t) => t.trim()).filter(Boolean))].sort(
    (a, b) => b.length - a.length
  );
  if (!text || usable.length === 0) return text ? [{ text, match: false }] : [];
  const pattern = new RegExp(`(${usable.map(escapeRegExp).join('|')})`, 'gi');
  const segments: TextSegment[] = [];
  let last = 0;
  for (const found of text.matchAll(pattern)) {
    const start = found.index ?? 0;
    if (found[0].length === 0) continue;
    if (start > last) segments.push({ text: text.slice(last, start), match: false });
    segments.push({ text: found[0], match: true });
    last = start + found[0].length;
  }
  if (last < text.length) segments.push({ text: text.slice(last), match: false });
  return segments;
}

/** Shortens text to about `max` characters, keeping the first matched term in view. */
export function snippetAround(text: string, terms: string[], max = 80): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const lower = clean.toLowerCase();
  const firstHit = terms
    .map((term) => lower.indexOf(term.toLowerCase()))
    .filter((index) => index >= 0)
    .sort((a, b) => a - b)[0];
  let start = 0;
  if (firstHit !== undefined && firstHit > max - 20) {
    start = Math.max(0, firstHit - 20);
  }
  const end = Math.min(clean.length, start + max);
  return `${start > 0 ? '…' : ''}${clean.slice(start, end).trim()}${end < clean.length ? '…' : ''}`;
}

/** Row preview: quoted transcript snippet, or the matched words when there is no transcript. */
export function getListPreview(
  alert: Alert
): { kind: 'transcript' | 'terms'; text: string; terms: string[] } | null {
  const terms = getHighlightTerms(alert);
  const transcript = getExactTranscript(alert);
  if (transcript) {
    return { kind: 'transcript', text: snippetAround(transcript, terms), terms };
  }
  if (terms.length > 0) {
    return { kind: 'terms', text: terms.join(', '), terms };
  }
  return null;
}

/** "Angry, shouting detected" / "Calm" / "With laughter (mocking)". Null when nothing was recorded. */
export function getHowItWasSaid(alert: Alert): string | null {
  const tone = record(alert.tone_evidence);
  const laughter = record(alert.laughter_context);
  const parts: string[] = [];

  const emotion = (
    (typeof tone?.emotion === 'string' ? tone.emotion : '') ||
    alert.emotion ||
    alert.tone ||
    ''
  )
    .trim()
    .toLowerCase();
  const angry = tone?.angry_tone === true || emotion === 'angry';
  const shoutScore = typeof tone?.shout_score === 'number' ? tone.shout_score : 0;
  const shouting = shoutScore >= 0.5;

  if (angry && shouting) parts.push('Angry, shouting detected');
  else if (angry) parts.push('Angry tone');
  else if (shouting) parts.push('Raised voice');

  const laughed = laughter?.detected === true;
  if (laughed) {
    const withLaughter = laughter?.mocking === true ? 'With laughter (mocking)' : 'With laughter';
    parts.push(parts.length > 0 ? withLaughter.toLowerCase() : withLaughter);
  }

  if (parts.length > 0) return parts.join(', ');
  if (emotion === 'neutral' || emotion === 'calm' || tone?.angry_tone === false) {
    return 'Calm';
  }
  if (emotion && emotion !== 'unknown') {
    return emotion.charAt(0).toUpperCase() + emotion.slice(1);
  }
  return null;
}

function supportingValue(alert: Alert, key: string): string | null {
  const prefix = `${key}:`;
  const item = alert.severity_evidence?.supporting_evidence?.find((entry) =>
    entry.startsWith(prefix)
  );
  return item ? item.slice(prefix.length).trim() : null;
}

export interface SemanticFlags {
  banter: boolean;
  repeated: boolean;
  gameOrStory: boolean;
}

export function getSemanticFlags(alert: Alert): SemanticFlags {
  const reasons = [
    ...(alert.severity_reasons ?? []),
    ...(alert.severity_evidence?.reasons ?? []),
  ].map((reason) => reason.toLowerCase());
  const label = (supportingValue(alert, 'semantic_label') ?? '').toLowerCase();
  const toneReason =
    typeof record(alert.tone_evidence)?.reason === 'string'
      ? (record(alert.tone_evidence)?.reason as string).toLowerCase()
      : '';
  return {
    banter:
      supportingValue(alert, 'semantic_banter') === 'true' ||
      label === 'banter' ||
      label === 'friendly_slang',
    repeated: supportingValue(alert, 'semantic_repeated') === 'true',
    gameOrStory:
      /game|story|quot/.test(label) ||
      reasons.some((reason) => /game|story|quot/.test(reason)) ||
      /game\/story/.test(toneReason),
  };
}

/** One plain reason line, with joking / repeated / game-story notes when flagged. */
export function getPlainReason(alert: Alert): string | null {
  const toneReason = record(alert.tone_evidence)?.reason;
  const reasons = alert.severity_reasons?.length
    ? alert.severity_reasons
    : (alert.severity_evidence?.reasons ?? []);
  let line =
    typeof toneReason === 'string' && toneReason.trim()
      ? toneReason.trim()
      : reasons.length > 0
        ? severityReasonLabel(reasons[0])
        : '';

  const flags = getSemanticFlags(alert);
  const notes: string[] = [];
  const lower = line.toLowerCase();
  if (flags.banter && !/jok|banter/.test(lower)) notes.push('possible joking — check context');
  if (flags.gameOrStory && !/game|story/.test(lower)) notes.push('possible game/story talk');
  if (flags.repeated && !/repeat/.test(lower)) notes.push('repeated');
  if (notes.length > 0) line = line ? `${line}; ${notes.join('; ')}` : notes.join('; ');
  if (!line) return null;
  return line.charAt(0).toUpperCase() + line.slice(1);
}
