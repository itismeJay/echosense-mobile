// The red "Take action" banner: alerts the edge flagged for prompt action.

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
