# Seatloom API

The default base URL is `http://127.0.0.1:4310/api`. Send JSON bodies with `Content-Type: application/json`. Except for health, registration and login, supply `Authorization: Bearer <token>`. Signed-in routes accept both roles. Organizer routes require the admin role on the server.

| Method and path | Access | Request and result |
| --- | --- | --- |
| GET /health | Public | Returns `{"ok":true}` |
| POST /auth/register | Public | Name, email and password. Returns a viewer and session token, 201 |
| POST /auth/login | Public | Email and password. Returns user and token |
| GET /me | Signed in | Name, email and role |
| POST /logout | Signed in | Revoke this session, 204 |
| GET /events | Signed in | Upcoming visible events, earliest first |
| GET /events/search | Signed in | Same list with filters |
| GET /events/:id | Signed in | Single unarchived event |
| GET /admin/events | Organizer | All unarchived events, including past ones |
| POST /events | Organizer | Create event, 201 |
| PUT /events/:id | Organizer | Replace event details, omitting seats |
| DELETE /events/:id | Organizer | Archive listing, 204 |
| POST /events/:id/add-seats | Organizer | `{"seats":5}` returns updated inventory |
| POST /events/:id/book | Signed in | `{"tickets":2}` returns a reservation, 201 |
| GET /bookings/me | Signed in | Current owner's history, newest first |
| POST /bookings/:id/cancel | Owner | Cancel the full booking before the start time |

## Demo access

Send `POST /demo/api/auth/demo` with `{"role":"viewer"}` or `{"role":"admin"}`. The response includes a demo bearer token and user. Use `/demo/api` as the base for subsequent requests, including `GET /me` and `POST /logout`. The demo uses its own sample data and supports the same event and booking operations as regular sessions. Email registration and password login are unavailable in the demo. Regular and demo tokens cannot be used interchangeably.

## Example event request

Replace the timestamp with a future UTC time when trying this example.

```json
{
  "code": "WAVE-01",
  "name": "Sound Workshop",
  "category": "Workshop",
  "venue": "Studio One",
  "startsAt": "2030-09-16T12:30:00.000Z",
  "price": 350.50,
  "seats": 24
}
```

- Authentication accepts lowercase field names `email` and `password`. Include `name` for registration. A role field is rejected. Registration and login return `{token, user}`.
- Codes are trimmed, uppercased and unique even after archival. The API accepts INR prices from zero through ten million with up to two decimals. Initial seats can be zero. Booking and seat additions require positive whole numbers.
- The optional `cover` field holds a JPEG data URL up to 350,000 characters. Omitting it on edit retains the cover. Sending `null` removes it. The browser accepts JPEG, PNG and WebP files up to 5 MiB and crops them to 800 × 428 before sending.
- Both list endpoints accept `name` and `venue` substrings, exact `category`, inclusive `minPrice` and `maxPrice`, and inclusive UTC dates `fromDate` and `toDate` in YYYY-MM-DD format. Combine filters with `&`. Example `/events/search?category=Music&maxPrice=800`.
- Responses use 200 unless stated otherwise. Errors use `{"error":"message"}`. Typical statuses include 400 for validation, 401 for an invalid session, 403 for permission, 404 for missing records, 409 for conflicts and 413 for oversized bodies. No endpoint collects payment.
