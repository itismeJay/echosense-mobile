import assert from 'node:assert/strict';
import test from 'node:test';
import {
  homeScope,
  manilaDate,
  parseRoomRisk,
  parseTopWords,
  periodRange,
  pickRoom,
  riskPresentation,
  riskReason,
  sumTotals,
  trendText,
} from '../lib/dashboard.ts';
import { formatDateTime } from '../lib/presentation.ts';

test('home is the classroom for teachers and the whole school for everyone else', () => {
  assert.equal(homeScope({ role: 'staff', is_super_admin: false }), 'room');
  assert.equal(homeScope({ role: 'counselor', is_super_admin: false }), 'school');
  assert.equal(homeScope({ role: 'admin', is_super_admin: false }), 'school');
  assert.equal(homeScope({ role: 'admin', is_super_admin: true }), 'school');
  assert.equal(homeScope(null), 'room');
});

test('periods use Manila dates', () => {
  // 2026-12-06 17:00 UTC is Monday Dec 7, 01:00 in Manila.
  const now = new Date('2026-12-06T17:00:00Z');
  assert.equal(manilaDate(now), '2026-12-07');
  assert.deepEqual(periodRange('week', now), { from: '2026-12-07', to: '2026-12-07' });
  assert.deepEqual(periodRange('month', now), { from: '2026-12-01', to: '2026-12-07' });
  const saturday = new Date('2026-12-05T05:00:00Z');
  assert.deepEqual(periodRange('week', saturday), { from: '2026-11-30', to: '2026-12-05' });
});

test('times are shown in Manila', () => {
  assert.equal(formatDateTime('2026-12-02T03:04:05Z'), '11:04 AM · Dec 2, 2026');
});

const sample = {
  rooms: [
    {
      classroom_id: 'a', classroom_name: 'Grade 6', low: 1, medium: 1, high: 2, total: 4,
      action_needed: 0, acknowledged: 1, open: 3, score: 9, level: 'normal',
      level_label: 'Normal', watch_threshold: 10, action_threshold: 25,
      trend: { previous_score: 3, change: 6, change_percent: 200, direction: 'up' },
    },
    {
      classroom_id: 'b', classroom_name: ' ', low: 0, medium: 5, high: 6, level: 'action_needed',
      score: 28, action_needed: 1, watch_threshold: 10, action_threshold: 25,
      trend: { previous_score: 0, change: 28, change_percent: null, direction: 'up' },
    },
  ],
};

test('room risk parses and totals add up', () => {
  const rooms = parseRoomRisk(sample);
  assert.equal(rooms[1].classroom_name, 'Unnamed classroom');
  assert.deepEqual(sumTotals(rooms), { low: 1, medium: 6, high: 8, total: 15 });
  assert.deepEqual(parseRoomRisk(null), []);
  assert.equal(pickRoom(rooms, 'b')?.classroom_id, 'b');
  assert.equal(pickRoom(rooms, 'missing')?.classroom_id, 'a');
  assert.equal(pickRoom([], null), null);
});

test('status is a word with an icon, reason and trend are plain words', () => {
  assert.deepEqual(riskPresentation('action_needed'), { label: 'Action needed', icon: 'warning', tone: 'danger' });
  assert.equal(riskPresentation('watch').label, 'Watch');
  assert.equal(riskPresentation('normal').label, 'Normal');
  const [normal, flagged] = parseRoomRisk(sample);
  assert.equal(riskReason(normal), '9 points this week, below the Watch line of 10.');
  assert.equal(riskReason(flagged, 'month'), '1 alert was flagged for prompt action this month.');
  assert.equal(riskReason({ ...flagged, action_needed: 0 }), '28 points this week. Action needed starts at 25.');
  assert.equal(riskReason({ ...normal, level: 'watch', score: 11 }), '11 points this week. Watch starts at 10.');
  assert.equal(trendText(normal.trend), 'Up 6 points from last week (200%)');
  assert.equal(trendText(flagged.trend, 'month'), 'Up 28 points from last month');
  assert.equal(trendText({ previous_score: 5, change: -1, change_percent: -20, direction: 'down' }), 'Down 1 point from last week (20%)');
  assert.equal(trendText({ previous_score: 0, change: 0, change_percent: null, direction: 'same' }), 'Same as last week');
});

test('top words keep the limit and skip blanks', () => {
  const words = parseTopWords({ words: [{ word: 'tanga', count: 3 }, { word: '', count: 9 }, { word: 'bobo', count: 2 }, { word: 'x', count: 1 }] }, 2);
  assert.deepEqual(words, [{ word: 'tanga', count: 3 }, { word: 'bobo', count: 2 }]);
});
