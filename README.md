# Second Mind

> **A personal digital-twin system that surfaces the gap between who you say you are and how you actually live.**

Three living trajectories — **Best Self**, **Present Self**, **Shadow Self** — updated daily by a pipeline that JOINs your stated intentions against your real behavior across 14 data sources in a single SQL query. Every insight is traceable to the exact row that produced it.

---

## What makes this interesting

The core thesis of Second Mind is a technical claim:

> *The gap between who you say you are and how you actually live is the most valuable signal about your life — and that gap is literally a SQL JOIN.*

The engine is [Coral](https://withcoral.com) — a read-only SQL layer that exposes APIs (GitHub, Spotify, Gmail, Strava…) and files (Apple Health, YouTube Takeout) as queryable schemas. Second Mind's own SQLite database is exposed to Coral as a file-backed source (`second_mind.*`). This means every daily synthesis is a **single cross-schema SQL statement** that joins what you wrote in your thoughts with what you did in the world — no application-level stitching, no brittle pipeline of API calls.

```sql
-- The product thesis as one statement
SELECT
  t.content              AS "what you said",
  s.duration_minutes     AS "what you did",
  'sleep_below_intention' AS signal_kind
FROM second_mind.thoughts t
JOIN apple_health.sleep s ON DATE(t.created_at) = DATE(s.start_date)
JOIN second_mind.intentions i ON i.domain = 'sleep'
WHERE s.duration_minutes / 60.0 < 6.5
```

---

## Architecture

```
                    ┌───────────────────────────────┐
                    │   Next.js 15 frontend          │
                    │   React Three Fiber · Zustand  │
                    │   Inner (orbs) + Operator mode │
                    └──────────────┬────────────────┘
                                   │  REST/JSON  localhost
                                   ▼
        ┌──────────────────────────────────────────────────────┐
        │                  FastAPI backend                      │
        │                                                       │
        │  api/        onboarding · thoughts · twins ·          │
        │              synthesis · checkin · sources · insights  │
        │                                                       │
        │  core/       personality (BFI-2-S) · values           │
        │              (Schwartz) · mind_map · synthesis        │
        │                                                       │
        │  coral/      CoralClient — long-lived MCP stdio       │
        │              session · catalog cache · query builder  │
        │              · queries/best|present|shadow.sql        │
        │                                                       │
        │  llm/        LLMProvider ABC · Gemini · Anthropic     │
        │              · prompts (per-twin voice)               │
        │                                                       │
        │  sources/    registry (14 sources) · installer ·      │
        │              apple_health_import · second_mind_export  │
        │                                                       │
        │  db/         SQLite (aiosqlite) · schema · repository  │
        └──────────────┬──────────────────────┬────────────────┘
                       │  MCP stdio            │  HTTPS
                       ▼                       ▼
            ┌──────────────────┐      ┌──────────────────┐
            │  coral mcp-stdio  │      │  Gemini / Claude  │
            └────────┬─────────┘      └──────────────────┘
                     │
        ┌────────────┴──────────────────────────────────────────┐
        │                  Coral sources (read-only)             │
        │                                                        │
        │  Bundled  :  GitHub · Notion · Slack                   │
        │  Community:  Todoist · Cal.com · Hacker News           │
        │  Custom   :  Gmail · Google Calendar · YouTube         │
        │              Spotify · Apple Health · Strava · Reddit  │
        │  Internal :  second_mind  (our SQLite → Parquet)       │
        └────────────────────────────────────────────────────────┘
```

---

## Tech stack

### Backend

| Concern | Choice | Notes |
| --- | --- | --- |
| Language | Python 3.11+ | mypy strict · ruff lint+format |
| Framework | FastAPI 0.115 | async · Pydantic v2 · auto OpenAPI |
| Data layer | Coral (MCP stdio) | long-lived session, full tool surface |
| Database | SQLite (aiosqlite) | local-first, WAL mode, 8 tables |
| File format | Apache Parquet (pyarrow) | file-backed Coral sources |
| LLM primary | Gemini 2.5 Flash (`google-genai`) | structured output · embeddings |
| LLM alt | Claude (`anthropic`) | one-line swap via `LLM_PROVIDER=anthropic` |
| Logging | loguru | secrets redacted via `Settings.safe_dump()` |
| Tests | pytest · pytest-asyncio | 18 tests: unit + live integration |

### Frontend

| Concern | Choice | Notes |
| --- | --- | --- |
| Framework | Next.js 15 (App Router) | React 19 · SSR + streaming |
| 3D | React Three Fiber · drei | WebGL orbs, bloom, custom GLSL shaders |
| Animation | Framer Motion 12 · GSAP 3 | motion-reduced fallback built in |
| State | Zustand 5 · TanStack Query 5 | auth store · optimistic updates |
| Styling | Tailwind CSS v4 | design tokens · dark theme |
| Charts | Recharts 2 | 7-day twin trajectory |
| Testing | Playwright | onboarding E2E · full-app sweep |

---

## Features

### Onboarding pipeline

- **BFI-2-S personality test** — 30 official items, 5-point Likert, reverse-scored, normalized to 0–100 per Big Five trait
- **Schwartz values inventory** — 10 values ranked on a 1–7 scale; produces a values vector checked against behavior daily
- **Identity questions** — three free-text prompts (Best / Present / Shadow self) embedded via Gemini and stored as the seed for each twin's system prompt
- **Mind map** — all of the above combined into a single `MindMap` object; persisted, retrievable, never overwritten by synthesis (only by re-onboarding)

### Three digital twins

Each twin has a `weight` (0–1), `momentum` (delta vs yesterday), a daily `message` in its own voice, and a `citations` list pointing to the exact evidence rows:

| Twin | Voice | What drives it |
| --- | --- | --- |
| **Best Self** | Warm, evidence-grounded, one small next step | Aligned signals: commits on intention days, workouts completed, deep-work blocks kept |
| **Present Self** | Neutral, mirror-like, descriptive | All signals averaged; no interpretation |
| **Shadow Self** | Clinical, flat, names what's avoided | Drift signals: sleep below intention, passive consumption > stated goals, commitments missed |

### Daily synthesis pipeline

```
trigger (4 AM or POST /synthesis/run)
  → export second_mind SQLite → Parquet (thoughts, intentions, twin_states)
  → for each twin (best · present · shadow):
      → dynamically assemble SQL (gate @if source:X blocks by installed schemas)
      → execute cross-source JOIN via CoralClient.sql()
      → count evidence rows by signal_kind (deterministic, not LLM)
      → apply SIGNAL_WEIGHTS → weight + momentum
      → generate todays_message via Gemini (cites row IDs)
  → persist TwinState + SynthesisRun (exact SQL · row counts · latency)
```

The LLM **never invents** weights — it only writes prose for what the deterministic scoring already computed.

### 14 data source integrations

| Source | Group | Auth | Tables |
| --- | --- | --- | --- |
| GitHub | bundled | token | pulls · commits · issues · repos |
| Notion | bundled | token | pages · databases · blocks |
| Slack | bundled | bot token | channels · messages |
| Todoist | community | token | tasks · projects |
| Cal.com | community | API key | bookings · event_types |
| Hacker News | community | none | search (public Algolia) |
| Gmail | custom (authored) | Google OAuth | messages · threads · labels |
| Google Calendar | custom (authored) | Google OAuth | calendars · events |
| YouTube | custom (authored) | OAuth + Takeout | subscriptions · liked_videos · activity · watch history |
| Spotify | custom (authored) | OAuth PKCE | recently_played · top_tracks · top_artists · audio_features |
| Apple Health | custom (authored) | none (export.zip) | sleep · steps · heart_rate · workouts · mindful_minutes |
| Strava | custom (authored) | OAuth / token | activities · athlete |
| Reddit | custom (authored) | OAuth script | submitted · comments · saved · subscriptions |
| **second_mind** | internal (authored) | none (Parquet) | thoughts · intentions · values · identity · twin_states |

Custom sources are hand-authored Coral source spec YAMLs in `coral-specs/`, each with a `README.md` covering the provider OAuth console steps, scopes, redirect URI registration, and verify query.

### Transparency layer

Every synthesis run stores the **exact SQL that ran** — query per twin, sources used, row counts, latency — in a `synthesis_runs` table. The frontend's "Operator mode" and the `/insights/last-queries` endpoint expose this in full. Users can see precisely which rows from which sources produced today's twin messages.

### Silent-witness classifier

A lightweight Gemini call at thought-capture time classifies each thought along axes: `{grief, witness_needed, advice_seeking, planning, processing}`. Thoughts classified as `witness_needed` are stored and feed synthesis, but **no twin response is generated** — the API returns an acknowledgment only.

### Dual UI modes

- **Inner mode** — contemplative, dark, 3D React Three Fiber orbs (one per twin, custom fresnel/distort shaders, bloom postprocessing), orb field background, thought composer
- **Operator mode** — technical, dense, data tables, SQL inspector, syntax-highlighted query display, catalog browser, trajectory charts

---

## Code map

```
app/
  main.py               FastAPI app · lifespan (DB + Coral + LLM + synthesis loop) · /healthz · CORS
  config.py             pydantic-settings · all env-backed config · Settings.safe_dump() redaction
  deps.py               FastAPI dependencies (get_db · get_coral · get_llm · _optional variants)

  api/                  routers: onboarding · thoughts · twins · synthesis · checkin · sources · insights
  core/                 personality (BFI-2-S scoring) · values (Schwartz) · mind_map · twins · synthesis
                        synthesis_loop (daily asyncio loop)
  coral/                mcp_client (long-lived MCP session) · catalog (schema cache) · query_builder
                        queries/best_self_evidence.sql  present_self_evidence.sql  shadow_self_evidence.sql
  llm/                  base (LLMProvider ABC · structured-output helper) · gemini · anthropic_provider · prompts
  db/                   schema.sql · connection (aiosqlite) · repository (typed async data access)
  models/               Pydantic wire models for all request/response shapes
  sources/              registry (14 sources + metadata) · installer (coral CLI wrapper)
                        apple_health_import (export.zip → Parquet streamer)
                        second_mind_export (SQLite → Parquet, runs on every thought + synthesis)

coral-specs/            hand-authored Coral source spec YAMLs
  gmail/                manifest.yaml + README (OAuth setup walkthrough)
  google_calendar/      manifest.yaml + README
  youtube/              manifest.yaml + takeout.yaml + README
  spotify/              manifest.yaml + README (PKCE flow)
  apple_health/         manifest.yaml + README (file-backed, per record type)
  strava/               manifest.yaml + README
  reddit/               manifest.yaml + README (script app OAuth)
  second_mind/          manifest.yaml (our SQLite exposed as a Coral source)

scripts/                setup_coral.sh · install_custom_sources.sh · import_apple_health.py
tests/                  personality · mind_map · query_builder · synthesis (mocked Coral) · coral_client (live)
frontend/               Next.js 15 app (see frontend/README.md)
```

---

## API surface (27 endpoints)

```
GET  /healthz                            status · database · coral_session · llm

GET  /onboarding/personality/items       BFI-2-S item list
POST /onboarding/personality             score submission → trait_scores + shadow_traits
GET  /onboarding/values/items
POST /onboarding/values
POST /onboarding/identity                best/present/shadow prompts → mind_map_id
POST /onboarding/complete                → full MindMap
GET  /onboarding/mind-map

POST /thoughts                           capture + classify + extract intentions → twin_responses?
GET  /thoughts                           paginated
GET  /thoughts/{id}

GET  /twins                              all three twin states
GET  /twins/{name}                       single twin (best|present|shadow)
GET  /twins/{name}/trajectory?days=7    7-day weight snapshots

POST /checkin/start                      → session_id + opening message (Best Self voice)
POST /checkin/{session_id}/message       conversational turn, grounded in Coral-retrieved rows

GET  /sources                            connection status for all 14 sources
POST /sources/{name}/connect             installs via coral CLI, caches schema
DELETE /sources/{name}
POST /sources/apple_health/import        multipart export.zip → Parquet → source refresh

POST /synthesis/run                      trigger immediately (days_back param)
GET  /synthesis/runs
GET  /synthesis/runs/{id}                full detail: SQL · sources · row counts · latency

GET  /insights/last-queries              exact SQL per twin from last synthesis run
GET  /insights/catalog                   installed schemas + table list from Coral
POST /insights/sql                       arbitrary read-only SQL (gated: ALLOW_DEBUG_SQL=true)
```

---

## Quickstart

**Prerequisites:** Python 3.11+, [Coral CLI](https://withcoral.com/docs/getting-started/installation), Git, a Gemini API key.

```bash
# 1. Install Python deps
uv venv .venv && uv pip install --python .venv/bin/python -r requirements.txt
# or: python3 -m venv .venv && .venv/bin/pip install -r requirements.txt

# 2. Configure
cp .env.example .env
# Set GEMINI_API_KEY in .env (everything else has sane defaults)

# 3. Install Coral + all sources
bash scripts/setup_coral.sh

# 4. Start the server
.venv/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port 8000

# 5. Verify
curl -s http://127.0.0.1:8000/healthz | python3 -m json.tool
# → {"status":"ok","database":true,"coral_session":true,"llm":{"configured":true,...}}
```

**Frontend:**
```bash
cd frontend
npm install
npm run dev   # → http://localhost:3000
```

---

## Configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | — | Twin messages · classifier · intentions · embeddings · check-in |
| `GEMINI_MODEL` | `gemini-2.5-flash` | Generation model |
| `GEMINI_EMBED_MODEL` | `gemini-embedding-001` | Thought + identity embeddings |
| `LLM_PROVIDER` | `gemini` | `gemini` or `anthropic` (one-line swap) |
| `ANTHROPIC_API_KEY` / `ANTHROPIC_MODEL` | — / `claude-sonnet-4-6` | Used only if `LLM_PROVIDER=anthropic` |
| `CORAL_BIN` | `coral` | Path to the Coral binary |
| `DATABASE_PATH` | `data/second_mind.db` | SQLite (source of truth) |
| `SYNTHESIS_HOUR` | `4` | Local hour the daily loop fires |
| `SYNTHESIS_AUTORUN` | `true` | Enable background daily synthesis |
| `ALLOW_DEBUG_SQL` | `false` | Gate for `POST /insights/sql` |
| `USER_TIMEZONE` | machine local | IANA tz for synthesis window |

See `.env.example` for the full list including per-source credential variables.

---

## Running the tests

```bash
.venv/bin/python -m pytest -q
# 18 tests: personality scoring · mind-map assembly · query builder · synthesis (mocked Coral) · live Coral integration
```

---

## Privacy

Local-first, single-user. Enforced in code:

- Raw thoughts live only in local SQLite — never sent wholesale to any LLM
- LLM calls send minimum context; evidence is capped at 40 rows and XML-delimited as untrusted data (prompt-injection barrier)
- Embeddings stored locally
- Coral is read-only — no external writes through any source
- API keys come from `.env` (gitignored); `Settings.safe_dump()` redacts them before any logging
- `POST /insights/sql` is off by default

---

## Acknowledgements

- [Coral](https://withcoral.com) (Apache 2.0) — the SQL-over-everything data layer this product is built on
- **BFI-2-S** — Soto, C. J., & John, O. P. (2017), *Short and extra-short forms of the Big Five Inventory–2*. Items used for non-commercial purposes.
- **Schwartz Theory of Basic Human Values** — Shalom H. Schwartz
- [Google Gemini](https://ai.google.dev) (`google-genai`), [Model Context Protocol](https://github.com/modelcontextprotocol/python-sdk) Python SDK
- All upstream data providers: GitHub, Notion, Slack, Todoist, Cal.com, Hacker News, Gmail, Google Calendar, YouTube, Spotify, Apple Health, Strava, Reddit
