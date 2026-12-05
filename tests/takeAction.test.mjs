import assert from 'node:assert/strict';
import test from 'node:test';
import { parseAlertResponse } from '../lib/alertContract.ts';
import {
  acknowledgedText,
  plainRole,
  showsTakeAction,
  takeActionReason,
} from '../lib/takeAction.ts';

const flagged = { status: 'active', action_needed: true, needs_review: false, action_needed_reason: 'threat' };

test('Take action shows only for open, certain, flagged alerts', () => {
  assert.equal(showsTakeAction(flagged), true);
  assert.equal(showsTakeAction({ ...flagged, needs_review: true }), false);
  assert.equal(showsTakeAction({ ...flagged, action_needed: false }), false);
  assert.equal(showsTakeAction({ status: 'active' }), false);
  // Gone once handled (the review response says reviewed or resolved).
  assert.equal(showsTakeAction({ ...flagged, status: 'reviewed' }), false);
  assert.equal(showsTakeAction({ ...flagged, status: 'resolved' }), false);
});

test('reason falls back when the edge sent none', () => {
  assert.equal(takeActionReason(flagged), 'Threat to hurt someone');
  assert.equal(takeActionReason({ action_needed_reason: null }), 'Flagged for prompt action');
  assert.equal(takeActionReason({ action_needed_reason: '   ' }), 'Flagged for prompt action');
  assert.equal(takeActionReason({}), 'Flagged for prompt action');
});

test('threat and self-harm read differently, in plain words', () => {
  assert.equal(takeActionReason({ action_needed_reason: 'self-harm' }), 'Words about hurting oneself');
  assert.equal(takeActionReason({ action_needed_reason: 'self_harm' }), 'Words about hurting oneself');
  assert.equal(
    takeActionReason({ action_needed_reason: 'threat, self-harm, repeated HIGH x2 in 10 min' }),
    'Threat to hurt someone; Words about hurting oneself; 2 serious alerts within 10 minutes'
  );
});

test('acknowledged by: name, plain role and Manila time', () => {
  assert.equal(
    acknowledgedText({
      acknowledged_by: { name: 'teacher@school.example', role: 'staff' },
      acknowledged_at: '2026-12-02T03:04:05Z',
    }),
    'Acknowledged by teacher@school.example (Teacher) at 11:04 AM · Dec 2, 2026'
  );
  assert.equal(
    acknowledgedText({ acknowledged_by: { name: 'c@s.example', role: 'counselor' }, acknowledged_at: null }),
    'Acknowledged by c@s.example (Guidance counselor)'
  );
  assert.equal(acknowledgedText({ acknowledged_by: null, acknowledged_at: null }), null);
  assert.equal(acknowledgedText({}), null);
  assert.equal(plainRole('admin'), 'School administrator');
  assert.equal(plainRole('super_admin'), 'Super administrator');
  assert.equal(plainRole('other'), 'Staff');
});

test('the alert contract keeps action and acknowledgement fields', () => {
  const alert = parseAlertResponse({
    id: 7, severity: 'high', confidence: 0.9, duration: 2, location: null, status: 'reviewed',
    created_at: '2026-12-02T03:00:00Z', classroom_id: 'room-1', classroom_name: 'Grade 6',
    action_needed: true, action_needed_reason: 'repeated HIGH', needs_review: false,
    acknowledged_by: { id: 12, name: 'teacher@school.example', role: 'staff' },
    acknowledged_at: '2026-12-02T03:04:05Z',
  });
  assert.equal(alert.action_needed, true);
  assert.equal(alert.action_needed_reason, 'repeated HIGH');
  assert.deepEqual(alert.acknowledged_by, { id: '12', name: 'teacher@school.example', role: 'staff' });
  assert.equal(showsTakeAction(alert), false);
  const plain = parseAlertResponse({
    id: 8, severity: 'low', confidence: 0, duration: 0, status: 'active', created_at: '2026-12-02T03:00:00Z',
  });
  assert.equal(plain.action_needed, false);
  assert.equal(plain.acknowledged_by, null);
});
