# How Seatloom works

## Request flow

1. Vite compiles React, TypeScript and Tailwind CSS into `dist/`. Express serves that folder and the API on the same loopback address.
2. The browser uses `frontend/core.ts` to send JSON and a bearer token. `frontend/main.tsx` renders the event list, reservations and organizer studio. `frontend/Forms.tsx` handles sign-in, event editing and cover preparation. `frontend/Art.tsx` provides the brand, poster and category illustrations.
3. `backend/auth.ts` checks sessions and permissions. `backend/inputs.ts` validates fields. `backend/app.ts` runs parameterized SQL and returns JSON. `backend/main.ts` starts the local server and generates the organizer password.
4. `backend/db.ts` creates the schema and indexes, manages transactions and loads the sample calendar only when no shows exist.

## Demo isolation

In local mode the server mounts a separate copy of the event and booking routes at `/demo/api`. These routes use a fresh in-memory SQLite connection with a sample calendar and two shared identities. Only this copy allows passwordless demo sign-in. A token prefix helps the browser select the correct API. The server verifies token digests and roles in the database for that API on every protected request. The regular database stays on disk, while demo changes disappear on restart.

## Data model

| SQLite table | Stored data | Relationship |
| --- | --- | --- |
| people | ID, name, unique email, salted scrypt hash and role | One owner per session or reservation |
| sessions | SHA-256 token digest and expiry | References a person |
| shows | Unique code, schedule, venue, category, price in paise, seats left, optional cover and archive flag | One show can have many reservations |
| reservations | Ticket count, original total in paise, booking and cancellation timestamps | References one person and one show |

IDs are UUIDs. Foreign keys are enabled. Timestamps use UTC. The UI renders event times in the browser's local time zone. The calendar filter uses UTC dates. A reservation keeps its purchase total even if the ticket price changes. Its event name, venue and time follow organizer edits.

## Why the last seat can only sell once

Booking starts a SQLite `BEGIN IMMEDIATE` transaction. A conditional update decrements seats only if the event is active, has not started and has enough stock. It returns the current unit price. Inserting the reservation and decrementing inventory succeed together. If any step fails, the transaction rolls back.

Cancellation checks ownership, time and prior cancellation inside a write transaction. It restores the original ticket count and records the cancellation time. A repeated cancellation cannot restore seats twice. Adding seats uses a conditional increment and counts outstanding reservations toward the one-million-seat limit.

## Scope

Local mode runs on a single computer. The Vercel entry point uses a separate private Blob snapshot for each calendar, with a temporary database per request and conditional writes. SQLite serializes writes and the synchronous database calls suit small local workloads. The API rejects client-selected roles. The browser keeps its opaque session token in session storage. Sessions expire after eight hours. A server restart revokes old organizer sessions. Signing out revokes the current token when the server receives the request.

The app has no payment processing, email delivery, password recovery. Its organizer password is visible to anyone who can see the server terminal. Use synthetic data and keep the service on loopback. A public service would need operational controls for account management, transport security, abuse prevention, backups and uploaded media.
