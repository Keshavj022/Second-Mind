# YouTube source (dual)

YouTube is a **dual-backend** integration. A Coral source spec has exactly one
`backend`, so this directory ships two manifests:

| File | Coral source name | Backend | What it provides |
| ---- | ----------------- | ------- | ---------------- |
| `manifest.yaml` | `youtube` | `http` | Live YouTube Data API v3: subscriptions, liked videos, recent activity, playlists, channel stats. |
| `takeout.yaml` | `youtube_history` | `file` | Google Takeout history JSON: watch history + search history (the public API no longer exposes these). |

Both are read-only.

---

## 1. Live API source — `youtube` (`manifest.yaml`)

Backed by the [YouTube Data API v3](https://developers.google.com/youtube/v3/docs)
at base URL `https://www.googleapis.com/youtube/v3`.

### Tables

| Table | Endpoint | Notable columns |
| ----- | -------- | --------------- |
| `youtube.subscriptions` | `GET /subscriptions?part=snippet&mine=true` | `id`, `snippet__title`, `snippet__resource_id__channel_id`, `snippet__published_at` |
| `youtube.liked_videos` | `GET /videos?part=snippet,contentDetails&myRating=like` | `id`, `snippet__title`, `snippet__channel_title`, `snippet__published_at`, `content_details__duration` |
| `youtube.activity` | `GET /activities?part=snippet,contentDetails&mine=true` | `id`, `snippet__type`, `snippet__title`, `snippet__published_at` |
| `youtube.playlists` | `GET /playlists?part=snippet,contentDetails&mine=true` | `id`, `snippet__title`, `content_details__item_count` |
| `youtube.channels` | `GET /channels?part=snippet,statistics&mine=true` | `id`, `snippet__title`, `statistics__subscriber_count`, `statistics__video_count`, `statistics__view_count` |

All list endpoints paginate with `pageToken` -> `nextPageToken` and accept
`maxResults` up to **50**.

> Note on `statistics__*` and `content_details__item_count`: the YouTube API
> returns these counts as JSON **strings** (e.g. `"1234"`). They are declared as
> `Int64` on the assumption that Coral coerces numeric strings. See the
> `# RESEARCH:` note in `manifest.yaml` — if a count surfaces as `NULL`, change
> the column type to `Utf8`.

### Getting OAuth credentials (Google Cloud Console)

The live source uses Google OAuth 2.0 (authorization-code flow with PKCE).

1. Go to the [Google Cloud Console](https://console.cloud.google.com/) and create
   (or select) a project.
2. **APIs & Services > Library**: enable the **YouTube Data API v3**.
3. **APIs & Services > OAuth consent screen**: configure the consent screen
   (External is fine for a personal app), and add your own Google account under
   **Test users**.
4. **APIs & Services > Credentials > Create Credentials > OAuth client ID**:
   choose application type **Desktop app**. This yields a **client ID** and
   **client secret**.
   - For Desktop-app clients, Google accepts loopback redirect URIs
     (`http://127.0.0.1/...`) automatically; you do not need to register an exact
     port. Coral binds a **random** free loopback port at install time
     (`redirect_uri_port_mode: random`) and uses
     `http://127.0.0.1/oauth/callback`.
5. The scope requested is **`https://www.googleapis.com/auth/youtube.readonly`**
   (read-only).

### Environment variables / inputs

| Input | Kind | Required | Purpose |
| ----- | ---- | -------- | ------- |
| `YOUTUBE_ACCESS_TOKEN` | secret | yes | OAuth access token (or filled in by the guided OAuth flow). |
| `YOUTUBE_OAUTH_CLIENT_ID` | secret | no | Desktop-app client ID (guided OAuth only). |
| `YOUTUBE_OAUTH_CLIENT_SECRET` | secret | no | Desktop-app client secret (guided OAuth only). |
| `YOUTUBE_API_BASE` | variable | no | Defaults to `https://www.googleapis.com/youtube/v3`. |

### Install

```bash
# Guided OAuth (recommended): prompts you to "Connect YouTube" and opens a browser.
# Provide YOUTUBE_OAUTH_CLIENT_ID and YOUTUBE_OAUTH_CLIENT_SECRET when asked.
coral source add --file coral-specs/youtube/manifest.yaml --interactive

# Or with a pasted token:
export YOUTUBE_ACCESS_TOKEN="ya29.your-access-token"
coral source add --file coral-specs/youtube/manifest.yaml
```

### Verify

```bash
coral source test youtube
coral sql "SELECT id, snippet__title FROM youtube.subscriptions LIMIT 5"
coral sql "SELECT id, snippet__title, statistics__subscriber_count FROM youtube.channels LIMIT 1"
```

---

## 2. History source — `youtube_history` (`takeout.yaml`)

The public YouTube Data API no longer exposes **watch history** or **search
history**. This file-backed source reads them from a **Google Takeout** export.

### Tables

| Table | Reads from | Columns |
| ----- | ---------- | ------- |
| `youtube_history.watch_history` | `<data>/youtube/watch/*.json` | `header`, `title`, `titleUrl`, `time` (Timestamp), `subtitles` (Json), `products` (Json) |
| `youtube_history.search_history` | `<data>/youtube/search/*.json` | `header`, `title`, `titleUrl`, `time` (Timestamp), `products` (Json) |

These are JSON **arrays** (Takeout's `format: json`). The `subtitles` array holds
the channel name and URL for each watched video — query it with the JSON
functions, e.g. `json_get_str(subtitles, 0)`.

### Exporting from Google Takeout

1. Go to <https://takeout.google.com/>.
2. **Deselect all**, then select **YouTube and YouTube Music**.
3. Click **All YouTube data included** and keep only **history**.
4. Click **Multiple formats** and set **history** to **JSON** (default is HTML —
   you must change it to JSON).
5. Create the export and download the archive.
6. Inside the archive, find `Takeout/YouTube and YouTube Music/history/`:
   - `watch-history.json`
   - `search-history.json`

### Placing the files

The manifest uses the placeholder path token `__SM_DATA__`. The Second Mind
install script (`scripts/install_custom_sources.sh`) **replaces `__SM_DATA__`
with the absolute path of the backend's data directory** before running
`coral source add --file`. After substitution the layout is:

```
<data>/youtube/watch/watch-history.json
<data>/youtube/search/search-history.json
```

Copy each Takeout file into its own subdirectory (a separate subdir per table so
each file maps to exactly one table):

```bash
mkdir -p "$SM_DATA/youtube/watch" "$SM_DATA/youtube/search"
cp "watch-history.json"  "$SM_DATA/youtube/watch/"
cp "search-history.json" "$SM_DATA/youtube/search/"
```

### Install

The install script substitutes `__SM_DATA__` and then runs:

```bash
coral source add --file coral-specs/youtube/takeout.yaml
```

### Verify

```bash
coral source test youtube_history
coral sql "SELECT title, titleUrl, time FROM youtube_history.watch_history ORDER BY time DESC LIMIT 5"
coral sql "SELECT title, time FROM youtube_history.search_history ORDER BY time DESC LIMIT 5"
```

---

## Notes

- `__SM_DATA__` is a placeholder, not a literal path. The install script swaps it
  for the absolute data directory; Coral file sources require an absolute
  `file://` location.
- The live `youtube` source and the file-backed `youtube_history` source can be
  used together (different schema names) and JOINed in a single Coral query.
