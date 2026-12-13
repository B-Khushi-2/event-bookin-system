import { DatabaseSync } from 'node:sqlite'
import { randomUUID } from 'node:crypto'

export function openStore(file: string) {
  const db = new DatabaseSync(file)
  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 4000;
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS people (
      id TEXT PRIMARY KEY, name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('admin','viewer'))
    ) STRICT;
    CREATE TABLE IF NOT EXISTS sessions (
      digest TEXT PRIMARY KEY, person TEXT NOT NULL REFERENCES people(id), expires INTEGER NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS shows (
      id TEXT PRIMARY KEY, code TEXT UNIQUE NOT NULL COLLATE NOCASE,
      name TEXT NOT NULL, venue TEXT NOT NULL, category TEXT NOT NULL, startsAt TEXT NOT NULL,
      price INTEGER NOT NULL CHECK(price >= 0), seats INTEGER NOT NULL CHECK(seats >= 0),
      cover TEXT, archived INTEGER NOT NULL DEFAULT 0
    ) STRICT;
    CREATE INDEX IF NOT EXISTS schedule ON shows(archived, startsAt);
    CREATE TABLE IF NOT EXISTS reservations (
      id TEXT PRIMARY KEY, person TEXT NOT NULL REFERENCES people(id),
      show TEXT NOT NULL REFERENCES shows(id), tickets INTEGER NOT NULL CHECK(tickets > 0),
      total INTEGER NOT NULL CHECK(total >= 0), bookedAt TEXT NOT NULL, cancelledAt TEXT
    ) STRICT;
    CREATE INDEX IF NOT EXISTS history ON reservations(person, bookedAt DESC);
  `)
  return db
}

// Keep the callback synchronous so no other request can enter this transaction.
export function write<T>(db: DatabaseSync, action: () => T): T {
  db.exec('BEGIN IMMEDIATE')
  try {
    const value = action()
    db.exec('COMMIT')
    return value
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}

const samples = [
  ['Analog After Dark', 'Music', 'Echo Room, Mumbai', 750, 28],
  ['Clay & Coffee', 'Workshop', 'Form Studio, Pune', 450, 5],
  ['The Last Laugh', 'Comedy', 'Club Mango, Mumbai', 599, 0],
  ['Courtside Sunday', 'Sports', 'West Court, Pune', 300, 60],
  ['A Play in Blue', 'Theatre', 'Orchid Hall, Mumbai', 650, 18],
  ['A Table for Twelve', 'Food', 'Olive House, Goa', 1250, 4],
  ['Frame by Frame', 'Cinema', 'Open Air Cinema, Pune', 250, 30],
  ['Sunday Sound Bath', 'Music', 'Palm Grove, Goa', 0, 15],
  ['Print & Pattern', 'Workshop', 'Paper Mill, Mumbai', 800, 22],
] as const

export function sampleCalendar(db: DatabaseSync) {
  write(db, () => {
    if (db.prepare('SELECT id FROM shows LIMIT 1').get()) return
    const insert = db.prepare(`INSERT INTO shows(id,code,name,category,venue,startsAt,price,seats)
      VALUES (?,?,?,?,?,?,?,?)`)
    samples.forEach(([name, category, venue, price, seats], i) => {
      const date = new Date()
      date.setUTCDate(date.getUTCDate() + 3 + i * 2)
      date.setUTCHours(13 + (i % 3), 0, 0, 0)
      insert.run(randomUUID(), 'SL-' + (100 + i), name, category, venue, date.toISOString(), price * 100, seats)
    })
  })
}
