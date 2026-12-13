export class Problem extends Error {
  status: number
  constructor(message: string, status = 400) {
    super(message)
    this.status = status
  }
}

export function fields(body: unknown, keys: string[]): Record<string, unknown> {
  if (
    !body ||
    typeof body !== 'object' ||
    Array.isArray(body) ||
    Object.keys(body).some((k) => !keys.includes(k))
  )
    throw new Problem('Check the submitted fields.')
  return body as Record<string, unknown>
}

export function line(value: unknown, key: string, limit = 120) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > limit)
    throw new Problem(key + ' must contain 1 to ' + limit + ' characters.')
  return value.trim()
}

export const seatLimit = 1000000
export function quantity(value: unknown, allowZero = false) {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < (allowZero ? 0 : 1) || value > seatLimit)
    throw new Problem('Enter a whole number between ' + (allowZero ? 0 : 1) + ' and ' + seatLimit + '.')
  return value
}

export function money(amount: unknown) {
  if (typeof amount !== 'number' || !/^\d+(\.\d{1,2})?$/.test(String(amount)) || amount > 10000000)
    throw new Problem('Use an INR price from 0 to 10,000,000 with up to two decimal places.')
  return Math.round(amount * 100)
}

function datePart(text: string) {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(text) ||
    !Number.isFinite(Date.parse(text)) ||
    new Date(text).toISOString().slice(0, 10) !== text
  )
    throw new Problem('Invalid calendar date.')
  return text
}

export function details(body: unknown, creating: boolean) {
  const v = fields(body, [
    'code',
    'name',
    'category',
    'venue',
    'price',
    'startsAt',
    'cover',
    ...(creating ? ['seats'] : []),
  ])
  const start = line(v.startsAt, 'Event time')
  if (!/^\d{4}-\d\d-\d\dT([01]\d|2[0-3]):[0-5]\d:[0-5]\d(\.\d{1,3})?Z$/.test(start))
    throw new Problem('Use a valid UTC timestamp.')
  datePart(start.slice(0, 10))
  const cover = v.cover
  if (cover != null) {
    if (
      typeof cover !== 'string' ||
      cover.length > 350000 ||
      !/^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]+=*$/.test(cover)
    )
      throw new Problem('Please choose a smaller image.')
    const bytes = Buffer.from(cover.split(',')[1], 'base64')
    if (bytes.length < 32 || bytes.readUInt16BE(bytes.length - 2) !== 0xffd9)
      throw new Problem('Invalid JPEG cover.')
  }
  return {
    code: line(v.code, 'Code', 30).toUpperCase(),
    name: line(v.name, 'Name'),
    category: line(v.category, 'Category', 40),
    venue: line(v.venue, 'Venue'),
    startsAt: new Date(start).toISOString(),
    price: money(v.price),
    seats: creating ? quantity(v.seats, true) : undefined,
    cover,
  }
}

export function filters(query: unknown) {
  const allowed = ['name', 'category', 'venue', 'minPrice', 'maxPrice', 'fromDate', 'toDate']
  const q = fields(query, allowed)
  const values: Record<string, string> = {}
  for (const [k, v] of Object.entries(q)) {
    if (v !== '') values[k] = line(v, k)
  }
  const bound = (s: string | undefined, fallback: number) => {
    if (!s) return fallback
    if (!/^\d+(\.\d{1,2})?$/.test(s)) throw new Problem('Check your price range.')
    return money(Number(s))
  }
  const min = bound(values.minPrice, 0),
    max = bound(values.maxPrice, 1000000000)
  const from = datePart(values.fromDate || '0001-01-01'),
    to = datePart(values.toDate || '9999-12-31')
  if (min > max || from > to) throw new Problem('The lower bound cannot exceed the upper bound.')
  return [
    values.name || '',
    values.venue || '',
    values.category || '',
    values.category || '',
    min,
    max,
    from,
    to,
  ]
}
