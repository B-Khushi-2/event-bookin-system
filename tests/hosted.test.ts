import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { randomBytes } from 'node:crypto'
import { hostedApp, type Snapshot } from '../backend/hosted.ts'

test('hosted sessions and seats survive cold starts, racing writes conflict, demo is isolated', async () => {
  const snapshots = new Map<string, Snapshot>()
  let revision = 0
  let racing = false
  let release!: () => void
  const barrier = new Promise<void>((resolve) => {
    release = resolve
  })
  let arrived = 0
  const adminPassword = randomBytes(20).toString('hex')
  const start = () =>
    hostedApp(
      {
        async read(key) {
          const saved = snapshots.get(key)
          return saved && { ...saved, etag: 'W/' + saved.etag }
        },
        async save(key, bytes, etag) {
          if (racing) {
            if (++arrived === 2) release()
            await barrier
          }
          if (snapshots.get(key)?.etag !== etag) return false
          snapshots.set(key, { bytes, etag: '"' + ++revision + '"' })
          return true
        },
      },
      adminPassword,
    ).listen(0, '127.0.0.1')
  const first = start()
  const second = start()
  try {
    if (!first.listening) await once(first, 'listening')
    if (!second.listening) await once(second, 'listening')
    const call = async (server: typeof first, path: string, token = '', body?: object) => {
      const addr = server.address()
      assert.ok(addr && typeof addr === 'object')
      const result = await fetch('http://127.0.0.1:' + addr.port + path, {
        method: body ? 'POST' : 'GET',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(8000),
      })
      return { status: result.status, data: result.status === 204 ? null : await result.json() }
    }
    const login = await call(first, '/api/auth/login', '', {
      email: 'desk@seatloom.local',
      password: adminPassword,
    })
    assert.equal(login.status, 200)
    const admin = login.data.token
    assert.equal((await call(second, '/api/admin/events', admin)).status, 200)
    const credentials = { email: 'guest@example.org', password: randomBytes(15).toString('hex') }
    const guest = await call(first, '/api/auth/register', '', { ...credentials, name: 'Visitor' })
    assert.equal(guest.status, 201)
    const token = guest.data.token
    const listing = await call(second, '/api/events?path=events', token)
    assert.equal(listing.status, 200)
    const sample = listing.data[0]
    const filtered = await call(second, '/api/events/search?path=events%2Fsearch&name=Analog', token)
    assert.equal(filtered.data.length, 1)
    const path = '/api/events/' + sample.id + '/book'
    racing = true
    const results = await Promise.all(
      [first, second].map((s) => call(s, path, token, { tickets: sample.seats })),
    )
    racing = false
    assert.deepEqual(results.map((r) => r.status).sort(), [201, 409])
    assert.equal((await call(first, '/api/events/' + sample.id, token)).data.seats, 0)
    const demo = await call(first, '/demo/api/auth/demo', '', { role: 'admin' })
    assert.equal(demo.status, 200)
    assert.equal((await call(second, '/demo/api/admin/events', demo.data.token)).data[0].seats, sample.seats)
    assert.equal((await call(first, '/api/admin/events', demo.data.token)).status, 401)
    assert.equal((await call(second, '/api/logout', token, {})).status, 204)
    assert.equal((await call(first, '/api/me', token)).status, 401)
  } finally {
    first.close()
    second.close()
  }
})
