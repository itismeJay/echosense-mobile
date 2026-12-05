import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ALWAYS_IN_APP_NOTE,
  NOTIFY_LEVELS,
  needsConfirmation,
  parseNotificationSettings,
  settingsPatch,
} from '../lib/notificationSettings.ts';
import { parseReportSummary, reportQuery, summaryLine } from '../lib/reports.ts';

test('switches read and write the user’s own settings', () => {
  assert.deepEqual(
    parseNotificationSettings({ notify_low: false, notify_medium: true, notify_high: true }),
    { low: false, medium: true, high: true }
  );
  assert.throws(() => parseNotificationSettings({ notify_low: false }));
  assert.throws(() => parseNotificationSettings(null));
  assert.deepEqual(settingsPatch('medium', false), { notify_medium: false });
  assert.deepEqual(settingsPatch('high', true), { notify_high: true });
});

test('only turning High off asks first', () => {
  assert.equal(needsConfirmation('high', false), true);
  assert.equal(needsConfirmation('high', true), false);
  assert.equal(needsConfirmation('medium', false), false);
  assert.equal(needsConfirmation('low', false), false);
});

test('switches are plain words, High first, with the in-app note', () => {
  assert.deepEqual(NOTIFY_LEVELS.map((item) => item.title), ['High', 'Medium', 'Low']);
  for (const item of NOTIFY_LEVELS) assert.doesNotMatch(item.description, /notify_|_/);
  assert.equal(ALWAYS_IN_APP_NOTE, 'You’ll always see every alert in the app; these only control phone notifications.');
});

test('report query and summary', () => {
  assert.deepEqual(reportQuery({ period: 'weekly', classroomId: null, schoolId: null }), { period: 'weekly' });
  assert.deepEqual(reportQuery({ period: 'daily', classroomId: 'r1', schoolId: 's1' }, 'pdf'), {
    period: 'daily', classroom_id: 'r1', school_id: 's1', format: 'pdf',
  });
  const report = parseReportSummary({
    scope_label: 'Grade 6', date_range_label: 'Dec 1-31, 2026',
    totals: { low: 3, medium: 1, high: 0, total: 4, action_needed: 1, acknowledged: 2, open: 2, risk_level: 'watch',
      trend: { previous_score: 0, change: 5, change_percent: null, direction: 'up' } },
    review_results: { confirmed: 1, false_alert: 0, joking: 2, misheard: 0, not_reviewed: 1 },
    top_words: [{ word: 'tanga', count: 2 }], per_room: null,
  });
  assert.equal(report.riskLevel, 'watch');
  assert.equal(summaryLine(report.totals), '4 alerts: 0 High, 1 Medium, 3 Low');
  assert.deepEqual(report.reviewResults.map((r) => `${r.label}=${r.value}`), [
    'Confirmed=1', 'False alert=0', 'Joking=2', 'Misheard=0', 'Not reviewed yet=1',
  ]);
  assert.deepEqual(report.perRoom, []);
  assert.throws(() => parseReportSummary({}));
});
