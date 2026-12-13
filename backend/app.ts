import express, { type ErrorRequestHandler } from 'express'
import { randomUUID } from 'node:crypto'
import { resolve } from 'node:path'
import { accounts, staff } from './auth.ts'
import { openStore, sampleCalendar, write } from './db.ts'
import { Problem, details, fields, filters, quantity, seatLimit } from './inputs.ts'

const now = () => new Date().toISOString()
const catalogue = `SELECT id,name,code,category,startsAt,venue,price/100.0 AS price,seats,cover
  FROM shows WHERE archived=0`
const history = `SELECT r.id, r.show AS eventId, s.name, s.venue, s.startsAt, s.code,
  s.category, s.archived, r.tickets, r.bookedAt, r.total/100.0 AS total,
  CASE WHEN r.cancelledAt IS NULL THEN 'confirmed' ELSE 'cancelled' END AS status
  FROM reservations r JOIN shows s ON r.show=s.id WHERE r.person=?`

export function createService(filename: string) {
  const db = openStore(filename)
  const demoDb = openStore(':memory:')
  sampleCalendar(demoDb)
  const main = createApi(db, false)
  const http = express()
  http.disable('x-powered-by')
  http.use('/demo', createApi(demoDb, true).http)
  http.use(main.http)
  http.use(express.static(resolve('dist')))
  return {
    db,
    http,
    setAdmin: main.setAdmin,
    close() {
      demoDb.close()
      db.close()
    },
  }
}

export function createApi(db: ReturnType<typeof openStore>, demo: boolean, save?: () => Promise<void>) {
  const http = express()
  http.disable('x-powered-by')
  http.use('/api', (_req, res, next) => {
    res.set('Cache-Control', 'no-store')
    next()
  })
  http.use(express.json({ limit: '400kb' }))
  http.get('/api/health', (_req, res) => {
    res.json({ ok: true })
  })
  const setAdmin = accounts(http, db, demo, save)
  function find(id: string) {
    const event = db.prepare(catalogue + ' AND id=?').get(id)
    if (!event) throw new Problem('Event not found.', 404)
    return event
  }
  const booking = (person: string, id: string) => db.prepare(history + ' AND r.id=?').get(person, id)

  http.get('/api/admin/events', staff, (_req, res) => {
    res.json(db.prepare(catalogue + ' ORDER BY startsAt').all())
  })
  http.get(['/api/events', '/api/events/search'], (req, res) => {
    const args = filters(req.query)
    res.json(
      db
        .prepare(
          catalogue +
            ` AND startsAt>?
      AND instr(lower(name),lower(?))>0 AND instr(lower(venue),lower(?))>0
      AND (?='' OR category=? COLLATE NOCASE)
      AND price BETWEEN ? AND ? AND substr(startsAt,1,10) BETWEEN ? AND ?
      ORDER BY startsAt,code`,
        )
        .all(now(), ...args),
    )
  })
  http.get('/api/events/:id', (req, res) => {
    res.json(find(req.params.id))
  })
  http.post('/api/events', staff, async (req, res) => {
    const v = details(req.body, true),
      id = randomUUID()
    db.prepare(
      `INSERT INTO shows(id,code,name,category,startsAt,venue,price,seats,cover)
      VALUES (?,?,?,?,?,?,?,?,?)`,
    ).run(id, v.code, v.name, v.category, v.startsAt, v.venue, v.price, v.seats!, v.cover ?? null)
    await save?.()
    res.status(201).json(find(id))
  })
  http.put('/api/events/:id', staff, async (req, res) => {
    const v = details(req.body, false)
    const id = req.params.id
    db.prepare(
      `UPDATE shows SET code=?,name=?,category=?,startsAt=?,venue=?,price=?,
      cover=CASE WHEN ? THEN cover ELSE ? END WHERE id=? AND archived=0`,
    ).run(
      v.code,
      v.name,
      v.category,
      v.startsAt,
      v.venue,
      v.price,
      Number(v.cover === undefined),
      v.cover ?? null,
      id,
    )
    await save?.()
    res.json(find(id))
  })
  http.delete('/api/events/:id', staff, async (req, res) => {
    const changed = db.prepare('UPDATE shows SET archived=1 WHERE id=? AND archived=0').run(req.params.id)
    if (!changed.changes) throw new Problem('Event not found.', 404)
    await save?.()
    res.sendStatus(204)
  })
  http.post('/api/events/:id/add-seats', staff, async (req, res) => {
    const n = quantity(fields(req.body, ['seats']).seats)
    const id = req.params.id
    const change = db
      .prepare(
        `UPDATE shows SET seats=seats+? WHERE id=? AND archived=0 AND startsAt>?
      AND seats+?+(SELECT coalesce(sum(tickets),0) FROM reservations WHERE show=? AND cancelledAt IS NULL)<=?`,
      )
      .run(n, id, now(), n, id, seatLimit)
    const event = find(id)
    if (!change.changes) throw new Problem('Event has started or capacity would exceed one million.', 409)
    await save?.()
    res.json(event)
  })

  http.post('/api/events/:id/book', async (req, res) => {
    const count = quantity(fields(req.body, ['tickets']).tickets)
    const user = res.locals.user.id,
      id = randomUUID(),
      show = req.params.id
    const result = write(db, () => {
      const time = now()
      const sale = db
        .prepare(
          `UPDATE shows SET seats=seats-?
        WHERE id=? AND archived=0 AND startsAt>? AND seats>=? RETURNING price`,
        )
        .get(count, show, time, count)
      if (!sale) {
        const event = find(show)
        throw new Problem(
          String(event.startsAt) <= time ? 'This event has started.' : 'Not enough seats available.',
          409,
        )
      }
      db.prepare(`INSERT INTO reservations VALUES (?,?,?,?,?,?,NULL)`).run(
        id,
        user,
        show,
        count,
        Number(sale.price) * count,
        time,
      )
      return booking(user, id)
    })
    await save?.()
    res.status(201).json(result)
  })
  http.get('/api/bookings/me', (_req, res) => {
    res.json(db.prepare(history + ' ORDER BY r.bookedAt DESC, r.rowid DESC').all(res.locals.user.id))
  })
  http.post('/api/bookings/:id/cancel', async (req, res) => {
    const person = res.locals.user.id,
      id = req.params.id
    const result = write(db, () => {
      const row = db.prepare('SELECT * FROM reservations WHERE id=?').get(id)
      if (!row) throw new Problem('Booking not found.', 404)
      if (row.person !== person) throw new Problem('Only the owner can cancel.', 403)
      if (row.cancelledAt) throw new Problem('This booking is already cancelled.', 409)
      const time = now()
      const change = db
        .prepare('UPDATE shows SET seats=seats+? WHERE id=? AND startsAt>?')
        .run(row.tickets, row.show, time)
      if (!change.changes) throw new Problem('The event has already started.', 409)
      db.prepare('UPDATE reservations SET cancelledAt=? WHERE id=?').run(time, id)
      return booking(person, id)
    })
    await save?.()
    res.json(result)
  })
  http.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Route not found.' })
  })
  const errors: ErrorRequestHandler = (err, _req, res, _next) => {
    if (err instanceof Problem) res.status(err.status).json({ error: err.message })
    else if (err.message?.includes('UNIQUE constraint failed: shows.code'))
      res.status(409).json({ error: 'This event code is already in use.' })
    else if (err.status === 413) res.status(413).json({ error: 'Image is too large.' })
    else if (err.status === 400) res.status(400).json({ error: 'Malformed JSON request.' })
    else res.status(500).json({ error: 'Could not complete the request.' })
  }
  http.use(errors)
  return { http, setAdmin }
}
