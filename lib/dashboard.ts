// Home dashboards (role-based). Pure logic only, so it can be tested in Node.

import type { AccessUser } from './access.ts';

/** The backend reports in the school's time zone; every school uses Manila time. */
export const TIME_ZONE = 'Asia/Manila';
const MANILA_OFFSET_MS = 8 * 60 * 60 * 1000; // UTC+8, no daylight saving.

export type HomeScope = 'room' | 'school';
export type DashboardPeriod = 'week' | 'month';
export type RiskLevel = 'normal' | 'watch' | 'action_needed';

/** Teachers see their own classroom; counselors and admins the whole school. */
export function homeScope(user: AccessUser | null | undefined): HomeScope {
  if (!user) return 'room';
  return !user.is_super_admin && user.role === 'staff' ? 'room' : 'school';
}

/** YYYY-MM-DD of `now` in Manila. */
export function manilaDate(now: Date): string {
  return new Date(now.getTime() + MANILA_OFFSET_MS).toISOString().slice(0, 10);
}

/** This week (Monday to today) or this month (1st to today), Manila dates. */
export function periodRange(period: DashboardPeriod, now = new Date()): { from: string; to: string } {
  const today = manilaDate(now);
  const local = new Date(`${today}T00:00:00Z`);
  if (period === 'month') return { from: `${today.slice(0, 8)}01`, to: today };
  const sinceMonday = (local.getUTCDay() + 6) % 7;
  const monday = new Date(local.getTime() - sinceMonday * 86_400_000);
  return { from: monday.toISOString().slice(0, 10), to: today };
}

export function periodWord(period: DashboardPeriod): string {
  return period === 'month' ? 'month' : 'week';
}

// --- Room risk -------------------------------------------------------------------

export interface RoomTrend {
  previous_score: number;
  change: number;
  change_percent: number | null;
  direction: 'up' | 'down' | 'same';
}

export interface RoomRisk {
  classroom_id: string;
  classroom_name: string;
  low: number;
  medium: number;
  high: number;
  total: number;
  action_needed: number;
  acknowledged: number;
  open: number;
  score: number;
  level: RiskLevel;
  watch_threshold: number;
  action_threshold: number;
  trend: RoomTrend;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function count(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

export function normalizeRiskLevel(value: unknown): RiskLevel {
  return value === 'action_needed' || value === 'watch' ? value : 'normal';
}

function parseTrend(value: unknown): RoomTrend {
  const trend = isRecord(value) ? value : {};
  const direction = trend.direction === 'up' || trend.direction === 'down' ? trend.direction : 'same';
  return {
    previous_score: count(trend.previous_score),
    change: count(trend.change),
    change_percent:
      typeof trend.change_percent === 'number' && Number.isFinite(trend.change_percent)
        ? trend.change_percent
        : null,
    direction,
  };
}

export function parseRoomRisk(value: unknown): RoomRisk[] {
  const rooms = isRecord(value) && Array.isArray(value.rooms) ? value.rooms : [];
  return rooms.filter(isRecord).map((room) => ({
    classroom_id: String(room.classroom_id ?? ''),
    classroom_name:
      typeof room.classroom_name === 'string' && room.classroom_name.trim()
        ? room.classroom_name.trim()
        : 'Unnamed classroom',
    low: count(room.low),
    medium: count(room.medium),
    high: count(room.high),
    total: count(room.total),
    action_needed: count(room.action_needed),
    acknowledged: count(room.acknowledged),
    open: count(room.open),
    score: count(room.score),
    level: normalizeRiskLevel(room.level),
    watch_threshold: count(room.watch_threshold),
    action_threshold: count(room.action_threshold),
    trend: parseTrend(room.trend),
  }));
}

export interface Totals {
  low: number;
  medium: number;
  high: number;
  total: number;
}

export function sumTotals(rooms: Pick<RoomRisk, 'low' | 'medium' | 'high'>[]): Totals {
  const totals = { low: 0, medium: 0, high: 0, total: 0 };
  for (const room of rooms) {
    totals.low += room.low;
    totals.medium += room.medium;
    totals.high += room.high;
  }
  totals.total = totals.low + totals.medium + totals.high;
  return totals;
}

export type RiskTone = 'ok' | 'watch' | 'danger';

export function riskPresentation(level: RiskLevel): {
  label: string;
  icon: 'checkmark-circle' | 'eye' | 'warning';
  tone: RiskTone;
} {
  switch (level) {
    case 'action_needed':
      return { label: 'Action needed', icon: 'warning', tone: 'danger' };
    case 'watch':
      return { label: 'Watch', icon: 'eye', tone: 'watch' };
    default:
      return { label: 'Normal', icon: 'checkmark-circle', tone: 'ok' };
  }
}

function points(value: number): string {
  const rounded = Math.round(value);
  return `${rounded} point${rounded === 1 ? '' : 's'}`;
}

/** Why the room has its status, in plain words. */
export function riskReason(room: RoomRisk, period: DashboardPeriod = 'week'): string {
  const span = `this ${periodWord(period)}`;
  if (room.action_needed > 0) {
    const alerts = room.action_needed === 1 ? '1 alert was' : `${room.action_needed} alerts were`;
    return `${alerts} flagged for prompt action ${span}.`;
  }
  if (room.level === 'action_needed') {
    return `${points(room.score)} ${span}. Action needed starts at ${Math.round(room.action_threshold)}.`;
  }
  if (room.level === 'watch') {
    return `${points(room.score)} ${span}. Watch starts at ${Math.round(room.watch_threshold)}.`;
  }
  return `${points(room.score)} ${span}, below the Watch line of ${Math.round(room.watch_threshold)}.`;
}

/** Compared with the previous period of the same length. */
export function trendText(trend: RoomTrend, span: DashboardPeriod | 'day' = 'week'): string {
  const last = span === 'day' ? 'the day before' : `last ${periodWord(span)}`;
  if (trend.direction === 'same' || trend.change === 0) return `Same as ${last}`;
  const word = trend.direction === 'up' ? 'Up' : 'Down';
  const percent =
    trend.change_percent === null ? '' : ` (${Math.abs(Math.round(trend.change_percent))}%)`;
  return `${word} ${points(Math.abs(trend.change))} from ${last}${percent}`;
}

// --- Top words -------------------------------------------------------------------

export interface WordCount {
  word: string;
  count: number;
}

export function parseTopWords(value: unknown, limit: number): WordCount[] {
  const words = isRecord(value) && Array.isArray(value.words) ? value.words : [];
  return words
    .filter(isRecord)
    .filter((item) => typeof item.word === 'string' && item.word.trim())
    .map((item) => ({ word: String(item.word).trim(), count: count(item.count) }))
    .slice(0, limit);
}

/** Pick the room to show: the one asked for if the user has it, else the riskiest. */
export function pickRoom(rooms: RoomRisk[], wanted: string | null | undefined): RoomRisk | null {
  return rooms.find((room) => room.classroom_id === wanted) ?? rooms[0] ?? null;
}
