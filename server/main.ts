import { mkdirSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import { createService } from './app.ts'
import { sampleCalendar } from './db.ts'

const port = Number(process.env.PORT || 4310)
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid PORT')
mkdirSync('storage', { recursive: true })
const service = createService('storage/seatloom.sqlite')
const password = randomBytes(12).toString('base64url')
const server = service.http.listen(port, '127.0.0.1', async () => {
  try {
    await service.setAdmin(password)
    sampleCalendar(service.db)
    console.log('Seatloom is available at http://127.0.0.1:' + port)
    console.log('Local organizer: desk@seatloom.local')
    console.log('Organizer password for this run: ' + password)
    console.log('Use Create account for a separate attendee login.')
  } catch (error) {
    server.close()
    throw error
  }
})
server.on('error', () => {
  console.error('Could not start. Check that port ' + port + ' is free.')
  process.exitCode = 1
})
