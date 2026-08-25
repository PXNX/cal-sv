# Cal SV

**Cal SV** is a private, editorially styled calendar workspace for recording appointments and selectively sharing a read-only view with other people.

## Capabilities

| Area | Included behavior |
|---|---|
| Private workspace | A signed-in user sees only their own appointments, month calendar, and upcoming agenda. |
| Appointment records | Each appointment stores a date and start time, duration, title, location, and optional URL. |
| Appointment control | Owners can create, edit, and permanently delete their own appointments. |
| Shareable calendar | Owners can make distinct, unguessable links for a read-only public calendar view. |
| Revocation | An owner can revoke a link immediately; a revoked token renders an unavailable state rather than calendar data. |
| Responsive interface | The owner and shared views adapt from desktop workspace to touch-friendly mobile layouts. |

## Privacy model

> A sharing link is a bearer credential. Anyone who knows an active URL can view the linked calendar’s appointments, but cannot sign in, edit, add, delete, generate links, or see other owners’ calendars.

Appointments are scoped to the authenticated owner’s database user ID. Owner-side procedures require authentication, and edits or deletions are constrained to that same user ID. Public calendar data is only returned after an active, unrevoked share token is resolved.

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
