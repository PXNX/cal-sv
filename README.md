# Cal SV

**Cal SV** is a private, editorially styled calendar workspace for recording appointments and selectively sharing a read-only view with other people.

## Capabilities

| Area                   | Included behavior                                                                                                  |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Private workspace      | A signed-in user sees only their own appointments, month calendar, and upcoming agenda.                            |
| Appointment records    | Each appointment stores a date and start time, duration, title, location, and optional URL.                        |
| Recurring appointments | Appointments can repeat daily, weekly, or monthly, with an optional inclusive end date.                            |
| Appointment control    | Owners can create, edit, and permanently delete their own appointments.                                            |
| Shareable calendar     | Owners can make distinct, unguessable links for a read-only public calendar view.                                  |
| Revocation             | An owner can revoke a link immediately; a revoked token renders an unavailable state rather than calendar data.    |
| Responsive interface   | The owner and shared views adapt from desktop workspace to touch-friendly mobile layouts.                          |
| Installable app        | Supported browsers can install Cal SV as a standalone app from the provided install control or their browser menu. |

## Privacy model

> A sharing link is a bearer credential. Anyone who knows an active URL can view the linked calendar’s appointments, but cannot sign in, edit, add, delete, generate links, or see other owners’ calendars.

Appointments are scoped to the authenticated owner’s database user ID. Owner-side procedures require authentication, and edits or deletions are constrained to that same user ID. Public calendar data is only returned after an active, unrevoked share token is resolved.

Recurring series are stored as one owner-scoped appointment plus a recurrence rule. Calendar queries expand only the occurrences required for the requested date range; no duplicate appointment rows are created. Updating or deleting a recurring appointment applies to the whole stored series.

## Install Cal SV

Cal SV includes a web app manifest, a standalone display configuration, a branded application icon, and a service worker that caches the application shell and same-origin static assets for offline launch. It does **not** cache authenticated calendar API responses; when offline, the app shell remains available while current appointment data requires a connection. On a supported browser, select **Install** when the browser offers it. On iPhone or iPad, use the browser share menu and choose **Add to Home Screen**.

## Local development

```bash
pnpm install
pnpm dev
```

The database migration that creates `appointments` and `calendarShareLinks` is located at `drizzle/0001_young_doctor_faustus.sql`. The managed project database has already received this migration.

## Validation

```bash
pnpm check
pnpm test
```

The automated test suite covers protected appointment access, owner scoping of appointment creation and revocation, active public views, and revoked-link rejection. Interface review notes are maintained in [`docs/verification.md`](docs/verification.md).
