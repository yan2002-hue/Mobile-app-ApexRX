/**
 * The ApexRx API client. Every request goes to API_BASE_URL with the signed-in
 * session's bearer token, when there is one. Errors become ApiError, carrying
 * the backend's message (`detail`) and its machine-readable `code`/`reason`.
 */
import { API_BASE_URL } from './config';
import type {
  Me,
  MedicineMatch,
  Page,
  PharmacyAvailability,
  PharmacyLocationDetail,
  PhoneCodeSent,
  PhoneStatus,
  Reservation,
  ReservationDetail,
  ReservationOptions,
  TokenResponse,
} from './types';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string | null = null,
    readonly body: Record<string, unknown> = {},
  ) {
    super(message);
  }
  /** Not reachable at all (offline, server asleep, DNS...). */
  get isNetwork() {
    return this.status === 0;
  }
}

type Hooks = {
  getToken: () => string | null;
  /** The session is gone (signed out elsewhere, idle, expired). */
  onUnauthorized: () => void;
};

let hooks: Hooks = { getToken: () => null, onUnauthorized: () => {} };
export function configureApi(next: Hooks) {
  hooks = next;
}

type Query = Record<string, string | number | boolean | null | undefined | (string | number)[]>;

function buildUrl(path: string, query?: Query) {
  const params: string[] = [];
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value === null || value === undefined || value === '') continue;
    for (const v of Array.isArray(value) ? value : [value]) {
      params.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(v))}`);
    }
  }
  return API_BASE_URL + path + (params.length ? `?${params.join('&')}` : '');
}

function messageFrom(body: Record<string, unknown>, status: number): string {
  const detail = body.detail;
  if (typeof detail === 'string') return detail;
  // 422 validation errors: a list of {loc, msg}.
  if (Array.isArray(detail) && detail.length && typeof detail[0]?.msg === 'string') {
    return detail.map((d) => String(d.msg).replace(/^Value error, /, '')).join('\n');
  }
  return `Request failed (${status}).`;
}

async function request<T>(
  method: string,
  path: string,
  options: { query?: Query; body?: unknown; auth?: boolean; signal?: AbortSignal } = {},
): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  const token = options.auth === false ? null : hooks.getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let response: Response;
  try {
    response = await fetch(buildUrl(path, options.query), {
      method,
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: options.signal,
    });
  } catch (error) {
    if ((error as Error)?.name === 'AbortError') throw error;
    throw new ApiError('network', 0, 'network');
  }

  if (response.status === 204) return undefined as T;
  let body: Record<string, unknown> = {};
  try {
    body = await response.json();
  } catch {
    // Not JSON (a proxy error page, for instance).
  }
  if (!response.ok) {
    const code = (body.code as string) ?? (body.reason as string) ?? null;
    if (response.status === 401 && token) hooks.onUnauthorized();
    throw new ApiError(messageFrom(body, response.status), response.status, code, body);
  }
  return body as T;
}

export const api = {
  // Discovery (public) -------------------------------------------------------
  searchMedicines: (q: string, signal?: AbortSignal) =>
    request<Page<MedicineMatch>>('GET', '/search/medicines', { query: { q, limit: 25 }, auth: false, signal }),

  searchPharmacies: (
    query: {
      product_id: number;
      lat?: number;
      lng?: number;
      sort?: 'distance' | 'price';
      offset?: number;
      /** false when only re-sorting a search already counted in insights. */
      record?: boolean;
      /** 1 to 100 (default 30). */
      limit?: number;
    },
    signal?: AbortSignal,
  ) =>
    request<Page<PharmacyAvailability>>('GET', '/search/pharmacies', {
      query: { ...query, limit: query.limit ?? 30 },
      auth: false,
      signal,
    }),

  pharmacy: (locationId: number, coords?: { lat: number; lng: number } | null) =>
    request<PharmacyLocationDetail>('GET', `/search/pharmacies/${locationId}`, {
      query: { lat: coords?.lat, lng: coords?.lng },
      auth: false,
    }),

  // Account ------------------------------------------------------------------
  register: (body: { name: string; email: string; phone: string; password: string }) =>
    request<Me>('POST', '/auth/register', { body: { ...body, account_type: 'patient' }, auth: false }),

  login: (body: { email: string; password: string; device_token?: string | null }) =>
    request<TokenResponse>('POST', '/auth/login', { body: { ...body, account_type: 'patient' }, auth: false }),

  logout: () => request<void>('POST', '/auth/logout'),
  renewSession: () => request<TokenResponse>('POST', '/auth/session/activity'),
  me: () => request<Me>('GET', '/auth/me'),

  // Push notifications (src/lib/push.ts) ----------------------------------------
  registerPushDevice: (body: { token: string; platform: 'ios' | 'android'; locale: 'en' | 'fr' | 'rw' }) =>
    request<void>('PUT', '/push-devices', { body }),
  removePushDevice: (token: string) => request<void>('POST', '/push-devices/remove', { body: { token } }),
  updateMe: (body: { name?: string; phone?: string }) => request<Me>('PATCH', '/auth/me', { body }),

  phoneStatus: () => request<PhoneStatus>('GET', '/auth/phone'),
  sendPhoneCode: () => request<PhoneCodeSent>('POST', '/auth/phone/send'),
  verifyPhoneCode: (challenge_id: string, code: string) =>
    request<{ verified: boolean }>('POST', '/auth/phone/verify', { body: { challenge_id, code } }),

  // Reservations ---------------------------------------------------------------
  reservationOptions: (locationId: number, productId: number) =>
    request<ReservationOptions>('GET', '/reservations/options', {
      query: { location_id: locationId, product_id: productId },
    }),

  createReservation: (body: {
    location_id: number;
    product_id: number;
    quantity: number;
    unit_version: number;
    client_request_id: string;
    contact_phone?: string | null;
    note?: string | null;
  }) => request<ReservationDetail>('POST', '/reservations', { body }),

  reservations: (offset = 0) => request<Page<Reservation>>('GET', '/reservations', { query: { limit: 30, offset } }),
  reservation: (reference: string) => request<ReservationDetail>('GET', `/reservations/${encodeURIComponent(reference)}`),
  cancelReservation: (reference: string, reason?: string) =>
    request<ReservationDetail>('POST', `/reservations/${encodeURIComponent(reference)}/cancel`, {
      body: reason ? { reason } : {},
    }),
};
