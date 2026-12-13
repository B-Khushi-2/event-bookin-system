# Seatloom

A ticket booking app with two views. Attendees can find events, reserve tickets and cancel bookings. Organizers manage listings, covers and availability in Studio.

**Provenance** — OpenAI Codex generated this learning reference. See [My AI Usage](#my-ai-usage) and the [assessment checklist](docs/ASSESSMENT_CHECKLIST.md) before using it.

![Discover shows three illustrated event cards, dates, venues, prices and availability](docs/screenshots/discover.png)

## Vercel setup for a small demo

Use the repository root, the included Vercel configuration and Node.js 24. Connect a dedicated **private** Vercel Blob store to the project before deploying. The integration provides `BLOB_READ_WRITE_TOKEN`. Keep it server-side. To provision a regular organizer, set a strong `SEATLOOM_ADMIN_PASSWORD` of at least 16 characters before the first regular write. The optional organizer uses `desk@seatloom.local`. Demo access does not require that secret.

The hosted API stores regular and demo data in separate private SQLite snapshots. It reads a fresh copy for each request and uses version checks on writes. A competing change can return a conflict. Refresh before trying again. The hosted demo persists across restarts. Do not use sensitive data in shared demo profiles. This setup transfers the complete snapshot per request and is intended for light evaluation traffic. Monitor storage and operation limits.

## Run on your computer

Use Node.js 22.17.1 and npm 10.9.2 for the tested environment. Extract the ZIP, then open a terminal inside the Seatloom folder containing `package.json`. The first command needs a network connection or a populated npm cache.

```sh
npm ci
npm start
```

On Windows, use `npm.cmd ci` and `npm.cmd start` if PowerShell blocks npm scripts. Wait for the server to print its address, then open [Seatloom locally](http://127.0.0.1:4310). Keep the terminal open. Node 22 may show warnings for experimental SQLite and TypeScript support.

The start command type-checks the project, builds the UI and serves the app and API on one port. Stop it with Ctrl+C. On later runs, `npm run serve` reuses the latest build. If port 4310 is busy, run `$env:PORT = "4311"` in PowerShell before starting, then open the address printed by the server.

## Try both roles

On the sign-in screen, select **Demo User** to explore events and book sample tickets, or **Demo Admin** to open the organizer studio. Neither button needs an email or password. Use the sign-out icon in the header to switch roles.

The demo uses a separate sample calendar. All visitors using the same demo role share its activity. In local mode the sample events, bookings, uploads and demo sessions reset when the server restarts. Use sample information only. Demo changes never affect regular accounts or their events.

## Use regular accounts locally

1. Select **Create account**. Use a test email and a unique password of 8–128 characters. Registration signs you in as an attendee.
2. Search for **Analog**, select **Book tickets**, change the quantity, confirm and open **My tickets**. A cancellation before the event starts returns all tickets to inventory. No money is collected.
3. Sign out using the arrow in the header. Sign in as `desk@seatloom.local` with the temporary password printed in your local terminal. The password changes each time the server starts. Keep it private.
4. Open **Studio**. Create an event, upload an optional cover, add seats, edit the venue or remove the listing. Removing an event keeps its booking history and reserves its code.

The first launch creates nine fictional listings with dates relative to that launch. Changes persist in `storage/seatloom.sqlite`. The app includes its own SQLite schema and needs no external database service, account, API key or environment file. Keep the storage folder private.

## Screenshots

These are browser captures of the running app with sample data. The dates and inventory may differ on your computer.

| Sign in | Booking |
| --- | --- |
| ![Sign in](docs/screenshots/sign-in.png) | ![Ticket selector](docs/screenshots/booking.png) |
| **My tickets** | **Organizer studio** |
| ![Ticket history](docs/screenshots/tickets.png) | ![Organizer studio](docs/screenshots/studio.png) |

[Open the mobile discovery screen](docs/screenshots/discover-mobile.png)

## Project layout

- [frontend/](frontend/) holds the HTML entry point, React views, CSS and artwork.
- [backend/](backend/) holds the Express API, authentication, SQLite schema and server entry point.
- [tests/](tests/) holds the API and browser checks.

Run npm commands from the project root. The two folders share one package lockfile and one start command. Vite builds the frontend into the root `dist/` folder. Express serves it alongside the API.

## Development and tests

| Command | Purpose |
| --- | --- |
| `npm run build` | Run strict TypeScript checks and build the React app with Vite |
| `npm test` | Run API tests against disposable SQLite storage |
| `npm run coverage` | Measure the server modules exercised by the API tests |
| `npm run test:ui` | After building, run the browser workflow using installed Microsoft Edge |
| `npm run test:ui -- --capture` | Repeat the workflow and replace the six screenshots |

Browser tests use Playwright Core. If Chrome is installed instead of Edge, set `$env:BROWSER_CHANNEL = "chrome"` in PowerShell before the test. Screenshots use the Asia/Kolkata time zone. Browser tests run their own in-memory service and require no running server.

- [Architecture, schema and design decisions](docs/ARCHITECTURE.md)
- [HTTP API and input rules](docs/API.md)
- [Test report](TEST_REPORT.md)
- [Assessment checklist and gaps](docs/ASSESSMENT_CHECKLIST.md)
- [Original conversation record status](prompts/README.md)

## My AI Usage

**ChatGPT.** The requester supplied [two ChatGPT links](prompts/ChatGPT/shared-links.txt) for Seatloom’s AI usage records. The links were saved as provided. Their contents and accessibility remain unverified.

**OpenAI Codex.** Codex generated Seatloom’s React frontend, Express backend, SQLite schema, original SVG artwork, tests, setup instructions and documentation. Codex ran the automated checks and used Playwright to capture the application in Microsoft Edge.

**What verification caught.** An API test showed that a visitor could register the organizer email before setup finished. The server returned 201 and created an attendee account. Codex reserved the address and reran the test, which then returned 409 as expected. The regression test is in [tests/api.test.ts](tests/api.test.ts).

Codex prepared the Vercel entry point and private snapshot storage, implemented the two demo logins and added tests for isolation, unauthorized access, booking persistence after closing SQLite and the exact start-time boundary in the browser. The first local Git snapshot was taken after the app was built. It cannot demonstrate the earlier order of tests and implementation.

This example contains no candidate's personal reflection or original AI session exports. The ZIP excludes Git metadata. See [prompts/](prompts/README.md) for the record status and the [assessment checklist](docs/ASSESSMENT_CHECKLIST.md) for questions to consider when documenting your own work.
