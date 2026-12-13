# Seatloom test report

Verified on 13 December 2026 on Windows with Node.js 22.17.1, npm 10.9.2, Vite 6.4.6 and Microsoft Edge 159.0.4402.55.

## Results

| Check | Observed result |
| --- | --- |
| `npm run build` | TypeScript and production build passed |
| `npm run coverage` | 27 API tests passed, 0 failed, 0 skipped |
| `npm run test:ui -- --capture` | Both roles completed the browser workflow. Six screenshots saved in [docs/screenshots](docs/screenshots/) |

The test suite uses a temporary database and local HTTP requests. It covers email handling, organizer permissions, session checks, duplicate codes, filtering, invalid input, past events, booking ownership, cancellation, adding stock, archival and persistence across connections. A competing pair of requests tested the final seat. A forced insert failure tested rollback. These checks do not measure production load.

The registration regression test initially returned 201 when a viewer tried to register the organizer email before organizer setup. The server now reserves that address and returns 409. The full API suite passed after the fix.

All nine protected assessment routes returned 401 without a token. A separate test created a six-seat event through the API, booked two seats, stopped its HTTP server and closed SQLite. Reopening that database recovered the two-ticket booking, a total of 18,550 paise and four remaining seats.

## API test coverage

Node's experimental test coverage measured the server files loaded during the API suite.

| File | Lines | Branches | Functions |
| --- | ---: | ---: | ---: |
| app.ts | 98.98% | 84.62% | 90.91% |
| auth.ts | 100.00% | 94.12% | 100.00% |
| db.ts | 100.00% | 87.50% | 100.00% |
| hosted.ts | 90.00% | 94.44% | 71.43% |
| inputs.ts | 99.13% | 92.31% | 100.00% |
| **Combined** | **98.22%** | **90.61%** | **93.44%** |

The hosted integration test simulates private storage across two app instances and checks that competing writes cannot both succeed. It does not exercise a live Vercel store. The percentages exclude the Blob SDK entry point, server startup script and frontend. No frontend coverage percentage or standalone lint result is claimed.

## Browser checks

Both demo buttons were tested in Edge. Demo User booked and cancelled tickets. Demo Admin opened Studio and added a seat. Reload and logout worked for both roles. The regular account still saw the original inventory. A second check on the running local app at 375 pixels confirmed both demo home screens and sign-out.

Playwright drove a headless Edge browser against a fresh in-memory database. The script checked horizontal overflow at 375, 768 and 1440 pixels on sign-in, registration, discovery, filters, ticket selection, ticket history, organizer studio and event creation.

The functional flow exercised registration, sold-out state, category filtering, name search, selecting two tickets, confirmation, session restoration after refresh, cancellation, organizer sign-in, cover upload, event creation, seat addition, editing and deletion. The script checked for uncaught page errors. Browser actions used the desktop viewport. Narrow widths were checked by resizing the same browser, without a physical touch device.

With the booking dialog open, Playwright advanced the browser clock to the exact event start. The confirmation button and the event card both disabled booking. The API suite separately checks rejection of a past event using the server clock.

## Reproduce

Run from the project root after installing the locked dependencies. Microsoft Edge is required for the default browser check.

```sh
npm run build
npm test
npm run coverage
npm run test:ui
```
