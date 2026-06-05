# Reddit source (Second Mind)

Read-only Coral source exposing a single Reddit user's own activity:
**saved** items, **submitted** posts, **comments**, and subreddit
**subscriptions**. Backed by the Reddit API at `https://oauth.reddit.com`,
authenticated with a Bearer access token obtained from a Reddit **script** OAuth
app via the password grant.

## What it provides

| Table                  | Endpoint                                    | What it is                                  |
| ---------------------- | ------------------------------------------- | ------------------------------------------- |
| `reddit.saved`         | `GET /user/<username>/saved`                | Posts and comments you've saved             |
| `reddit.submitted`     | `GET /user/<username>/submitted`            | Posts you've submitted                      |
| `reddit.comments`      | `GET /user/<username>/comments`             | Comments you've written                     |
| `reddit.subscriptions` | `GET /subreddits/mine/subscriber`           | Subreddits you're subscribed to             |

All listing endpoints return rows under `data.children[].data`, so the useful
fields are flattened with the `data__` prefix (e.g. `data__subreddit`,
`data__created_utc`). Listings are cursor-paginated via the `after` cursor.

**Required vs optional:** Reddit is an **optional** source in Second Mind.

## 1. Create a Reddit "script" OAuth app

1. Sign in to Reddit, then go to **https://www.reddit.com/prefs/apps**.
2. Click **"are you a developer? create an app..."** (or **"create another
   app..."**).
3. Fill in:
   - **name**: e.g. `second-mind`
   - **type**: select **script** (this is the personal-use app type; it uses
     the password grant and needs no browser redirect).
   - **description**: optional.
   - **about url**: optional.
   - **redirect uri**: required by the form even for script apps. Use
     `http://127.0.0.1/oauth/callback` (it is not actually used by the password
     grant; Reddit just requires the field to be non-empty).
4. Click **create app**. On the resulting card:
   - The string **directly under the app name** (top-left of the card) is your
     **client id** → `REDDIT_CLIENT_ID`.
   - The **secret** field is your **client secret** → `REDDIT_CLIENT_SECRET`.

> Coral / Second Mind never uses an interactive browser redirect for Reddit
> script apps. The redirect URI you register is a placeholder. (For other
> Second Mind OAuth sources that *do* use the browser flow, the convention is
> `http://127.0.0.1/oauth/callback` with a random callback port — Coral's
> `redirect_uri_port_mode: random`. Reddit does not use that here.)

## 2. Scopes

The token must be issued with these scopes (space-delimited):

```
history identity mysubreddits read save
```

- `history`  – read `/user/<name>/saved`, `/submitted`, `/comments`
- `identity` – confirm the authenticated account
- `mysubreddits` – read `/subreddits/mine/subscriber`
- `read` – general read access
- `save` – read saved items

## 3. Get a Bearer access token (password / script grant)

The Reddit script app uses the OAuth2 **resource-owner password** grant against
`https://www.reddit.com/api/v1/access_token`. Run:

```bash
curl -sX POST 'https://www.reddit.com/api/v1/access_token' \
  --user "$REDDIT_CLIENT_ID:$REDDIT_CLIENT_SECRET" \
  -H 'User-Agent: second-mind/0.1 by /u/<your-username>' \
  --data-urlencode 'grant_type=password' \
  --data-urlencode "username=$REDDIT_USERNAME" \
  --data-urlencode "password=$REDDIT_PASSWORD" \
  --data-urlencode 'scope=history identity mysubreddits read save'
```

The response is JSON like:

```json
{ "access_token": "abc123...", "token_type": "bearer", "expires_in": 3600,
  "scope": "history identity mysubreddits read save" }
```

Copy the `access_token` value — that is `ACCESS_TOKEN`.

> **2FA:** If your account has two-factor auth, pass the password as
> `password:OTP` (your password, a colon, then the 6-digit code) in the
> `password` field. The token still lasts ~1 hour.
>
> **Expiry:** Reddit access tokens from the password grant expire after
> ~1 hour. Re-run the curl command and re-paste the new token when queries start
> returning 401. (Reddit does not return a refresh token for the password
> grant.)

## 4. Environment variables / inputs

| Input                  | Kind     | Value                                                    |
| ---------------------- | -------- | -------------------------------------------------------- |
| `REDDIT_CLIENT_ID`     | secret   | Script app client id (under the app name)                |
| `REDDIT_CLIENT_SECRET` | secret   | Script app secret                                        |
| `REDDIT_USERNAME`      | variable | Your username, **no** `u/` prefix (used in API paths)    |
| `REDDIT_PASSWORD`      | secret   | Account password (only used to mint the token via curl)  |
| `ACCESS_TOKEN`         | secret   | The Bearer token from step 3 (paste via "Paste token")   |

`REDDIT_USERNAME` is also templated into the table paths
(`/user/{{input.REDDIT_USERNAME}}/...`), so it must match the account that owns
the token.

## 5. Install the source into Coral

```bash
coral source add --file coral-specs/reddit/manifest.yaml
```

When prompted, provide the inputs above. For `ACCESS_TOKEN`, choose **"Paste
Reddit access token"** and paste the token from step 3.

Validate the spec before/after installing:

```bash
coral source lint coral-specs/reddit/manifest.yaml
coral source test reddit
```

## 6. Verify

```bash
coral sql "SELECT data__subreddit, data__title, data__created_utc \
  FROM reddit.saved LIMIT 1"

coral sql "SELECT data__display_name, data__subscribers \
  FROM reddit.subscriptions LIMIT 1"
```

You should get one row back. If you get a 401, your token expired — redo step 3.

## Synthesis use (Second Mind)

- Time-of-day usage patterns from `data__created_utc` on `comments`/`submitted`.
- Subreddit topic drift over time (`data__subreddit` distribution).
- Sentiment of comments written (`comments.data__body`) vs stated values.

## Notes / caveats

- **Read-only.** This source never writes to Reddit.
- **User-Agent:** Coral forces `User-Agent: coral` on outbound requests. Reddit
  asks for a unique descriptive agent; the generic one is usually accepted for
  low-volume personal use but can be throttled at scale. See the `# RESEARCH`
  note in `manifest.yaml`.
- **`upvoted` table not included.** Reddit's `/user/<name>/upvoted` listing is
  only visible when the account has made its votes public in privacy settings,
  so it is not exposed by default. Add it as another listing table (same shape
  as `saved`) if your account enables public votes.
- **Token method:** Coral's built-in `type: oauth` method implements the
  browser authorization-code flow, which the Reddit script/password grant does
  not use. This spec therefore exposes only the `source_config` "paste a token"
  method and documents the curl token exchange above. See the `# RESEARCH` note
  in `manifest.yaml`.
