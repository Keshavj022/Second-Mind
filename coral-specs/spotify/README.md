# Spotify source (custom, HTTP + OAuth)

**Provides:** your listening history and taste — `recently_played`, `top_tracks`, `top_artists`,
`saved_tracks`, `playlists`.
**Required:** optional.
**Auth:** OAuth 2.0, Authorization Code with **PKCE** (public client — no client secret needed).

## 1. Create a Spotify app

1. Go to the **Spotify Developer Dashboard** → <https://developer.spotify.com/dashboard> → **Create app**.
2. Name it anything (e.g. "Second Mind").
3. **Redirect URI** — add exactly:
   ```
   http://127.0.0.1:8888/oauth/callback
   ```
   > ⚠️ Spotify requires loopback redirect URIs to (a) use the IP `127.0.0.1` — **not** `localhost` —
   > and (b) include an **explicit port**. A URI like `http://127.0.0.1/oauth/callback` (no port) is
   > rejected with *"This redirect URI is not secure."* Add the `:8888` port and it will be accepted.
   > Any free port works, but it must **exactly match** the `redirect_uri` in `manifest.yaml`
   > (which is pinned to `8888` in `fixed` port mode — see below).
4. Under **APIs used**, select **Web API**. Save.
5. Copy the **Client ID** from the app's Settings.

## 2. Connect via Coral

```bash
# provide the client id (env var matches the manifest input)
export SPOTIFY_CLIENT_ID="<your client id>"

coral source add --file coral-specs/spotify/manifest.yaml --interactive
# Choose "Connect with Spotify" → a browser opens → authorize → Coral captures the token
# on the http://127.0.0.1:8888/oauth/callback loopback and stores it as SPOTIFY_ACCESS_TOKEN.
```

If you already have an access token, choose **"Paste access token"** instead and paste it.

## 3. Verify

```bash
coral source test spotify
coral sql "SELECT track__name, played_at FROM spotify.recently_played LIMIT 5"
coral sql "SELECT name, tracks__total FROM spotify.playlists LIMIT 5"
```

## Redirect URI — why fixed port (important)

Coral can bind a **random** loopback port at install time (`redirect_uri_port_mode: random`), which is
convenient for most providers. **Spotify can't use it**, because Spotify enforces an *exact* match
between the redirect URI in the authorization request and the one registered in the dashboard — a
random port will never match a registered URI. So this spec uses:

```yaml
redirect_uri: "http://127.0.0.1:8888/oauth/callback"
redirect_uri_port_mode: fixed
```

Register that **exact** URI (same port) in the Spotify dashboard. If port `8888` is busy on your
machine, change it in **both** places to the same free port.

## Scopes

`user-read-recently-played`, `user-top-read`, `user-library-read`, `playlist-read-private`,
`user-read-playback-state` (space-delimited). These cover all five tables above.

## Tables

| Table | Endpoint | Notes |
| --- | --- | --- |
| `recently_played` | `GET /me/player/recently-played` | cursor pagination via `cursors.before` (epoch ms) |
| `top_tracks` | `GET /me/top/tracks` | filter `time_range` = short/medium/long_term; offset pagination |
| `top_artists` | `GET /me/top/artists` | filter `time_range`; offset pagination |
| `saved_tracks` | `GET /me/tracks` | offset pagination; track nested under `.track` |
| `playlists` | `GET /me/playlists` | offset pagination |

Nested fields use Coral's `__` flattening (e.g. `track__album__name`); array fields like
`track__artists` / `genres` are `Json` — query them with `json_get_str(...)`.

## Synthesis use

Late-night listening vs stated sleep goals; mood/energy drift over time; whether what you *listen to*
matches what you *said* you wanted to consume more of.
