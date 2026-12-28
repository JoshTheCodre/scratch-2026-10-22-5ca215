// Neon Auth (Managed Better Auth) client and the House4Rent API helper.
import { createAuthClient } from '@neon/auth'
import { BetterAuthReactAdapter } from '@neon/auth/react/adapters'

const AUTH_URL = import.meta.env.VITE_NEON_AUTH_URL as string | undefined
const API_URL = ((import.meta.env.VITE_API_URL as string | undefined) ?? '').replace(/\/+$/, '')

/** False when this build has no auth URL (e.g. a misconfigured preview). */
export const authConfigured = Boolean(AUTH_URL && API_URL)

export const authClient = createAuthClient(AUTH_URL || 'https://auth.invalid', { adapter: BetterAuthReactAdapter() })

export interface Profile {
  id: string
  name: string
  phone: string | null
  email: string | null
  sellerType: string | null
  verified: boolean
  createdAt: string
}

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    /** Per-field messages when the API rejected a form. */
    public fields?: Record<string, string>,
  ) {
    super(message)
  }
}

const OFFLINE = 'Couldn’t reach House4Rent. Check your connection and try again.'

/**
 * Calls the API. `auth`: 'required' sends the signed-in user's short-lived token (or fails),
 * 'optional' sends it when there is one, 'none' never does (public pages).
 */
export async function api<T>(path: string, init: RequestInit & { auth?: 'required' | 'optional' | 'none' } = {}): Promise<T> {
  if (!API_URL) throw new ApiError(0, 'not_configured', 'This part of House4Rent isn’t switched on yet. Please try again later.')
  const { auth = 'required', headers: extra, ...rest } = init
  const headers: Record<string, string> = { ...(extra as Record<string, string> | undefined) }
  if (rest.body !== undefined) headers['Content-Type'] = 'application/json'
  if (auth !== 'none') {
    const token = await authClient
      .token()
      .then((r) => r.data?.token)
      .catch(() => undefined)
    if (token) headers.Authorization = `Bearer ${token}`
    else if (auth === 'required') throw new ApiError(401, 'unauthorized', 'Please sign in again.')
  }
  let res: Response
  try {
    res = await fetch(`${API_URL}${path}`, { ...rest, headers })
  } catch {
    throw new ApiError(0, 'offline', OFFLINE)
  }
  const body = (await res.json().catch(() => ({}))) as { error?: string; message?: string; errors?: Record<string, string> }
  if (!res.ok) throw new ApiError(res.status, body.error ?? 'error', body.message ?? 'Something went wrong. Please try again.', body.errors)
  return body as T
}

export const getProfile = () => api<Profile>('/me')
export const saveProfile = (p: { name: string; phone?: string }) => api<Profile>('/me', { method: 'PUT', body: JSON.stringify(p) })

/** Plain-language messages for Better Auth error codes. */
export function authErrorMessage(error: { code?: string; message?: string; status?: number } | null | undefined): string {
  switch (error?.code) {
    case 'INVALID_EMAIL_OR_PASSWORD':
    case 'INVALID_PASSWORD':
    case 'CREDENTIAL_ACCOUNT_NOT_FOUND':
      return 'Wrong email or password.'
    case 'USER_ALREADY_EXISTS':
    case 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL':
      return 'An account with this email already exists. Sign in instead.'
    case 'PASSWORD_TOO_SHORT':
      return 'Use at least 8 characters for your password.'
    case 'PASSWORD_TOO_LONG':
      return 'That password is too long.'
    case 'INVALID_EMAIL':
      return 'Enter a valid email address.'
    case 'INVALID_OTP':
    case 'OTP_EXPIRED':
      return 'That code is wrong or has expired. Request a new one.'
    case 'TOO_MANY_ATTEMPTS':
      return 'Too many attempts. Wait a minute and try again.'
  }
  if (error?.status === 429) return 'Too many attempts. Wait a minute and try again.'
  if (!error?.status) return OFFLINE
  return error.message || 'Something went wrong. Please try again.'
}
