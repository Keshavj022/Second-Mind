# Google Calendar — Coral source spec (Second Mind)

Read-only access to the authenticated user's **Google Calendar** via the
[Calendar API v3](https://developers.google.com/calendar/api/v3/reference).
Exposes two tables — `google_calendar.calendars` and `google_calendar.events` —
for the Second Mind synthesis pipeline (meeting density, deep-work blocks held vs
skipped, time in 1:1s with people the user says matter).

> Based on the Coral **core** `google_calendar` spec
> (`vendor/coral/sources/core/google_calendar/manifest.yaml`), trimmed to the
> two tables Second Mind needs and the `calendar.readonly` scope.

- **Required vs optional:** optional (per `app/sources/registry.py`).
- **Auth:** Google OAuth 2.0 (authorization code + PKCE).
- **Scope:** `https://www.googleapis.com/auth/calendar.readonly` (read-only).
- **Base URL:** `https://www.googleapis.com/calendar/v3`

---

## 1. Create a Google OAuth client

You need an OAuth client ID + secret from the **Google Cloud Console**. The same
Google Cloud project can be reused for the Second Mind Gmail and YouTube sources
(they're all Google), but each Coral source stores its own client ID/secret/token
under its own input keys.

1. Go to <https://console.cloud.google.com/> and create (or select) a project.
2. **APIs & Services → Library →** search for **"Google Calendar API"** → **Enable**.
3. **APIs & Services → OAuth consent screen:**
   - User type: **External** (or **Internal** if you have a Workspace org).
   - Fill app name / support email. Add yourself under **Test users** while the
     app is in "Testing" status (so the unverified-app warning doesn't block you).
   - Add the scope `https://www.googleapis.com/auth/calendar.readonly`.
4. **APIs & Services → Credentials → Create Credentials → OAuth client ID:**
   - **Application type: Desktop app** (recommended — Coral uses a loopback
     redirect, and Desktop clients accept arbitrary `http://127.0.0.1:<port>`
     loopback redirects without pre-registering each port).
   - Note the generated **Client ID** and **Client secret**.

### Redirect URI

Coral runs the OAuth flow on a **loopback** address with a **random** port
(`redirect_uri_port_mode: random`). The manifest declares:

```
http://127.0.0.1/oauth/callback     (port omitted → Coral binds a free port at runtime)
```

For a **Desktop app** OAuth client, Google accepts any `http://127.0.0.1`
loopback redirect, so you do **not** need to pre-register the exact port. (If you
instead create a **Web application** client, you must register the redirect URI
explicitly and Web clients won't accept a random loopback port — so prefer the
**Desktop app** client type.)

---

## 2. Set credentials / env vars

The spec declares one variable and three secret inputs. On
`coral source add`, Coral reads each from an environment variable of the same
name, or prompts interactively with `--interactive`:

| Input | Kind | Meaning |
| ----- | ---- | ------- |
| `GOOGLE_CALENDAR_API_BASE` | variable | API base URL. Has a default; leave unset unless testing against a mock. |
| `GOOGLE_CALENDAR_OAUTH_CLIENT_ID` | secret | Google OAuth 2.0 client ID (Desktop app). |
| `GOOGLE_CALENDAR_OAUTH_CLIENT_SECRET` | secret | The paired client secret. |
| `GOOGLE_CALENDAR_ACCESS_TOKEN` | secret | OAuth access token — filled automatically by the "Connect Google Calendar" OAuth flow, or pasted manually. |

The cleanest path is the built-in OAuth flow: when adding the source
interactively, choose the **"Connect Google Calendar"** credential method. Coral
opens the consent screen in your browser, you grant the `calendar.readonly`
scope, and Coral stores the resulting access token (and refresh metadata) locally
in `GOOGLE_CALENDAR_ACCESS_TOKEN`. "Paste access token" is the fallback for
tokens minted elsewhere (e.g. the
[OAuth 2.0 Playground](https://developers.google.com/oauthplayground/) — paste
the raw token, no `Bearer ` prefix).

---

## 3. Install the source

From the repo root (`/Users/keshav/code/hackathons/second-mind`):

```bash
coral source add --file coral-specs/google_calendar/manifest.yaml
```

Add `--interactive` to be prompted for the OAuth credential method and inputs:

```bash
coral source add --file coral-specs/google_calendar/manifest.yaml --interactive
```

Validate the spec and live connectivity:

```bash
coral source lint coral-specs/google_calendar/manifest.yaml
coral source test google_calendar
```

---

## 4. Verify

List your calendars:

```bash
coral sql "SELECT id, summary, primary, time_zone, access_role FROM google_calendar.calendars LIMIT 5"
```

Read events from the primary calendar (`calendar_id` is bound into the request
path; omitting it defaults to `'primary'`):

```bash
coral sql "SELECT id, summary, start_date_time, end_date_time, organizer__email \
  FROM google_calendar.events \
  WHERE calendar_id = 'primary' \
    AND time_min = '2026-05-01T00:00:00Z' \
    AND time_max = '2026-06-01T00:00:00Z' \
  LIMIT 5"
```

`'primary'` is always valid (the user's main calendar). Any `id` from the
`calendars` table also works as `calendar_id`.

---

## 5. Tables & columns

### `google_calendar.calendars` — `GET /users/me/calendarList`
| Column | Source field | Notes |
| ------ | ------------ | ----- |
| `id` | `id` | Use as `calendar_id` for events. |
| `summary` | `summary` | Calendar title. |
| `description` | `description` | |
| `time_zone` | `timeZone` | |
| `access_role` | `accessRole` | owner / reader / writer / freeBusyReader. |
| `selected` | `selected` | Shown in the Google Calendar UI. |
| `primary` | `primary` | True for the main calendar. |

Pagination: `nextPageToken` cursor via `pageToken`, page size via `maxResults`
(default 100, max **250**).

### `google_calendar.events` — `GET /calendars/{calendar_id}/events`
`calendar_id` is a filter substituted into the request path (defaults to
`'primary'`). The spec always sends `singleEvents=true` and `orderBy=startTime`
so recurring events are expanded into concrete instances with real
`start.dateTime` / `end.dateTime` values.

| Column | Source field | Notes |
| ------ | ------------ | ----- |
| `calendar_id` | (filter) | The calendar queried; 'primary' when omitted. |
| `id` | `id` | |
| `summary` | `summary` | Event title. |
| `status` | `status` | confirmed / tentative / cancelled. |
| `start_date_time` | `start.dateTime` | Timestamp; NULL for all-day events. |
| `start_date` | `start.date` | All-day start (YYYY-MM-DD). |
| `end_date_time` | `end.dateTime` | Timestamp. |
| `end_date` | `end.date` | All-day end (YYYY-MM-DD). |
| `organizer__email` | `organizer.email` | |
| `creator__email` | `creator.email` | |
| `location` | `location` | |
| `attendees` | `attendees` | JSON array (email, responseStatus, organizer, self). |
| `html_link` | `htmlLink` | |
| `created` | `created` | Timestamp. |
| `updated` | `updated` | Timestamp. |

Filters: `calendar_id` (optional, defaults to 'primary'), `time_min` → `timeMin`,
`time_max` → `timeMax` (both RFC3339). Pagination: `nextPageToken` cursor via
`pageToken`, page size via `maxResults` (default 250, max **2500**).

> Note on nested columns: scalar nested fields are flattened with a double
> underscore (`organizer__email` = `organizer.email`). The `start.dateTime` /
> `end.dateTime` timestamps are exposed as `start_date_time` / `end_date_time`
> (Timestamp type), matching the Coral core spec convention; query them with
> exactly those names.

---

## 6. Privacy note

Read-only (`calendar.readonly`). Coral pulls calendar data on demand and never
writes back to Google. OAuth tokens and all pulled data stay on the local machine
per the Second Mind local-first stance.
