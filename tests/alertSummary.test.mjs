import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getHowItWasSaid,
  getListPreview,
  getPlainReason,
  highlightSegments,
  snippetAround,
} from '../lib/alertSummary.ts';
import { isExpectedNotificationCopy } from '../lib/notificationPayload.ts';

const base = { id: 1, severity: 'medium', severity_evidence_state: 'available', confidence: 0.8, duration: 2, location: 'Room', status: 'active', created_at: '2026-11-13T00:00:00Z' };

test('highlights matched terms case-insensitively', () => {
  assert.deepEqual(highlightSegments('You are Bobo!', ['bobo']), [
    { text: 'You are ', match: false },
    { text: 'Bobo', match: true },
    { text: '!', match: false },
  ]);
});

test('snippet is ~80 chars with ellipsis and keeps the term in view', () => {
  const text = `${'a '.repeat(60)}bobo ka ${'b '.repeat(40)}`;
  const out = snippetAround(text, ['bobo']);
  assert.ok(out.length <= 82);
  assert.match(out, /bobo/);
  assert.match(out, /…$/);
});

test('list preview falls back to matched terms', () => {
  const preview = getListPreview({ ...base, matched_terms: [{ term_id: 1, term: 'bobo', language: 'fil', match_type: 'exact' }] });
  assert.equal(preview.kind, 'terms');
  assert.equal(preview.text, 'bobo');
});

test('how it was said', () => {
  assert.equal(getHowItWasSaid({ ...base, tone_evidence: { angry_tone: true, shout_score: 0.9 } }), 'Angry, shouting detected');
  assert.equal(getHowItWasSaid({ ...base, laughter_context: { detected: true, mocking: true } }), 'With laughter (mocking)');
  assert.equal(getHowItWasSaid({ ...base, tone_evidence: { emotion: 'neutral', angry_tone: false } }), 'Calm');
  assert.equal(getHowItWasSaid(base), null);
});

test('plain reason prefers the summary and adds flags', () => {
  const alert = {
    ...base,
    tone_evidence: { reason: 'Insult aimed at a classmate' },
    severity_evidence: { level: 'MEDIUM', reasons: ['x'], supporting_evidence: ['semantic_banter:true', 'semantic_repeated:true'] },
  };
  assert.equal(getPlainReason(alert), 'Insult aimed at a classmate; possible joking — check context; repeated');
});

test('teacher-friendly push copy is accepted only with matching severity', () => {
  assert.equal(isExpectedNotificationCopy('MEDIUM — Possible concern in Grade 6', 'Tap to review', 'medium'), true);
  assert.equal(isExpectedNotificationCopy('HIGH — Possible concern in Grade 6', 'Tap to review', 'medium'), false);
  assert.equal(isExpectedNotificationCopy('MEDIUM — Possible concern in “you idiot”', 'Tap to review', 'medium'), false);
});
