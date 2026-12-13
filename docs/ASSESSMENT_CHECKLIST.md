# Reference project checklist

This ZIP demonstrates a booking workflow for study. It is not an independently authored assessment submission.

| Area | Evidence and limits |
| --- | --- |
| Accounts and roles | Registration, login, revocable bearer sessions and server-side organizer checks |
| Event management | Studio, code uniqueness, cover selection, archive and add seats |
| Discovery | Upcoming events, combined search, date and price filters |
| Inventory | Conditional updates, transaction rollback and competing final-seat requests |
| Reservations | Owner history, full cancellation and restoration before start |
| Local persistence | SQLite file and automatic schema creation. No PostgreSQL server required |
| Documentation | README, six screenshots, architecture, API guide and measured test report |
| AI disclosure | README identifies Codex contributions. Two ChatGPT links are recorded but unverified. The Codex transcript and personal reflection remain absent |
| Version control | Local Git history begins with the complete reference snapshot on 13 December 2026. The ZIP excludes Git history. Earlier test-first commits are unavailable |
| Publication | The source includes Vercel configuration. Check the actual repository and deployment separately |

## What the tests verify

[API tests](../tests/api.test.ts) exercise registration and sign-in, then check that each of the nine protected assessment routes rejects anonymous requests. The same suite exercises the booking rules, two simultaneous requests for one seat, and data retention after closing and reopening the database. [Browser tests](../tests/ui.mjs) cover both roles and check what happens when an event starts while a booking dialog is open. The [test report](../TEST_REPORT.md) gives measured results and limitations.

## What a candidate must supply independently

The assessment requires an original project in a fresh repository started after receipt of the assessment. Keep genuine test-first commits, credit AI assistance on the commits it helped with and retain the original conversations. Use a public GitHub link or a verified full-history Git bundle as specified in the assessment. Hosting a live demo is optional.

Use these questions to write a personal reflection based on your own work.

1. Which AI tools did you use, and what did you ask each one to do?
2. What design decision did you make yourself? How did you decide?
3. What AI suggestion did you check or change? Which test or observation influenced your decision?
4. How did using AI change your workflow, and what would you do differently next time?

The reference's local snapshot and tests cannot establish another person's authorship or their development process. Do not submit this archive as your own implementation.
