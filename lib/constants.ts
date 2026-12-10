import { resolveApiBaseUrl } from './apiConfig.ts';

export const API_BASE_URL = resolveApiBaseUrl(
  process.env.EXPO_PUBLIC_API_BASE_URL
);
export const APP_ENVIRONMENT =
  process.env.EXPO_PUBLIC_APP_ENV?.trim().toLowerCase() ?? 'production';
// The login screen's server option exists in demo, preview and development builds.
// Production builds always use the live server.
export const SERVER_SWITCHING_ENABLED =
  APP_ENVIRONMENT === 'demo' ||
  APP_ENVIRONMENT === 'preview' ||
  APP_ENVIRONMENT === 'development';
// Pre-filled in the login screen's Local address field (the demo laptop on Wi-Fi).
export const LOCAL_SERVER_SUGGESTION =
  process.env.EXPO_PUBLIC_LOCAL_SERVER_URL?.trim() ?? '';
// The EchoSense web app (Forgot password opens its reset page).
export const WEB_APP_URL =
  process.env.EXPO_PUBLIC_WEB_URL?.trim() || 'https://echosense-frontend.vercel.app';
export const REFRESH_INTERVAL_MS = 5000;
export const DETECTION_RECENCY_THRESHOLD_MS = 30_000;
export const MAX_ALERTS_IN_MEMORY = 250;

// Colors, type and spacing live in lib/theme.ts.

export const TEAM = [
  'Khirt Abapo',
  'Dharel Khin Melegrito',
  'RB Jay Salamanes',
];

export const SCHOOL = 'Davao del Norte State College';
export const CAPSTONE_YEAR = '2026';
export const APP_VERSION = '1.0.0';
