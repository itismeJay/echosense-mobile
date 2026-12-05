// Report summaries (GET /reports/summary) and the PDF export, view only.

import { normalizeRiskLevel, type RiskLevel, type RoomRisk, type RoomTrend } from './dashboard.ts';

export type ReportPeriod = 'daily' | 'weekly' | 'monthly';

export const REPORT_PERIODS: { key: ReportPeriod; label: string }[] = [
  { key: 'daily', label: 'Daily' },
  { key: 'weekly', label: 'Weekly' },
  { key: 'monthly', label: 'Monthly' },
];

export interface ReportScope {
  period: ReportPeriod;
  /** One room; null is every room the user can see (the whole school for counselors). */
  classroomId: string | null;
  /** Super admins only. */
  schoolId: string | null;
}

export function reportQuery(scope: ReportScope, format?: 'pdf'): Record<string, string> {
  const params: Record<string, string> = { period: scope.period };
  if (scope.classroomId) params.classroom_id = scope.classroomId;
  if (scope.schoolId) params.school_id = scope.schoolId;
  if (format) params.format = format;
  return params;
}

export interface ReviewResult {
  label: string;
  value: number;
}

export interface ReportSummary {
  scopeLabel: string;
  dateRange: string;
  totals: { low: number; medium: number; high: number; total: number };
  actionNeeded: number;
  acknowledged: number;
  open: number;
  riskLevel: RiskLevel;
  trend: RoomTrend;
  roomsByLevel: Record<RiskLevel, number> | null;
  topWords: { word: string; count: number }[];
  reviewResults: ReviewResult[];
  perRoom: Pick<RoomRisk, 'classroom_id' | 'classroom_name' | 'level' | 'low' | 'medium' | 'high'>[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function num(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

function text(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim() ? value.trim() : fallback;
}

const REVIEW_LABELS: [string, string][] = [
  ['confirmed', 'Confirmed'],
  ['false_alert', 'False alert'],
  ['joking', 'Joking'],
  ['misheard', 'Misheard'],
  ['not_reviewed', 'Not reviewed yet'],
];

export function parseReportSummary(value: unknown): ReportSummary {
  if (!isRecord(value) || !isRecord(value.totals)) throw new Error('Unexpected report');
  const totals = value.totals;
  const trend = isRecord(totals.trend) ? totals.trend : {};
  const reviews = isRecord(value.review_results) ? value.review_results : {};
  const levels = isRecord(value.rooms_by_level) ? value.rooms_by_level : null;
  return {
    scopeLabel: text(value.scope_label, 'Report'),
    dateRange: text(value.date_range_label, ''),
    totals: {
      low: num(totals.low),
      medium: num(totals.medium),
      high: num(totals.high),
      total: num(totals.total),
    },
    actionNeeded: num(totals.action_needed),
    acknowledged: num(totals.acknowledged),
    open: num(totals.open),
    riskLevel: normalizeRiskLevel(totals.risk_level),
    trend: {
      previous_score: num(trend.previous_score),
      change: num(trend.change),
      change_percent:
        typeof trend.change_percent === 'number' && Number.isFinite(trend.change_percent)
          ? trend.change_percent
          : null,
      direction: trend.direction === 'up' || trend.direction === 'down' ? trend.direction : 'same',
    },
    roomsByLevel: levels
      ? { action_needed: num(levels.action_needed), watch: num(levels.watch), normal: num(levels.normal) }
      : null,
    topWords: (Array.isArray(value.top_words) ? value.top_words : [])
      .filter(isRecord)
      .filter((item) => typeof item.word === 'string' && item.word.trim())
      .map((item) => ({ word: String(item.word).trim(), count: num(item.count) })),
    reviewResults: REVIEW_LABELS.map(([key, label]) => ({ label, value: num(reviews[key]) })),
    perRoom: (Array.isArray(value.per_room) ? value.per_room : []).filter(isRecord).map((room) => ({
      classroom_id: String(room.classroom_id ?? ''),
      classroom_name: text(room.classroom_name, 'Unnamed classroom'),
      level: normalizeRiskLevel(room.level),
      low: num(room.low),
      medium: num(room.medium),
      high: num(room.high),
    })),
  };
}

/** "3 alerts: 0 High, 1 Medium, 2 Low" */
export function summaryLine(totals: ReportSummary['totals']): string {
  const alerts = totals.total === 1 ? '1 alert' : `${totals.total} alerts`;
  return `${alerts}: ${totals.high} High, ${totals.medium} Medium, ${totals.low} Low`;
}

