import express, { type ErrorRequestHandler } from 'express'
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createApi } from './app.ts'
import { openStore, sampleCalendar } from './db.ts'
import { Problem } from './inputs.ts'

export type Snapshot = { bytes: Buffer; etag: string }
export interface Store {
  read(key: string): Promise<Snapshot | undefined>
  save(key: string, bytes: Buffer, etag?: string): Promise<boolean>
}

// Each invocation works on its own copy. Only the matching storage revision may commit.
export function hostedApp(store: Store, password?: string) {
  const host = express()
  host.disable('x-powered-by')
  host.get('/api/health', async (_req, res) => {
    await store.read('regular')
    res.set('Cache-Control', 'no-store').json({ ok: true })
  })
  function routes(demo: boolean): express.RequestHandler {
    return async (req, res, next) => {
      // Vercel appends the rewrite capture to the query. It isn't an event filter.
      const url = new URL(req.url, 'http://localhost')
      url.searchParams.delete('path')
      req.url = url.pathname + url.search
      if (Object.hasOwn(req, 'query')) delete req.query.path
      const key = demo ? 'demo' : 'regular'
      const snapshot = await store.read(key)
      const folder = mkdtempSync(join(tmpdir(), 'seatloom-'))
      const file = join(folder, 'data.sqlite')
      let db: ReturnType<typeof openStore> | undefined
      let closed = false
      function close() {
        if (closed) return
        closed = true
        try {
          db?.close()
        } finally {
          rmSync(folder, { recursive: true, force: true })
        }
      }
      res.once('finish', close)
      res.once('close', close)
      try {
        if (snapshot) writeFileSync(file, snapshot.bytes)
        db = openStore(file)
        db.exec('PRAGMA journal_mode=DELETE')
        async function save() {
          const bytes = readFileSync(file)
          // Compressed Blob reads add W/ to the quoted version used for conditional writes.
          const version = snapshot?.etag.replace(/^W\//, '')
          if (!(await store.save(key, bytes, version)))
            throw new Problem('Another change was saved first. Refresh and try again.', 409)
        }
        const api = createApi(db, demo, save)
        if (!snapshot) {
          sampleCalendar(db)
          if (!demo && password && password.length >= 16) await api.setAdmin(password)
        }
        api.http(req, res, next)
      } catch (err) {
        close()
        next(err)
      }
    }
  }
  host.use('/demo', routes(true))
  host.use(routes(false))
  const unavailable: ErrorRequestHandler = (_err, _req, res, _next) => {
    res.status(503).json({ error: 'Storage is unavailable. Please try again later.' })
  }
  host.use(unavailable)
  return host
}
