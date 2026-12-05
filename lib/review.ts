export type ReviewStatus = 'active' | 'reviewed' | 'resolved';
export type AlertListTab = 'needs-review' | 'all';

export interface ReviewAction {
  status: ReviewStatus;
  label: string;
  primary: boolean;
}

/** Any stored status other than reviewed or resolved still needs review. */
export function normalizeReviewStatus(status: string | null | undefined): ReviewStatus {
  const value = (status ?? '').trim().toLowerCase();
  return value === 'reviewed' || value === 'resolved' ? value : 'active';
}

export function reviewStatusLabel(status: string | null | undefined): string {
  switch (normalizeReviewStatus(status)) {
    case 'reviewed':
    case 'resolved':
      return 'Handled';
    default:
      return 'Needs review';
  }
}

/** Same as web: one "Mark handled" (saves resolved) while open, else move back. */
export function getReviewActions(status: string | null | undefined): ReviewAction[] {
  return normalizeReviewStatus(status) === 'active'
    ? [{ status: 'resolved', label: 'Mark handled', primary: true }]
    : [{ status: 'active', label: 'Move back to Needs review', primary: false }];
}

export function buildReviewRequest(
  alertId: number,
  status: ReviewStatus
): { path: string; body: { status: ReviewStatus } } {
  if (!Number.isSafeInteger(alertId) || alertId <= 0) {
    throw new Error('Invalid alert id');
  }
  if (status !== 'active' && status !== 'reviewed' && status !== 'resolved') {
    throw new Error('Invalid review status');
  }
  return { path: `/alerts/${alertId}/review`, body: { status } };
}

export function reviewConfirmation(status: ReviewStatus): string {
  switch (status) {
    case 'reviewed':
    case 'resolved':
      return 'Marked as handled.';
    default:
      return 'Moved back to Needs review.';
  }
}

/** Query params for the alert list tabs. "All" sends no status filter. */
export function alertListParams(tab: AlertListTab): { status?: ReviewStatus } {
  return tab === 'needs-review' ? { status: 'active' } : {};
}
