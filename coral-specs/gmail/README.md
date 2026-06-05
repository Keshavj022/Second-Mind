# Gmail source (Coral spec)

Read-only Gmail access for Second Mind, over Google OAuth 2.0 (authorization-code
with PKCE). Exposes message/thread ids, snippets, and label metadata, plus a
header-only `message_detail(id)` function. No message bodies are read.

> Based on the Coral community `gmail` spec
> (`vendor/coral/sources/community/gmail/manifest.yaml`), adapted for the
> Second Mind backend (read-only, privacy-first: patterns not content).

## What it provides

| Table / function          | Endpoint                                   | Notes |
| ------------------------- | ------------------------------------------ | ----- |
| `gmail.messages`          | `users.messages.list`                      | Returns `id`, `thread_id` only. Filter with `query` (Gmail `q`) and `label_id`. |
| `gmail.threads`           | `users.threads.list`                       | `id`, `snippet`, `history_id`. Same filters. |
| `gmail.labels`            | `users.labels.list`                        | `id`, `name`, `type`, `message_list_visibility`. Not paginated. |
| `gmail.message_detail(id)`| `users.messages.get?format=METADATA`       | Header-only metadata for one message: `Subject/From/To/Date`, label ids, snippet, internal date, size. |

Required vs optional: **optional** in Second Mind's source registry
(required sources are `github`, `notion`, `apple_health`).

## Scopes

Uses `https://www.googleapis.com/auth/gmail.readonly`.

We deliberately do **not** use `gmail.metadata`: the `messages.list` / `threads.list`
`q` search parameter is rejected under the metadata-only scope, and several
synthesis queries rely on `q`. We still only ever request `format=METADATA` for
message detail, so no message bodies are fetched even with the broader scope.

## 1. Create a Google OAuth client

1. Go to the Google Cloud Console: <https://console.cloud.google.com/>.
2. Create (or pick) a project.
3. Enable the **Gmail API**: APIs & Services → Library → search "Gmail API" → Enable.
4. Configure the OAuth consent screen (APIs & Services → OAuth consent screen):
   - User type: **External** (or Internal if you have a Workspace org).
   - Add yourself as a **Test user** while the app is in "Testing".
   - Add the scope `https://www.googleapis.com/auth/gmail.readonly`.
5. Create credentials: APIs & Services → Credentials → **Create Credentials** →
   **OAuth client ID** → Application type: **Desktop app**.
   - A Desktop-app client supports the loopback redirect Coral uses and issues a
     client secret.
6. Copy the **Client ID** and **Client secret**.

### Redirect URI

Coral uses a loopback redirect with a **random local port**
(`redirect_uri_port_mode: random`, configured redirect
`http://127.0.0.1:0/oauth/callback`). For a **Desktop-app** OAuth client, Google
accepts any `http://127.0.0.1:<port>/...` loopback redirect automatically — you
do **not** need to pre-register a fixed port. If you instead create a "Web
application" client, register `http://127.0.0.1/oauth/callback` (and Google will
accept the random port on the loopback host).

## 2. Environment variables / inputs

These map to the spec's `inputs`:

| Input                 | Kind   | What it is |
| --------------------- | ------ | ---------- |
| `OAUTH_CLIENT_ID`     | secret | Google OAuth client ID. |
| `OAUTH_CLIENT_SECRET` | secret | Google OAuth client secret. |
| `ACCESS_TOKEN`        | secret | Obtained via the OAuth flow (or pasted manually). |

In Second Mind's `.env`, the corresponding suggested names are
`GMAIL_OAUTH_CLIENT_ID` / `GMAIL_OAUTH_CLIENT_SECRET`; the backend maps them into
Coral's input store at `coral source add` time.

## 3. Install the source

```bash
coral source add --file coral-specs/gmail/manifest.yaml
```

Then complete the OAuth flow when prompted (this opens a browser to Google and
captures the token on the loopback port), or choose "Paste token" to provide an
existing `gmail.readonly` access token.

## 4. Verify

```bash
coral source lint coral-specs/gmail/manifest.yaml

coral sql "SELECT id, name, type FROM gmail.labels LIMIT 5"
coral sql "SELECT id, thread_id FROM gmail.messages LIMIT 1"
coral sql "SELECT id, snippet, history_id FROM gmail.threads LIMIT 1"
```

Header-only detail for a specific message:

```bash
coral sql "SELECT id, internal_date, size_estimate FROM gmail.message_detail('<message_id>')"
```

## Synthesis use (Second Mind)

- Response-time / volume patterns to people the user said matter (JOIN with the
  values inventory and Calendar attendees).
- Email volume by hour of day; unread-count drift over time.
- All header-only — consistent with the privacy stance (patterns, not content).

## Notes / caveats

- `users.messages.list` returns only `id` + `threadId`; per-message headers
  require the `message_detail(id)` function (a per-id GET). Budget for rate
  limits when fanning out many detail calls.
- Gmail API quota is per-project; `429` responses are retried using the
  `Retry-After` header (see `rate_limit` in the manifest).
