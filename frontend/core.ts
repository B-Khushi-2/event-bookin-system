export interface User {
  name: string
  role: 'admin' | 'viewer'
  email: string
}
export interface Show {
  id: string
  name: string
  code: string
  startsAt: string
  category: string
  venue: string
  seats: number
  price: number
  cover: string | null
}
export interface Booking extends Pick<Show, 'code' | 'venue' | 'name' | 'startsAt' | 'category' | 'id'> {
  status: 'confirmed' | 'cancelled'
  archived: number
  total: number
  bookedAt: string
  tickets: number
}
export type Page = 'Discover' | 'My tickets' | 'Studio'
export const inDemo = () => sessionStorage.getItem('seatloom')?.startsWith('demo.') === true
export async function api<T>(path: string, body?: object, method = body ? 'POST' : 'GET'): Promise<T> {
  const token = sessionStorage.getItem('seatloom')
  const base = path === 'auth/demo' || inDemo() ? '/demo/api/' : '/api/'
  let response
  try {
    response = await fetch(base + path, {
      method,
      body: JSON.stringify(body),
      headers: {
        ...(token ? { Authorization: 'Bearer ' + token } : {}),
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
    })
  } catch {
    throw new Error('Connection lost. Check the server, then try again.')
  }
  if (response.status === 204) return undefined as T
  if (response.status === 401 && token) window.dispatchEvent(new Event('expired'))
  const result = await response.json()
  if (!response.ok) throw new Error(result.error || 'Request failed.')
  return result
}
export const money = (price: number) =>
  price === 0
    ? 'Free'
    : new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      }).format(price)
export const stamp = (s: string) =>
  new Date(s).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })
export const started = (s: string) => Date.parse(s) <= Date.now()
export function localInput(s: string) {
  const d = new Date(s)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}
export const message = (e: unknown) => (e instanceof Error ? e.message : 'Please try again.')
