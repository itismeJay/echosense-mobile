import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import {
  cameraView,
  checkTypedCodes,
  claimErrorText,
  lifecycleOf,
  parseClaimQr,
  parseClassrooms,
  parseRoomDevice,
  setupPhase,
} from '../lib/deviceSetup.ts';
import { canManageClassrooms } from '../lib/access.ts';

const readSource = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');
const ROOM = '2f1f3a0c-1234-4abc-8def-1234567890ab';
const DEVICE = {
  id: '3f1f3a0c-1234-4abc-8def-1234567890ab',
  device_code: 'es-7k3m',
  display_name: 'EchoSense box es-7k3m',
  classroom_id: ROOM,
  is_active: true,
  status: 'claimed',
  last_seen_at: null,
};

test('reads EchoSense stickers without URLSearchParams and rejects other QR codes', () => {
  assert.deepEqual(parseClaimQr('echosense://claim?d=es-7k3m&c=ABCD-EFGH-JKMN'), {
    device_code: 'es-7k3m',
    claim_code: 'ABCD-EFGH-JKMN',
  });
  assert.deepEqual(parseClaimQr('ECHOSENSE://claim?c=abcd+efgh+jkmn&d=ES-7K3M'), {
    device_code: 'es-7k3m',
    claim_code: 'ABCD-EFGH-JKMN',
  });
  for (const other of [
    'https://echosense.app/?d=es-7k3m&c=ABCD-EFGH-JKMN',
    'echosense://claim?d=es-7k3m',
    'echosense://claim?d=es-7k3m&c=ABCD-EFGH-JKM1',
    'echosense://claim?d=%E0%A4%A&c=ABCD-EFGH-JKMN',
    '',
  ]) {
    assert.equal(parseClaimQr(other), null, other);
  }
});

test('typed codes are cleaned and explained', () => {
  assert.deepEqual(checkTypedCodes(' ES-7K3M ', 'abcd efgh jkmn'), {
    ok: true,
    codes: { device_code: 'es-7k3m', claim_code: 'ABCD-EFGH-JKMN' },
  });
  assert.match(checkTypedCodes('', 'ABCD-EFGH-JKMN').error, /device code/);
  assert.match(checkTypedCodes('es-7k3m', 'short').error, /12-character/);
});

test('camera permission: ask, settings when blocked, scan when granted', () => {
  assert.equal(cameraView(null), 'checking');
  assert.equal(cameraView({ granted: false, canAskAgain: true }), 'ask');
  assert.equal(cameraView({ granted: false, canAskAgain: false }), 'blocked');
  assert.equal(cameraView({ granted: true, canAskAgain: false }), 'ready');
});

test('live status goes from waiting to online, and notices a removed box', () => {
  assert.equal(setupPhase(DEVICE, ROOM, false), 'waiting');
  assert.equal(setupPhase({ ...DEVICE, status: 'active' }, ROOM, true), 'online');
  assert.equal(setupPhase({ ...DEVICE, status: 'active' }, ROOM, false), 'offline');
  assert.equal(setupPhase({ ...DEVICE, classroom_id: null, status: 'removed' }, ROOM, false), 'gone');
  assert.equal(setupPhase(null, ROOM, false), 'gone');
  const { status: _ignored, ...older } = DEVICE;
  assert.equal(lifecycleOf(parseRoomDevice(older)), 'active');
  assert.throws(() => parseRoomDevice({ ...DEVICE, status: 'pending' }));
});

test('claim errors use the server wording, with plain fallbacks', () => {
  assert.match(claimErrorText(429, 'anything'), /Too many wrong codes/);
  assert.equal(claimErrorText(409, 'This box is already set up in another school.'), 'This box is already set up in another school.');
  assert.match(claimErrorText(undefined, undefined), /No connection/);
  assert.match(claimErrorText(500, 'Internal'), /not added/);
});

test('classroom lists are validated', () => {
  const rooms = parseClassrooms([
    { id: ROOM, name: 'Room 4', school_id: 's', school_name: 'School', is_active: true, devices: [] },
  ]);
  assert.equal(rooms[0].name, 'Room 4');
  assert.throws(() => parseClassrooms({}));
});

test('only admins and super admins manage classrooms', () => {
  assert.equal(canManageClassrooms({ role: 'admin' }), true);
  assert.equal(canManageClassrooms({ role: 'staff', is_super_admin: true }), true);
  assert.equal(canManageClassrooms({ role: 'counselor' }), false);
  assert.equal(canManageClassrooms({ role: 'staff' }), false);
  assert.equal(canManageClassrooms(null), false);
});

test('the add-device screen scans with expo-camera, claims, and never handles a device key', async () => {
  const [screen, api, config] = await Promise.all([
    readSource('app/classroom/[id].tsx'),
    readSource('lib/api.ts'),
    readSource('app.config.ts'),
  ]);
  assert.match(screen, /barcodeTypes: \['qr'\]/);
  assert.match(screen, /useCameraPermissions/);
  assert.match(screen, /Linking\.openSettings/);
  assert.match(screen, /Type code instead/);
  assert.doesNotMatch(screen, /device_key/);
  assert.match(api, /\/classrooms\/\$\{encodeURIComponent\(classroomId\)\}\/devices\/claim/);
  assert.match(config, /'expo-camera'/);
  assert.match(config, /microphonePermission: false/);
});
