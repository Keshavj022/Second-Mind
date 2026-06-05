# Strava source (`strava`)

Read-only Coral source over the [Strava API v3](https://developers.strava.com/docs/reference/).
Exposes a single authenticated athlete's activities and profile so Second Mind
can compare stated fitness identity against actual training behavior
(consistency, recovery via heart rate, solo vs. social activities).

- **Coral schema name:** `strava`
- **Required:** No (optional source — synthesis checks `has_schema("strava")` first)
- **Backend:** HTTP, base URL `https://www.strava.com/api/v3`
- **Auth:** OAuth 2.0 (authorization code) **or** a pasted access token

## Tables

| Table              | Endpoint                  | Shape         | Notes |
| ------------------ | ------------------------- | ------------- | ----- |
| `strava.activities`| `GET /athlete/activities` | JSON array    | Page-paginated (`page` / `per_page`, max 200). Filterable by `after` / `before` (epoch seconds). |
| `strava.athlete`   | `GET /athlete`            | Single object | The authenticated athlete's profile. |

Key columns (flattened with `__` for any nested fields — none here):
`activities.id, name, type, sport_type, start_date_local, distance, moving_time,
elapsed_time, total_elevation_gain, average_heartrate, average_speed, kudos_count,
athlete_count`; `athlete.id, username, firstname, lastname, city, state, country,
sex, weight`.

> Note: `activities.average_heartrate` is part of the documented `SummaryActivity`
> schema but is frequently **NULL** in the `GET /athlete/activities` (summary)
> response — full HR data may only appear on the detailed activity endpoint
> (`GET /activities/{id}`). Treat it as best-effort. `athlete` returns the full
> `DetailedAthlete` only when the token has `profile:read_all`; with `read` it
> returns a summary athlete (id/username/names present; some profile fields may
> be absent).

Auth runs as `Authorization: Bearer <ACCESS_TOKEN>` (HeaderAuth via a `from:
template` header — the shape Coral's schema accepts for bearer-style tokens).

## Getting credentials

You need a Strava API application to obtain OAuth credentials (or to mint a token
to paste). Strava issues both per Strava account.

### 1. Create a Strava API application

1. Sign in at <https://www.strava.com/settings/api> (Settings → "My API Application").
2. Fill in the application form:
   - **Application Name:** e.g. `Second Mind (local)`
   - **Category:** Data Importer (or any)
   - **Website:** `http://127.0.0.1` (any valid URL is accepted)
   - **Authorization Callback Domain:** `127.0.0.1`
     - Strava validates only the **domain/host** of the callback, not the port or
       path. Coral uses a loopback redirect on a random port
       (`http://127.0.0.1:<random>/oauth/callback`), so registering the host
       `127.0.0.1` is sufficient. Do **not** put a port or path here.
3. After creating it, the page shows your **Client ID** and **Client Secret**.

### 2. Scopes

This source requests (comma-delimited, as Strava requires):

```
read,activity:read_all
```

- `read` — basic profile (`GET /athlete`).
- `activity:read_all` — all activities, including those marked "Only You".

During the OAuth consent screen, make sure the `activity:read_all` checkbox is
ticked, otherwise private activities are omitted.

### 3. Redirect URI

Coral runs a loopback OAuth callback:

- **Redirect URI used by Coral:** `http://127.0.0.1:0/oauth/callback` with
  `redirect_uri_port_mode: random` (Coral picks an open port at connect time).
- **What to register in the Strava console:** Authorization Callback **Domain**
  = `127.0.0.1` (Strava only checks the host).

## Environment variables / inputs

Set these as Coral secrets (Coral prompts for them on `coral source add`, or you
can supply them non-interactively). All three are `kind: secret`.

| Input                 | Purpose                                                        |
| --------------------- | ------------------------------------------------------------- |
| `STRAVA_CLIENT_ID`    | Strava app Client ID (needed for the OAuth flow).             |
| `STRAVA_CLIENT_SECRET`| Strava app Client Secret (needed for the OAuth flow).         |
| `ACCESS_TOKEN`        | OAuth access token. Filled automatically by the "Connect with Strava" OAuth flow, or paste one manually via the "Paste access token" method. |

Pasted access tokens from the Strava settings page are short-lived (~6 hours);
prefer the OAuth flow, which refreshes automatically.

## Install

```bash
coral source add --file coral-specs/strava/manifest.yaml
```

Then connect credentials (interactive — choose "Connect with Strava" for OAuth,
or "Paste access token"):

```bash
coral source add --interactive strava
```

## Verify

```bash
# Most recent activities
coral sql "SELECT id, name, sport_type, start_date_local, distance, moving_time FROM strava.activities LIMIT 5"

# Filter to a time window (epoch seconds)
coral sql "SELECT id, name FROM strava.activities WHERE after = 1714521600 LIMIT 5"

# Profile
coral sql "SELECT id, username, firstname, lastname, city, country FROM strava.athlete LIMIT 1"
```

You can also lint and test the spec:

```bash
coral source lint coral-specs/strava/manifest.yaml
coral source test strava
```

## Rate limits

Strava's default limits are 100 requests / 15 min and 1000 / day. The spec sets
`rate_limit.extra_statuses: [429]` with `retry_after_header: Retry-After` so Coral
backs off on throttling.

## Synthesis use (Second Mind)

- Training consistency vs. stated fitness identity claim (`activities` count/cadence
  joined with `second_mind.intentions`/`second_mind.values`).
- Recovery / stress proxy via `average_heartrate` trends (when present; see note above).
- Social vs. solo activities via `athlete_count` (1 = solo).
