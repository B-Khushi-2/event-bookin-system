# Seatloom test report

Verified on 13 December 2026 on Windows with Node.js 22.17.1, npm 10.9.2, Vite 6.4.6 and Microsoft Edge 159.0.4402.55.

## Results

| Check | Observed result |
| --- | --- |
| `npm run build` | TypeScript and production build passed |
| `npm run coverage` | 21 API tests passed, 0 failed, 0 skipped |
| `npm run test:ui -- --capture` | Both roles completed the browser workflow. Six screenshots saved in [docs/screenshots](docs/screenshots/) |

The test suite uses a temporary database and local HTTP requests. It covers email handling, organizer permissions, session checks, duplicate codes, filtering, invalid input, past events, booking ownership, cancellation, adding stock, archival and persistence across connections. A competing pair of requests tested the final seat. A forced insert failure tested rollback. These checks do not measure production load.

The registration regression test initially returned 201 when a viewer tried to register the organizer email before organizer setup. The server now reserves that address and returns 409. The full API suite passed after the fix.

## API test coverage

Node's experimental test coverage measured the server files loaded during the API suite.

| File | Lines | Branches | Functions |
| --- | ---: | ---: | ---: |
| app.ts | 98.25% | 87.80% | 85.00% |
| auth.ts | 97.89% | 89.74% | 93.33% |
| db.ts | 83.33% | 100.00% | 66.67% |
| inputs.ts | 99.13% | 92.45% | 100.00% |
| **Combined** | **96.03%** | **90.51%** | **89.80%** |

The percentages exclude the server startup script and frontend. No frontend coverage percentage or standalone lint result is claimed.

## Browser checks

Playwright drove a headless Edge browser against a fresh in-memory database. The script checked horizontal overflow at 375, 768 and 1440 pixels on sign-in, registration, discovery, filters, ticket selection, ticket history, organizer studio and event creation.

The functional flow exercised registration, sold-out state, category filtering, name search, selecting two tickets, confirmation, session restoration after refresh, cancellation, organizer sign-in, cover upload, event creation, seat addition, editing and deletion. The script checked for uncaught page errors. Browser actions used the desktop viewport. Narrow widths were checked by resizing the same browser, without a physical touch device.

## Reproduce

Run from the project root after installing the locked dependencies. Microsoft Edge is required for the default browser check.

```sh
npm run build
npm test
npm run coverage
npm run test:ui
```
