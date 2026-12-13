import type { DatabaseSync } from 'node:sqlite'
import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto'
import type { Express, RequestHandler } from 'express'
import { fields, line, Problem } from './inputs.ts'

type Person = { id: string; name: string; email: string; role: 'viewer' | 'admin' }
const digest = (s: string) => createHash('sha256').update(s).digest('hex')

function derive(password: string, salt: string) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, 64, (err, key) => (err ? reject(err) : resolve(key)))
  })
}
async function protect(password: string) {
  const salt = randomBytes(16).toString('hex')
  return salt + ':' + (await derive(password, salt)).toString('hex')
}

function credentials(body: unknown, register = false) {
  const b = fields(body, register ? ['name', 'email', 'password'] : ['email', 'password'])
  const email = line(b.email, 'Email', 254).toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Problem('Enter a valid email address.')
  if (typeof b.password !== 'string' || b.password.length < 8 || b.password.length > 128)
    throw new Problem('Use 8 to 128 characters for your password.')
  return { name: register ? line(b.name, 'Name', 65) : '', email, password: b.password }
}

export const staff: RequestHandler = (_req, res, next) => {
  if (res.locals.user.role !== 'admin') return next(new Problem('Organizer access required.', 403))
  next()
}

export function accounts(http: Express, db: DatabaseSync, demo: boolean, save?: () => Promise<void>) {
  async function session(user: Person) {
    const token = (demo ? 'demo.' : '') + randomBytes(32).toString('base64url')
    db.prepare('DELETE FROM sessions WHERE expires<=?').run(Date.now())
    db.prepare('INSERT INTO sessions VALUES (?,?,?)').run(digest(token), user.id, Date.now() + 8 * 3600000)
    await save?.()
    return { token, user: { name: user.name, email: user.email, role: user.role } }
  }

  if (demo) {
    http.post('/api/auth/demo', async (req, res) => {
      const { role } = fields(req.body, ['role'])
      if (role !== 'admin' && role !== 'viewer') throw new Problem('Choose Demo User or Demo Admin.')
      const id = 'demo-' + role
      const name = role === 'admin' ? 'Demo Admin' : 'Demo User'
      const email = id + '@seatloom.local'
      db.prepare("INSERT INTO people VALUES (?,?,?,'',?) ON CONFLICT(id) DO NOTHING").run(id, name, email, role)
      res.json(await session({ id, name, email, role }))
    })
  } else {
    http.post('/api/auth/register', async (req, res) => {
      const { name, email, password } = credentials(req.body, true)
      if (email === 'desk@seatloom.local') throw new Problem('This email is reserved.', 409)
      const id = randomUUID()
      const result = db
        .prepare("INSERT INTO people VALUES (?,?,?,?,'viewer') ON CONFLICT(email) DO NOTHING")
        .run(id, name, email, await protect(password))
      if (!result.changes) throw new Problem('This email is already registered.', 409)
      res.status(201).json(await session({ id, name, email, role: 'viewer' }))
    })
    http.post('/api/auth/login', async (req, res) => {
      const { email, password } = credentials(req.body)
      const user = db.prepare('SELECT * FROM people WHERE email=?').get(email) as
        | (Person & { password: string })
        | undefined
      const [salt, key] = user?.password.split(':') ?? ['missing', '']
      const check = await derive(password, salt)
      if (!user || !timingSafeEqual(check, Buffer.from(key, 'hex')))
        throw new Problem('Email or password is incorrect.', 401)
      res.json(await session(user))
    })
  }

  http.use('/api', (req, res, next) => {
    const token = /^Bearer ((?:demo\.)?[\w-]+)$/.exec(req.get('Authorization') || '')?.[1]
    const user =
      token &&
      db
        .prepare(
          `SELECT p.id,p.name,p.email,p.role FROM sessions s JOIN people p
      ON p.id=s.person WHERE s.digest=? AND s.expires>?`,
        )
        .get(digest(token), Date.now())
    if (!user) throw new Problem('Sign in to continue.', 401)
    res.locals.user = user
    res.locals.digest = digest(token)
    next()
  })
  http.post('/api/logout', async (_req, res) => {
    db.prepare('DELETE FROM sessions WHERE digest=?').run(res.locals.digest)
    await save?.()
    res.sendStatus(204)
  })
  http.get('/api/me', (_req, res) => {
    const { name, email, role } = res.locals.user
    res.json({ name, email, role })
  })

  return async function setAdmin(password: string) {
    const hash = await protect(password)
    db.prepare(
      `INSERT INTO people VALUES (?,'House Desk','desk@seatloom.local',?,'admin')
      ON CONFLICT(email) DO UPDATE SET password=excluded.password WHERE people.role='admin'`,
    ).run(randomUUID(), hash)
    db.prepare("DELETE FROM sessions WHERE person IN (SELECT id FROM people WHERE role='admin')").run()
  }
}
