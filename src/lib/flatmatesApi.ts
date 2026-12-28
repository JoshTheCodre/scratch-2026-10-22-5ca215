// Calls to the flatmate routes of the House4Rent API.
import { api } from './auth'
import type { FlatmateInput, FlatmatePost } from './flatmates'

export interface FlatmateQuery {
  place?: string
  campus?: string
  kind?: string
  /** "male" | "female": posts open to this person. */
  fits?: string
  /** Most rent per year, in naira. */
  max?: number
  page?: number
}

export interface FlatmatePage {
  posts: FlatmatePost[]
  total: number
  next: number | null
}

export function listFlatmates(q: FlatmateQuery) {
  const params = new URLSearchParams()
  for (const [k, v] of Object.entries(q)) if (v !== undefined && v !== '' && v !== 0) params.set(k, String(v))
  const qs = params.toString()
  return api<FlatmatePage>(`/flatmates${qs ? `?${qs}` : ''}`, { auth: 'none' })
}

/** Signed-in viewers send their token so the API can say whether the post is theirs. */
export const getFlatmate = (id: number, signedIn: boolean) => api<FlatmatePost>(`/flatmates/${id}`, { auth: signedIn ? 'optional' : 'none' })
export const myFlatmates = () => api<{ posts: FlatmatePost[] }>('/flatmates/mine')
export const createFlatmate = (input: FlatmateInput) => api<FlatmatePost>('/flatmates', { method: 'POST', body: JSON.stringify(input) })
export const updateFlatmate = (id: number, input: FlatmateInput) => api<FlatmatePost>(`/flatmates/${id}`, { method: 'PUT', body: JSON.stringify(input) })
/** closed = found someone; active = reopen, or renew for another 30 days. */
export const setFlatmateStatus = (id: number, status: 'active' | 'closed') =>
  api<FlatmatePost>(`/flatmates/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) })
export const deleteFlatmate = (id: number) => api<{ ok: true }>(`/flatmates/${id}`, { method: 'DELETE' })
export const contactFlatmate = (id: number) => api<{ name: string; phone: string | null }>(`/flatmates/${id}/contact`, { method: 'POST' })
export const reportFlatmate = (id: number, reason: string, details?: string) =>
  api<{ ok: true }>(`/flatmates/${id}/report`, { method: 'POST', body: JSON.stringify({ reason, details }) })
