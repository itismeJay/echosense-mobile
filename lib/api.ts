import axios from 'axios';
import { Directory, File, Paths } from 'expo-file-system';
import {
  clearLocalPushRegistration,
  getToken,
  logout,
  notifyPasswordChangeRequired,
} from './auth';
import { SERVER_RULES, checkServerHealth, getServerUrl } from './server';
import { isAllowedServerUrl } from './serverConfig.ts';
import {
  bearerToken,
  classifyAuthFailure,
  handleAuthFailure,
} from './session.ts';
import {
  buildReviewRequest,
  type AlertListTab,
  type ReviewStatus,
} from './review.ts';
import type { Alert, AlertSeverity, LogStats } from './types';
import {
  parseAlertListResponse,
  parseAlertResponse,
} from './alertContract';
import {
  parseRoomRisk,
  parseTopWords,
  type RoomRisk,
  type WordCount,
} from './dashboard.ts';
import {
  parseNotificationSettings,
  settingsPatch,
  type NotificationSettings,
  type NotifyLevel,
} from './notificationSettings.ts';
import {
  parseReportSummary,
  reportQuery,
  type ReportScope,
  type ReportSummary,
} from './reports.ts';
import {
  parseClassrooms,
  parseRoomDevice,
  type ClaimCodes,
  type Classroom,
  type RoomDevice,
} from './deviceSetup';
import {
  EMPTY_FILTERS,
  alertQueryParams,
  parseSchools,
  statsQueryParams,
  type AlertFilters,
  type SchoolOption,
} from './alertFilters.ts';

const client = axios.create({
  timeout: 20_000,
  headers: { 'Content-Type': 'application/json' },
});

client.interceptors.request.use(async (config) => {
  const serverUrl = getServerUrl();
  // Demo builds allow cleartext HTTP at the OS level; only LAN hosts may use it.
  if (!isAllowedServerUrl(serverUrl, SERVER_RULES)) {
    throw new Error('Plain HTTP is only allowed to a local network address');
  }
  config.baseURL = serverUrl;
  const token = await getToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

client.interceptors.response.use(
  (response) => response,
  async (error) => {
    const failure = classifyAuthFailure(
      error.response?.status,
      error.response?.data?.detail
    );
    const failedToken = bearerToken(
      error.config?.headers?.Authorization ??
        error.config?.headers?.get?.('Authorization')
    );
    await handleAuthFailure(failure, failedToken, {
      getToken,
      signOut: logout,
      clearLocalPushRegistration,
      onPasswordChangeRequired: notifyPasswordChangeRequired,
    });
    return Promise.reject(error);
  }
);

/**
 * School and dates are sent to the backend; pass `allowSchool` only for super admins
 * (the backend scopes everyone else to their own school or rooms anyway).
 */
export async function fetchAlerts(
  tab: AlertListTab = 'all',
  filters: Pick<AlertFilters, 'from' | 'to' | 'schoolId'> = EMPTY_FILTERS,
  allowSchool = false
): Promise<Alert[]> {
  const { data } = await client.get<unknown>('/alerts/', {
    params: alertQueryParams(tab, filters, allowSchool),
  });
  return parseAlertListResponse(data, '/alerts/');
}

// --- Home dashboards ---------------------------------------------------------------

/** room-risk, top-words and alert lists take these; super admins may add a school. */
export interface ScopeParams {
  classroomId?: string | null;
  schoolId?: string | null;
  from?: string;
  to?: string;
}

function scopeQuery({ classroomId, schoolId, from, to }: ScopeParams): Record<string, string> {
  const params: Record<string, string> = {};
  if (classroomId) params.classroom_id = classroomId;
  if (schoolId) params.school_id = schoolId;
  if (from) params.from = from;
  if (to) params.to = to;
  return params;
}

export async function fetchRoomRisk(scope: ScopeParams): Promise<RoomRisk[]> {
  const { data } = await client.get<unknown>('/alerts/analytics/room-risk', {
    params: scopeQuery(scope),
  });
  return parseRoomRisk(data);
}

export async function fetchTopWords(scope: ScopeParams, limit: number): Promise<WordCount[]> {
  const { data } = await client.get<unknown>('/alerts/analytics/top-words', {
    params: scopeQuery(scope),
  });
  return parseTopWords(data, limit);
}

/** Open alerts the edge flagged for prompt action (not the uncertain ones). */
export async function fetchNeedsAction(scope: ScopeParams): Promise<Alert[]> {
  const { data } = await client.get<unknown>('/alerts/', {
    params: {
      ...scopeQuery({ classroomId: scope.classroomId, schoolId: scope.schoolId }),
      action_needed: true,
      needs_review: false,
      status: 'active',
      limit: 50,
    },
  });
  return parseAlertListResponse(data, '/alerts/');
}

export async function fetchLatestAlerts(scope: ScopeParams, limit: number): Promise<Alert[]> {
  const { data } = await client.get<unknown>('/alerts/', {
    params: {
      ...scopeQuery({ classroomId: scope.classroomId, schoolId: scope.schoolId }),
      limit,
    },
  });
  return parseAlertListResponse(data, '/alerts/');
}

// --- My notifications and reports --------------------------------------------------

export async function fetchNotificationSettings(): Promise<NotificationSettings> {
  const { data } = await client.get<unknown>('/me/notification-settings');
  return parseNotificationSettings(data);
}

export async function updateNotificationSettings(
  level: NotifyLevel,
  on: boolean
): Promise<NotificationSettings> {
  const { data } = await client.patch<unknown>('/me/notification-settings', settingsPatch(level, on));
  return parseNotificationSettings(data);
}

export async function fetchReportSummary(scope: ReportScope): Promise<ReportSummary> {
  const { data } = await client.get<unknown>('/reports/summary', { params: reportQuery(scope) });
  return parseReportSummary(data);
}

/** Download the report PDF into the cache; the backend names the file. */
export async function downloadReportPdf(scope: ReportScope): Promise<string> {
  const serverUrl = getServerUrl();
  if (!isAllowedServerUrl(serverUrl, SERVER_RULES)) {
    throw new Error('Plain HTTP is only allowed to a local network address');
  }
  const token = await getToken();
  if (!token) throw new Error('Authentication required');
  const query = new URLSearchParams(reportQuery(scope, 'pdf')).toString();
  const folder = new Directory(Paths.cache, 'reports');
  if (!folder.exists) folder.create({ intermediates: true });
  const file = await File.downloadFileAsync(
    `${serverUrl.replace(/\/+$/, '')}/reports/export?${query}`,
    folder,
    { headers: { Authorization: `Bearer ${token}` }, idempotent: true }
  );
  return file.uri;
}

export async function reviewAlert(
  alertId: number,
  status: ReviewStatus
): Promise<Alert> {
  const { path, body } = buildReviewRequest(alertId, status);
  const { data } = await client.post<unknown>(path, body);
  return parseAlertResponse(data, path);
}

export async function changePassword(
  currentPassword: string,
  newPassword: string
): Promise<unknown> {
  const { data } = await client.post<unknown>('/auth/change-password', {
    current_password: currentPassword,
    new_password: newPassword,
  });
  return data;
}

// --- Classrooms and QR device setup (admins) -------------------------------------

export async function fetchClassrooms(): Promise<Classroom[]> {
  const { data } = await client.get<unknown>('/classrooms');
  return parseClassrooms(data);
}

export async function fetchDevice(deviceId: string): Promise<RoomDevice> {
  const { data } = await client.get<unknown>(`/devices/${encodeURIComponent(deviceId)}`);
  return parseRoomDevice(data);
}

export async function fetchRoomDevices(classroomId: string): Promise<RoomDevice[]> {
  const { data } = await client.get<unknown>('/devices', { params: { classroom_id: classroomId } });
  if (!Array.isArray(data)) throw new Error('The server sent devices in an unexpected format.');
  return data.map(parseRoomDevice);
}

/** Online state per device id, from each device's own check-in. */
export async function fetchOnlineDevices(): Promise<Map<string, boolean>> {
  const { data } = await client.get<{ devices?: { id: string; online: boolean }[] }>('/devices/status');
  return new Map((data.devices ?? []).map((item) => [item.id, item.online === true]));
}

/** Add a scanned box to a classroom. The box then fetches its own key; none is shown here. */
export async function claimDevice(classroomId: string, codes: ClaimCodes): Promise<RoomDevice> {
  const { data } = await client.post<unknown>(
    `/classrooms/${encodeURIComponent(classroomId)}/devices/claim`,
    { device_code: codes.device_code, claim_code: codes.claim_code }
  );
  return parseRoomDevice(data);
}

export async function fetchMe(): Promise<unknown> {
  const { data } = await client.get<unknown>('/auth/me');
  return data;
}

export async function fetchLogs(): Promise<Alert[]> {
  const { data } = await client.get<unknown>('/logs/');
  return parseAlertListResponse(data, '/logs/');
}

export async function fetchStats(schoolId = '', allowSchool = false): Promise<LogStats> {
  const { data } = await client.get<LogStats>('/logs/stats', {
    params: statsQueryParams(schoolId, allowSchool),
  });
  return data;
}

/** Every school, for the super admin's school filter. */
export async function fetchSchools(): Promise<SchoolOption[]> {
  const { data } = await client.get<unknown>('/schools');
  return parseSchools(data);
}

export async function fetchAvailableAlert(id: number): Promise<Alert | null> {
  try {
    const { data } = await client.get<unknown>(`/alerts/${id}`);
    return parseAlertResponse(data, `/alerts/${id}`);
  } catch (caught: unknown) {
    if (axios.isAxiosError(caught) && caught.response?.status === 404) {
      return null;
    }
    throw caught;
  }
}

export async function postAlert(
  payload: Omit<Alert, 'id' | 'created_at'>
): Promise<Alert> {
  const { data } = await client.post<Alert>('/alerts/', payload);
  return data;
}

export async function postPushToken(token: string): Promise<void> {
  const authToken = await getToken();
  if (!authToken) throw new Error('Authentication required');
  await client.post('/users/push-token', { token });
}

export async function clearPushToken(): Promise<void> {
  const authToken = await getToken();
  if (!authToken) throw new Error('Authentication required');
  // The current backend stores one nullable string per user and exposes no
  // delete route. An empty value detaches this device and is treated as
  // unavailable by controlled-recipient validation.
  await client.post('/users/push-token', { token: '' });
}

export function getErrorDetail(caught: unknown): unknown {
  return axios.isAxiosError(caught)
    ? (caught.response?.data as { detail?: unknown } | undefined)?.detail
    : undefined;
}

export async function checkConnectivity(): Promise<boolean> {
  return checkServerHealth(getServerUrl());
}

export function normalizeSeverity(raw: string): AlertSeverity {
  const severity = raw.trim().toLowerCase();
  return severity === 'high' ||
    severity === 'medium' ||
    severity === 'low'
    ? severity
    : 'unknown';
}

export function getHttpStatus(caught: unknown): number | null {
  return axios.isAxiosError(caught) &&
    typeof caught.response?.status === 'number'
    ? caught.response.status
    : null;
}

export function formatConfidence(confidence: number): string {
  if (!confidence || isNaN(confidence)) return '0%';
  const pct = Math.round(Math.min(Math.max(confidence, 0), 1) * 100);
  return `${pct}%`;
}

export function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (!iso || Number.isNaN(date.getTime())) return '—';
  const time = date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
  const day = date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  return `${time} · ${day}`;
}
