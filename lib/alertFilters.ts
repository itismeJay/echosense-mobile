// Alert list filters, matching the web dashboard's Alerts page: severity, classroom,
// From and To dates, plus a school filter for super admins. School and dates are sent
// to the backend (/alerts takes school_id, date_from and date_to), so the in-memory
// cap never hides older alerts in a chosen range. Severity and classroom are applied
// here, to the list the backend returned, as the web does.

import { alertListParams, type AlertListTab } from './review.ts';
import type { Alert, Severity } from './types';

export type SeverityFilter = 'all' | Severity;

/** A calendar day, yyyy-mm-dd, in the phone's time zone (the web's <input type="date">). */
export type DayString = string;

export interface AlertFilters {
  severity: SeverityFilter;
  /** A classroom label from classroomOptions, or '' for every classroom. */
  classroom: string;
  from: DayString | '';
  to: DayString | '';
  /** A school id, or '' for All schools. Super admins only. */
  schoolId: string;
}

export const EMPTY_FILTERS: AlertFilters = {
  severity: 'all',
  classroom: '',
  from: '',
  to: '',
  schoolId: '',
};

export interface FilterSubject {
  role: string;
  is_super_admin?: boolean;
}

const DAY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

export function dayOf(date: Date): DayString {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Local calendar day of a timestamp, or '' when the timestamp is unusable. */
export function localDay(iso: string | null | undefined): DayString | '' {
  if (!iso) return '';
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '' : dayOf(date);
}

/** Local midnight at the start of a yyyy-mm-dd day; null when it isn't a real day. */
export function parseDay(day: string): Date | null {
  const match = DAY_PATTERN.exec(day);
  if (!match) return null;
  const [year, month, date] = match.slice(1).map(Number);
  const value = new Date(year, month - 1, date);
  return value.getFullYear() === year && value.getMonth() === month - 1 && value.getDate() === date
    ? value
    : null;
}

/** "Nov 5, 2026" for the date buttons. */
export function formatDay(day: string): string {
  const date = parseDay(day);
  return date
    ? date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    : '';
}

/** The classroom name as the alert card and web show it. */
export function classroomLabel(alert: Pick<Alert, 'classroom_name' | 'location'>): string {
  return alert.classroom_name?.trim() || alert.location?.trim() || 'Classroom unavailable';
}

/** Every classroom in the list, A to Z, keeping a chosen one even if no alert has it now. */
export function classroomOptions(
  alerts: Pick<Alert, 'classroom_name' | 'location'>[],
  selected = ''
): string[] {
  const names = new Set(alerts.map(classroomLabel));
  if (selected) names.add(selected);
  return [...names].sort((a, b) => a.localeCompare(b));
}

/**
 * Admins, counselors and super admins always get the classroom filter. A teacher only
 * gets it when their alerts come from more than one room; one room needs no filter.
 */
export function showsClassroomFilter(
  user: FilterSubject | null | undefined,
  classroomCount: number
): boolean {
  if (!user) return false;
  if (user.role === 'staff' && !user.is_super_admin) return classroomCount > 1;
  return true;
}

/** Only super admins see more than one school. */
export function showsSchoolFilter(user: FilterSubject | null | undefined): boolean {
  return user?.is_super_admin === true;
}

/**
 * Query params for GET /alerts/. date_to is exclusive on the backend, so a To day is
 * sent as the next day's local midnight: the whole To day is included, as on the web.
 */
export function alertQueryParams(
  tab: AlertListTab,
  filters: Pick<AlertFilters, 'from' | 'to' | 'schoolId'>,
  allowSchool: boolean
): Record<string, string> {
  const params: Record<string, string> = { ...alertListParams(tab) };
  if (allowSchool && filters.schoolId) params.school_id = filters.schoolId;
  const from = filters.from ? parseDay(filters.from) : null;
  if (from) params.date_from = from.toISOString();
  const to = filters.to ? parseDay(filters.to) : null;
  if (to) {
    const next = new Date(to.getFullYear(), to.getMonth(), to.getDate() + 1);
    params.date_to = next.toISOString();
  }
  return params;
}

/** Severity and classroom, applied on the phone. Dates are checked again as a safeguard. */
export function filterAlerts<T extends Pick<Alert, 'severity' | 'classroom_name' | 'location' | 'created_at'>>(
  alerts: T[],
  filters: Pick<AlertFilters, 'severity' | 'classroom' | 'from' | 'to'>
): T[] {
  return alerts.filter((alert) => {
    if (filters.severity !== 'all' && String(alert.severity).trim().toLowerCase() !== filters.severity) {
      return false;
    }
    if (filters.classroom && classroomLabel(alert) !== filters.classroom) return false;
    if (filters.from || filters.to) {
      const day = localDay(alert.created_at);
      if (!day) return false;
      if (filters.from && day < filters.from) return false;
      if (filters.to && day > filters.to) return false;
    }
    return true;
  });
}

export function filtersActive(filters: AlertFilters): boolean {
  return (
    filters.severity !== 'all' ||
    filters.classroom !== '' ||
    filters.from !== '' ||
    filters.to !== '' ||
    filters.schoolId !== ''
  );
}

/**
 * Picking a From after the To (or a To before the From) moves the other end with it,
 * so the range is never empty by mistake. The web enforces the same with min and max.
 */
export function withFrom(filters: AlertFilters, from: DayString | ''): AlertFilters {
  const to = from && filters.to && filters.to < from ? from : filters.to;
  return { ...filters, from, to };
}

export function withTo(filters: AlertFilters, to: DayString | ''): AlertFilters {
  const from = to && filters.from && filters.from > to ? to : filters.from;
  return { ...filters, from, to };
}

// --- Schools (super admins) -----------------------------------------------------

export interface SchoolOption {
  id: string;
  name: string;
  is_active: boolean;
}

export const ALL_SCHOOLS_LABEL = 'All schools';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** GET /schools, A to Z. Unusable rows are skipped rather than failing the filter. */
export function parseSchools(value: unknown): SchoolOption[] {
  if (!Array.isArray(value)) throw new Error('The server sent schools in an unexpected format.');
  return value
    .filter(isRecord)
    .filter((item) => typeof item.id === 'string' && typeof item.name === 'string' && item.name.trim() !== '')
    .map((item) => ({
      id: item.id as string,
      name: (item.name as string).trim(),
      is_active: item.is_active !== false,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function schoolLabel(schools: SchoolOption[], schoolId: string): string {
  if (!schoolId) return ALL_SCHOOLS_LABEL;
  return schools.find((school) => school.id === schoolId)?.name ?? ALL_SCHOOLS_LABEL;
}

/** Classrooms for the chosen school; '' keeps every school. */
export function classroomsInSchool<T extends { school_id: string }>(rooms: T[], schoolId: string): T[] {
  return schoolId ? rooms.filter((room) => room.school_id === schoolId) : rooms;
}

/** Query params for GET /logs/stats. */
export function statsQueryParams(schoolId: string, allowSchool: boolean): Record<string, string> {
  return allowSchool && schoolId ? { school_id: schoolId } : {};
}
