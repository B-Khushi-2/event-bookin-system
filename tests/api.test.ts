import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { randomBytes } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createService } from '../backend/app.ts'

const folder = mkdtempSync(join(tmpdir(), 'seatloom-tests-'))
const file = join(folder, 'test.sqlite')
const pass = randomBytes(18).toString('hex')
const app = createService(file)
const server = app.http.listen(0, '127.0.0.1')
let url = '',
  admin = '',
  guest = '',
  other = ''
let serial = 0
const show = (overrides = {}) => ({
  name: 'Night swim',
  code: 'POOL-' + ++serial,
  venue: 'Water Club',
  category: 'Sports',
  startsAt: new Date(Date.now() + 86400000).toISOString(),
  price: 92.75,
  seats: 6,
  ...overrides,
})

async function call(path: string, token = '', body?: unknown, method = body ? 'POST' : 'GET', base = '/api/') {
  const response = await fetch(url + base + path, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
    body: JSON.stringify(body),
  })
  const data = response.status === 204 ? null : await response.json()
  return { status: response.status, data }
}

const demo = (path: string, token = '', body?: unknown) => call(path, token, body, undefined, '/demo/api/')

test('demo login is restricted to two roles and cannot issue a normal session', async () => {
  assert.equal((await call('auth/demo', '', { role: 'admin' })).status, 401)
  for (const input of [{}, { role: 'owner' }, { role: 'admin', email: 'desk@seatloom.local' }]) {
    assert.equal((await demo('auth/demo', '', input)).status, 400)
  }
  assert.equal(
    (await demo('auth/register', '', { name: 'R', email: 'r@example.org', password: pass })).status,
    401,
  )
  assert.equal((await demo('auth/login', '', { email: 'desk@seatloom.local', password: pass })).status, 401)
  assert.equal((await demo('admin/events', admin)).status, 401)
})

test('demo admin can manage only sample events and sign out', async () => {
  const login = await demo('auth/demo', '', { role: 'admin' })
  assert.equal(login.status, 200)
  assert.equal(login.data.user.role, 'admin')
  const token = login.data.token
  assert.equal((await call('admin/events', token)).status, 401)
  assert.equal((await call('events', token, show())).status, 401)
  const created = await demo('events', token, show())
  assert.equal(created.status, 201)
  assert.equal((await call('events/' + created.data.id, admin)).status, 404)
  assert.equal((await demo('logout', token, {})).status, 204)
  assert.equal((await demo('me', token)).status, 401)
})

test('demo user can book and cancel sample tickets without organizer permissions', async () => {
  const login = await demo('auth/demo', '', { role: 'viewer' })
  assert.equal(login.status, 200)
  const token = login.data.token
  assert.equal((await demo('me', token)).data.role, 'viewer')
  assert.equal((await demo('admin/events', token)).status, 403)
  assert.equal((await demo('events', token, show())).status, 403)
  const sample = (await demo('events', token)).data.find((s: { code: string }) => s.code === 'SL-100')
  const booked = await demo('events/' + sample.id + '/book', token, { tickets: 1 })
  assert.equal(booked.status, 201)
  assert.equal((await demo('bookings/me', token)).data[0].id, booked.data.id)
  assert.equal((await demo('bookings/' + booked.data.id + '/cancel', token, {})).data.status, 'cancelled')
})

async function create(fields = {}) {
  const r = await call('events', admin, show(fields))
  assert.equal(r.status, 201)
  return r.data.id as string
}
const seats = async (id: string) => (await call('events/' + id, guest)).data.seats

test('organizer address is reserved even before first setup finishes', async () => {
  const fresh = createService(':memory:')
  const s = fresh.http.listen(0, '127.0.0.1')
  try {
    await once(s, 'listening')
    const address = s.address()
    assert.ok(address && typeof address === 'object')
    const response = await fetch('http://127.0.0.1:' + address.port + '/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Viewer', email: 'Desk@Seatloom.local', password: pass }),
    })
    assert.equal(response.status, 409)
  } finally {
    s.close()
    fresh.close()
  }
})

before(async () => {
  if (!server.listening) await once(server, 'listening')
  const addr = server.address()
  assert.ok(addr && typeof addr === 'object')
  url = 'http://127.0.0.1:' + addr.port
  await app.setAdmin(pass)
  admin = (await call('auth/login', '', { email: 'desk@seatloom.local', password: pass })).data.token
  for (const name of ['Jo', 'Mo']) {
    const r = await call('auth/register', '', { name, email: name + '@example.org', password: pass })
    assert.equal(r.status, 201)
    assert.equal(r.data.user.role, 'viewer')
    if (name === 'Jo') guest = r.data.token
    else other = r.data.token
  }
})
after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()))
  app.close()
  rmSync(folder, { recursive: true, force: true })
})

test('email comparison ignores case and the API never sends a password hash', async () => {
  const creds = { email: 'JO@example.org', password: pass }
  assert.equal((await call('auth/register', '', { ...creds, name: 'New' })).status, 409)
  const r = await call('auth/login', '', creds)
  assert.equal(r.status, 200)
  assert.deepEqual(Object.keys(r.data.user).sort(), ['email', 'name', 'role'])
  assert.equal((await call('auth/login', '', { ...creds, password: 'unrelated' })).status, 401)
})
test('registration rejects role injection and invalid input', async () => {
  assert.equal(
    (await call('auth/register', '', { name: 'ABC', email: 'a@b.co', password: pass, role: 'admin' })).status,
    400,
  )
  assert.equal((await call('auth/register', '', { name: 'ABC', email: 'bad', password: 'short' })).status, 400)
})
test('private routes require valid sessions and logout revokes access', async () => {
  const r = await call('auth/login', '', { email: 'jo@example.org', password: pass })
  for (const path of ['events', 'events/search', 'bookings/me']) {
    assert.equal((await call(path)).status, 401)
    assert.equal((await call(path, 'invalid')).status, 401)
  }
  await call('logout', r.data.token, {})
  assert.equal((await call('events', r.data.token)).status, 401)
})
test('viewer cannot mutate the catalogue', async () => {
  const id = await create()
  for (const [route, method] of [
    ['events', 'POST'],
    ['events/' + id, 'PUT'],
    ['events/' + id, 'DELETE'],
    ['events/' + id + '/add-seats', 'POST'],
  ]) {
    assert.equal((await call(route, guest, {}, method)).status, 403)
  }
})
test('duplicate code on create and update is a conflict, including whitespace and case', async () => {
  await create({ code: 'WAVE' })
  const id = await create()
  const duplicate = show({ code: ' wave ' })
  assert.equal((await call('events', admin, duplicate)).status, 409)
  const { seats: _, ...edit } = duplicate
  assert.equal((await call('events/' + id, admin, edit, 'PUT')).status, 409)
})
test('search combines name, venue, category, UTC dates and inclusive prices', async () => {
  const date = new Date(Date.now() + 172800000).toISOString()
  const id = await create({ name: 'Blue River', startsAt: date })
  const query =
    'events/search?name=river&venue=water&category=sports&minPrice=92.75&maxPrice=92.75&fromDate=' +
    date.slice(0, 10) +
    '&toDate=' +
    date.slice(0, 10)
  assert.equal((await call(query, guest)).data[0].id, id)
  assert.deepEqual((await call(query.replace('water', 'land'), guest)).data, [])
  assert.equal((await call('events/search?minPrice=10&maxPrice=9', guest)).status, 400)
  assert.equal((await call('events/search?fromDate=2027-02-30', guest)).status, 400)
})
test('invalid prices and dates never create events', async () => {
  for (const fields of [
    { price: 0.001 },
    { price: -9 },
    { startsAt: 'invalid' },
    { seats: -1 },
    { cover: 'https://example.org/image' },
  ]) {
    assert.equal((await call('events', admin, show(fields))).status, 400)
  }
})
for (const tickets of [0, -1, 1.2, '1', 7, null]) {
  test('rejects quantity ' + JSON.stringify(tickets) + ' without changing inventory', async () => {
    const id = await create()
    const r = await call('events/' + id + '/book', guest, { tickets })
    assert.equal(r.status, tickets === 7 ? 409 : 400)
    assert.ok(r.data.error)
    assert.equal(await seats(id), 6)
  })
}
test('cannot book past events and they are omitted from discovery', async () => {
  const id = await create({ startsAt: '2020-01-01T12:00:00Z' })
  assert.equal((await call('events/' + id + '/book', guest, { tickets: 1 })).status, 409)
  assert.equal(
    (await call('events', guest)).data.some((e: { id: string }) => e.id === id),
    false,
  )
})
test('price snapshot, owner-only history and exactly-once seat restoration', async () => {
  const id = await create()
  const r = await call('events/' + id + '/book', guest, { tickets: 2 })
  assert.equal(r.status, 201)
  assert.equal(await seats(id), 4)
  assert.equal(r.data.total, 185.5)
  assert.ok(Date.parse(r.data.bookedAt))
  const { seats: _, ...details } = show({ price: 100 })
  assert.equal((await call('events/' + id, admin, details, 'PUT')).status, 200)
  assert.equal((await call('bookings/me', guest)).data[0].total, 185.5)
  assert.deepEqual((await call('bookings/me', other)).data, [])
  const cancel = 'bookings/' + r.data.id + '/cancel'
  assert.equal((await call(cancel, other, {})).status, 403)
  const pair = await Promise.all([call(cancel, guest, {}), call(cancel, guest, {})])
  assert.deepEqual(pair.map((x) => x.status).sort(), [200, 409])
  assert.equal(await seats(id), 6)
  assert.equal((await call('bookings/me', guest)).data[0].status, 'cancelled')
})
test('moving an event into the past blocks cancellation', async () => {
  const id = await create()
  const b = await call('events/' + id + '/book', guest, { tickets: 1 })
  const { seats: _, ...details } = show({ startsAt: '2020-01-01T00:00:00Z' })
  await call('events/' + id, admin, details, 'PUT')
  assert.equal((await call('bookings/' + b.data.id + '/cancel', guest, {})).status, 409)
  assert.equal(await seats(id), 5)
})
test('only one of two simultaneous requests gets the final seat', async () => {
  const id = await create({ seats: 1 })
  const pair = await Promise.all(
    [guest, other].map((token) => call('events/' + id + '/book', token, { tickets: 1 })),
  )
  assert.deepEqual(pair.map((x) => x.status).sort(), [201, 409])
  assert.equal(await seats(id), 0)
})
test('failure inserting a booking rolls back the seat change', async () => {
  const id = await create()
  app.db.exec(
    "CREATE TEMP TRIGGER reject_sale BEFORE INSERT ON reservations BEGIN SELECT RAISE(ABORT,'fixture'); END",
  )
  try {
    assert.equal((await call('events/' + id + '/book', guest, { tickets: 1 })).status, 500)
  } finally {
    app.db.exec('DROP TRIGGER reject_sale')
  }
  assert.equal(await seats(id), 6)
})
test('admin can add seats and retire a booked event without erasing its history', async () => {
  const id = await create({ seats: 0 })
  assert.equal((await call('events/' + id + '/add-seats', admin, { seats: 0 })).status, 400)
  assert.equal((await call('events/' + id + '/add-seats', admin, { seats: 3 })).data.seats, 3)
  const b = await call('events/' + id + '/book', guest, { tickets: 1 })
  assert.equal((await call('events/' + id, admin, undefined, 'DELETE')).status, 204)
  assert.equal((await call('events/' + id, guest)).status, 404)
  assert.equal((await call('bookings/' + b.data.id + '/cancel', guest, {})).status, 200)
})
test('a second connection can read committed events and existing sessions', async () => {
  const id = await create()
  const second = createService(file)
  try {
    assert.ok(second.db.prepare('SELECT id FROM shows WHERE id=?').get(id))
    assert.ok(second.db.prepare('SELECT COUNT(*) AS n FROM sessions').get()?.n)
  } finally {
    second.close()
  }
})

test('all nine protected assessment routes reject anonymous callers', async () => {
  for (const [method, path] of [
    ['POST', 'events'],
    ['GET', 'events'],
    ['GET', 'events/search'],
    ['PUT', 'events/example'],
    ['DELETE', 'events/example'],
    ['POST', 'events/example/book'],
    ['POST', 'events/example/add-seats'],
    ['GET', 'bookings/me'],
    ['POST', 'bookings/example/cancel'],
  ]) {
    const response = await fetch(url + '/api/' + path, { method })
    assert.equal(response.status, 401, method + ' ' + path)
  }
})

test('reopening a closed database preserves bookings, prices and remaining seats', async () => {
  const filename = join(folder, 'restart.sqlite')
  const instance = createService(filename)
  const listener = instance.http.listen(0, '127.0.0.1')
  let bookingId: string
  try {
    await once(listener, 'listening')
    const address = listener.address()
    assert.ok(address && typeof address === 'object')
    const base = 'http://127.0.0.1:' + address.port + '/api/'
    await instance.setAdmin(pass)
    const login = await fetch(base + 'auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'desk@seatloom.local', password: pass }),
    })
    assert.equal(login.status, 200)
    const headers = {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + (await login.json()).token,
    }
    const event = await fetch(base + 'events', { method: 'POST', headers, body: JSON.stringify(show()) })
    assert.equal(event.status, 201)
    const booking = await fetch(base + 'events/' + (await event.json()).id + '/book', {
      method: 'POST',
      headers,
      body: JSON.stringify({ tickets: 2 }),
    })
    assert.equal(booking.status, 201)
    bookingId = (await booking.json()).id
  } finally {
    await new Promise<void>((resolve) => listener.close(() => resolve()))
    instance.close()
  }
  const reopened = createService(filename)
  try {
    const saved = reopened.db
      .prepare('SELECT tickets, total, seats FROM reservations r JOIN shows s ON r.show=s.id WHERE r.id=?')
      .get(bookingId)
    assert.deepEqual({ ...saved }, { tickets: 2, total: 18550, seats: 4 })
  } finally {
    reopened.close()
  }
})
