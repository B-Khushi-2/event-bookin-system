import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { mkdirSync } from 'node:fs'
import { createService } from '../backend/app.ts'
import { sampleCalendar } from '../backend/db.ts'

const app = createService(':memory:')
const adminPass = randomBytes(18).toString('hex')
const userPass = randomBytes(18).toString('hex')
await app.setAdmin(adminPass)
sampleCalendar(app.db)
const server = app.http.listen(0, '127.0.0.1')
await once(server, 'listening')
let browser
try {
  browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge', headless: true })
  const page = await browser.newPage({ timezoneId: 'Asia/Kolkata' })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.setDefaultTimeout(8000)
  const pick = (s) => page.locator(s)
  const button = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => button(name).click()
  const fill = (name, value) => pick('input[name=' + name + ']').fill(value)
  const dialog = pick('dialog')
  async function inspect(name, save = true) {
    for (const width of [375, 768, 1440]) {
      await page.setViewportSize({ width, height: width === 375 ? 812 : 1000 })
      await page.evaluate(() => document.fonts.ready)
      const overflow = await page.evaluate(() =>
        [document.documentElement, ...document.querySelectorAll('dialog, .card, .row')]
          .filter((el) => el.scrollWidth > el.clientWidth + 1)
          .map((el) => el.tagName + el.className),
      )
      assert.deepEqual(overflow, [], name + ' at ' + width + ' overflowed ' + overflow.join(','))
      if (
        save &&
        process.argv.includes('--capture') &&
        (width === 1440 || (width === 375 && name === 'discover'))
      ) {
        mkdirSync('docs/screenshots', { recursive: true })
        await page.screenshot({ path: 'docs/screenshots/' + name + (width === 375 ? '-mobile' : '') + '.png' })
      }
    }
    console.log('Checked ' + name + ' at 375, 768 and 1440')
  }
  await page.goto('http://127.0.0.1:' + server.address().port)
  await pick('.auth-form').waitFor()
  await inspect('sign-in')
  await click('Demo User')
  await pick('.card').first().waitFor()
  assert.equal(await button('Studio').count(), 0)
  await pick('.card').first().getByRole('button', { name: 'Book tickets' }).click()
  await click('Confirm booking')
  await click('View my tickets')
  await pick('.ticket').waitFor()
  await page.reload()
  await click('My tickets')
  await pick('.ticket').waitFor()
  await click('Cancel booking')
  await dialog.locator('.primary').click()
  await pick('.ticket .eyebrow').filter({ hasText: 'cancelled' }).waitFor()
  await click('Sign out')
  await click('Demo Admin')
  await button('Create event').waitFor()
  await pick('.row').first().getByText('Add seats').click()
  await dialog.locator('.primary').click()
  await page.getByText('Seats added.').waitFor()
  await page.reload()
  await button('Create event').waitFor()
  await click('Sign out')
  console.log('Both demo roles passed including reload and logout')
  await click('Create account')
  assert.equal(await button('Demo Admin').count(), 0)
  await inspect('registration', false)
  await fill('name', 'Riya')
  await fill('email', 'attendee@example.org')
  await fill('password', userPass)
  await pick('form .primary').click()
  await pick('.card').first().waitFor()
  assert.equal(await pick('.card').count(), 9)
  assert.equal(await pick('.card').first().locator('.stock').textContent(), '28 left')
  assert.equal(await button('Studio').count(), 0)
  assert.ok(await button('Sold out').isDisabled())
  await inspect('discover')
  await click('Filters')
  await inspect('filters', false)
  await page.getByLabel('Category').fill('Music')
  await click('Apply filters')
  await pick('.card').nth(2).waitFor({ state: 'detached' })
  await pick('.card').first().waitFor()
  assert.equal(await pick('.card').count(), 2)
  await click('Clear search')
  await pick('.card').nth(8).waitFor()
  await pick('.search input').fill('Analog')
  await click('Search')
  await button('Book tickets').first().waitFor()
  await button('Clear search').waitFor()
  await pick('.card').nth(1).waitFor({ state: 'detached' })
  await click('Book tickets')
  await click('Increase quantity')
  assert.equal(await page.getByLabel('Ticket quantity').inputValue(), '2')
  await inspect('booking')
  await click('Confirm booking')
  await click('View my tickets')
  await pick('.ticket').waitFor()
  await inspect('tickets')
  await page.reload()
  await click('My tickets')
  await click('Cancel booking')
  await dialog.locator('.primary').click()
  await pick('.ticket .eyebrow').filter({ hasText: 'cancelled' }).waitFor()
  await click('Sign out')
  await fill('email', 'desk@seatloom.local')
  await fill('password', adminPass)
  await pick('form .primary').click()
  await click('Studio')
  await pick('.thumb').first().waitFor()
  await inspect('studio')
  const png = await pick('.thumb').first().screenshot()
  await click('Create event')
  await inspect('editor', false)
  for (const [name, value] of Object.entries({
    name: 'Test concert',
    code: 'TEST-01',
    category: 'Music',
    venue: 'Studio',
    startsAt: new Date().getFullYear() + 1 + '-08-01T19:30',
    price: '50',
    seats: '2',
  }))
    await fill(name, value)
  await pick('.pick input').setInputFiles({ name: 'cover.png', mimeType: 'image/png', buffer: png })
  await page.getByAltText('Cover preview').waitFor()
  await click('Publish event')
  const row = pick('.row').filter({ hasText: 'Test concert' })
  await row.locator('img').waitFor()
  await row.getByText('Add seats').click()
  await dialog.locator('.primary').click()
  await row.getByText(/3 seats/).waitFor()
  await row.getByText('Edit', { exact: true }).click()
  await fill('venue', 'Another stage')
  await click('Save changes')
  await row.getByText('Another stage').waitFor()
  await row.getByText('Delete').click()
  await click('Delete event')
  await page.getByText('Event removed.').waitFor()
  await row.waitFor({ state: 'detached' })
  await click('Discover')
  const first = pick('.card').first()
  await first.getByRole('button', { name: 'Book tickets' }).click()
  assert.ok(await button('Confirm booking').isEnabled())
  const { startsAt } = app.db
    .prepare('SELECT startsAt FROM shows WHERE archived=0 ORDER BY startsAt LIMIT 1')
    .get()
  await page.clock.setFixedTime(new Date(startsAt))
  await dialog.getByText('This event has started.').waitFor()
  assert.ok(await button('Confirm booking').isDisabled())
  await click('Go back')
  assert.ok(await first.getByRole('button', { name: 'Started' }).isDisabled())
  console.log('Booking disabled at the event start time in both the dialog and card')
  assert.deepEqual(errors, [])
  console.log('Passed both roles on browser ' + browser.version())
} finally {
  await browser?.close()
  server.close()
  app.close()
}
