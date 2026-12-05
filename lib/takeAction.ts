// The red "Take action" banner: alerts the edge flagged for prompt action.

import { formatDateTime } from './presentation.ts';
import { normalizeReviewStatus } from './review.ts';

export interface TakeActionSubject {
  status: string;
  action_needed?: boolean;
  needs_review?: boolean;
  action_needed_reason?: string | null;
}

/** Shown while the alert is flagged, certain (not needs_review) and not yet handled. */
export function showsTakeAction(alert: TakeActionSubject): boolean {
  return (
    alert.action_needed === true &&
    alert.needs_review !== true &&
    normalizeReviewStatus(alert.status) === 'active'
  );
}

export function takeActionReason(alert: Pick<TakeActionSubject, 'action_needed_reason'>): string {
  const reason = alert.action_needed_reason?.trim();
  return reason ? reason.charAt(0).toUpperCase() + reason.slice(1) : 'Flagged for prompt action';
}

/** Backend roles in plain words. */
export function plainRole(role: string | null | undefined): string {
  switch ((role ?? '').trim().toLowerCase()) {
    case 'staff':
      return 'Teacher';
    case 'counselor':
      return 'Guidance counselor';
    case 'admin':
      return 'School administrator';
    case 'super_admin':
      return 'Super administrator';
    default:
      return 'Staff';
  }
}

export interface AcknowledgedSubject {
  acknowledged_by?: { name: string; role: string } | null;
  acknowledged_at?: string | null;
}

/** "Acknowledged by <name> (<role>) at <time>", or null until someone acknowledges it. */
export function acknowledgedText(alert: AcknowledgedSubject): string | null {
  const by = alert.acknowledged_by;
  if (!by?.name?.trim()) return null;
  const who = `Acknowledged by ${by.name.trim()} (${plainRole(by.role)})`;
  const at = alert.acknowledged_at;
  return at && !Number.isNaN(Date.parse(at)) ? `${who} at ${formatDateTime(at)}` : who;
}
