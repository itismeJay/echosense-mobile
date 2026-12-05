// QR device setup on the phone: reading the box sticker, typed codes, camera
// permission wording, and the live "waiting for box -> online" status.
// Pure functions only (tests/deviceSetup.test.mjs). Mirrors the web dashboard.

/** No 0/O or 1/I/L, so a code read off a sticker is unambiguous. Matches the backend. */
export const CLAIM_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const CLAIM_CODE_LENGTH = 12;
const DEVICE_CODE_PATTERN = /^[a-z0-9][a-z0-9._-]{2,99}$/;

export interface ClaimCodes {
  device_code: string;
  claim_code: string;
}

export type DeviceLifecycleStatus =
  | 'unclaimed'
  | 'claimed'
  | 'active'
  | 'disabled'
  | 'removed';

export interface RoomDevice {
  id: string;
  device_code: string;
  display_name: string;
  classroom_id: string | null;
  is_active: boolean;
  status?: DeviceLifecycleStatus;
  last_seen_at: string | null;
}

export interface Classroom {
  id: string;
  name: string;
  school_id: string;
  school_name: string;
  is_active: boolean;
  devices: { id: string; device_code: string; display_name: string; is_active: boolean }[];
}

export function normalizeDeviceCode(value: string): string | null {
  const code = value.trim().toLowerCase();
  return DEVICE_CODE_PATTERN.test(code) ? code : null;
}

export function normalizeClaimCode(value: string): string | null {
  const compact = value.replace(/[\s-]+/g, '').toUpperCase();
  if (compact.length !== CLAIM_CODE_LENGTH) return null;
  for (const character of compact) {
    if (!CLAIM_CODE_ALPHABET.includes(character)) return null;
  }
  return compact;
}

export function formatClaimCode(normalized: string): string {
  return normalized.match(/.{1,4}/g)?.join('-') ?? normalized;
}

function queryValues(query: string): Record<string, string> {
  // React Native's URLSearchParams has no get(); parse by hand.
  const values: Record<string, string> = {};
  for (const part of query.split('&')) {
    const [rawKey, ...rest] = part.split('=');
    if (!rawKey) continue;
    try {
      values[decodeURIComponent(rawKey)] = decodeURIComponent(rest.join('=').replace(/\+/g, ' '));
    } catch {
      return {};
    }
  }
  return values;
}

/** Codes from a box sticker: echosense://claim?d=<device code>&c=<setup code>. */
export function parseClaimQr(text: string): ClaimCodes | null {
  const match = /^echosense:\/\/claim\?(.*)$/i.exec(String(text ?? '').trim());
  if (!match) return null;
  const values = queryValues(match[1]);
  const device = normalizeDeviceCode(values.d ?? '');
  const claim = normalizeClaimCode(values.c ?? '');
  if (!device || !claim) return null;
  return { device_code: device, claim_code: formatClaimCode(claim) };
}

export function checkTypedCodes(
  deviceCode: string,
  claimCode: string
): { ok: true; codes: ClaimCodes } | { ok: false; error: string } {
  const device = normalizeDeviceCode(deviceCode);
  if (!device) {
    return { ok: false, error: 'Enter the device code from the sticker, for example es-7k3m.' };
  }
  const claim = normalizeClaimCode(claimCode);
  if (!claim) {
    return {
      ok: false,
      error: 'Enter the 12-character setup code from the sticker, for example ABCD-EFGH-JKMN.',
    };
  }
  return { ok: true, codes: { device_code: device, claim_code: formatClaimCode(claim) } };
}

export type CameraView = 'checking' | 'ask' | 'blocked' | 'ready';

/** What to show for the camera permission (expo-camera's PermissionResponse shape). */
export function cameraView(
  permission: { granted: boolean; canAskAgain: boolean } | null | undefined
): CameraView {
  if (!permission) return 'checking';
  if (permission.granted) return 'ready';
  return permission.canAskAgain ? 'ask' : 'blocked';
}

export const CAMERA_TEXT: Record<Exclude<CameraView, 'checking' | 'ready'>, { title: string; message: string; action: string }> = {
  ask: {
    title: 'Allow the camera to scan the box',
    message: 'EchoSense uses the camera only to read the QR sticker on the box. Nothing is recorded.',
    action: 'Allow camera',
  },
  blocked: {
    title: 'The camera is turned off for EchoSense',
    message: 'Turn on the camera for EchoSense in your phone settings, or type the code from the sticker instead.',
    action: 'Open settings',
  },
};

export function lifecycleOf(device: { is_active: boolean; status?: DeviceLifecycleStatus }): DeviceLifecycleStatus {
  if (device.status) return device.status;
  return device.is_active ? 'active' : 'disabled';
}

export type SetupPhase = 'waiting' | 'online' | 'offline' | 'disabled' | 'gone';

export function setupPhase(
  device: RoomDevice | null,
  expectedClassroomId: string,
  online: boolean | undefined
): SetupPhase {
  if (!device || device.classroom_id !== expectedClassroomId) return 'gone';
  const status = lifecycleOf(device);
  if (status === 'disabled') return 'disabled';
  if (status === 'claimed') return 'waiting';
  return online ? 'online' : 'offline';
}

export const SETUP_PHASE_TEXT: Record<SetupPhase, { title: string; message: string }> = {
  waiting: {
    title: 'Waiting for the box to connect',
    message: 'Plug the box in and turn it on. It connects by itself within a minute and says “EchoSense connected”.',
  },
  online: { title: 'Online', message: 'The box is connected and listening in this classroom.' },
  offline: {
    title: 'Connected, not online right now',
    message: 'The box has its key. Check that it is plugged in and on Wi-Fi.',
  },
  disabled: { title: 'Turned off', message: 'This box is turned off. Turn it on from the web dashboard.' },
  gone: { title: 'Not in this classroom', message: 'The box was removed or moved. Go back and refresh.' },
};

/** Plain words for a failed claim (the backend's detail is already written for staff). */
export function claimErrorText(status: number | undefined, detail: unknown): string {
  if (status === 429) return 'Too many wrong codes. Wait a few minutes, then try again.';
  if (typeof detail === 'string' && detail.trim() && status && status < 500) {
    return detail.trim().slice(0, 300);
  }
  if (status === 403) return 'Only school administrators can add boxes to this classroom.';
  if (!status) return 'No connection to EchoSense. Check the internet, then try again.';
  return 'The box was not added. Try again.';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const STATUSES: readonly DeviceLifecycleStatus[] = ['unclaimed', 'claimed', 'active', 'disabled', 'removed'];

export function parseRoomDevice(value: unknown): RoomDevice {
  if (
    !isRecord(value) ||
    typeof value.id !== 'string' ||
    typeof value.device_code !== 'string' ||
    typeof value.display_name !== 'string' ||
    !(value.classroom_id === null || typeof value.classroom_id === 'string') ||
    typeof value.is_active !== 'boolean' ||
    !(value.last_seen_at === null || typeof value.last_seen_at === 'string') ||
    (value.status !== undefined && !STATUSES.includes(value.status as DeviceLifecycleStatus))
  ) {
    throw new Error('The server sent a device in an unexpected format.');
  }
  return {
    id: value.id,
    device_code: value.device_code,
    display_name: value.display_name,
    classroom_id: value.classroom_id,
    is_active: value.is_active,
    last_seen_at: value.last_seen_at,
    ...(value.status !== undefined ? { status: value.status as DeviceLifecycleStatus } : {}),
  };
}

export function parseClassrooms(value: unknown): Classroom[] {
  if (!Array.isArray(value)) throw new Error('The server sent classrooms in an unexpected format.');
  return value.map((item) => {
    if (
      !isRecord(item) ||
      typeof item.id !== 'string' ||
      typeof item.name !== 'string' ||
      typeof item.school_id !== 'string' ||
      typeof item.school_name !== 'string' ||
      typeof item.is_active !== 'boolean' ||
      !Array.isArray(item.devices)
    ) {
      throw new Error('The server sent classrooms in an unexpected format.');
    }
    return {
      id: item.id,
      name: item.name,
      school_id: item.school_id,
      school_name: item.school_name,
      is_active: item.is_active,
      devices: item.devices.filter(isRecord).map((device) => ({
        id: String(device.id),
        device_code: String(device.device_code),
        display_name: String(device.display_name),
        is_active: device.is_active === true,
      })),
    };
  });
}
