# Second Mind — Frontend Pages (Next.js + JavaScript)

> New frontend built in **Next.js (App Router) + JavaScript (no TS)**, Tailwind v4, Framer Motion,
> React Three Fiber / Three.js / Drei for the orbs. Lives in `frontend/`. Talks to the existing
> FastAPI backend at `http://127.0.0.1:8000`. The legacy Vite+TS app under repo `src/` is kept as a
> reference and is NOT touched.
>
> Design source of truth: `Design elements/*.html` + `images/*.png`. Fonts: Space Grotesk (display),
> Inter (body), JetBrains Mono (mono). Twin accents: best `#f5c563` (gold), present `#7fb9d4` (cyan),
> shadow `#c4554d` (coral).

## Two visual modes
- **Inner mode** (contemplative): home, twin, thoughts, checkin, onboarding — dark void, orbs, serif-ish display, slow motion.
- **Operator mode** (technical): sources, synthesis, inspector, settings — dense tables, grid bg, crisp motion.

## Page checklist

| # | Route | Page | Mode | Backend endpoints | Status |
|---|-------|------|------|-------------------|--------|
| 0a | `/login` | Sign in (cosmic split-screen, local-first) | Auth | — (client-only auth) | ☑ |
| 0b | `/signup` | Create account (strength meter → seeds onboarding) | Auth | — (client-only auth) | ☑ |
| 1 | `/onboarding/welcome` | Welcome | Inner | — | ☑ |
| 2 | `/onboarding/personality` | Personality (BFI-2-S, 30 items, keys 1–5) | Inner | GET/POST `/onboarding/personality(/items)` | ☑ |
| 3 | `/onboarding/values` | Values inventory (sliders) | Inner | GET/POST `/onboarding/values(/items)` | ☑ |
| 4 | `/onboarding/identity` | Identity (3 prompts) | Inner | POST `/onboarding/identity` | ☑ |
| 5 | `/onboarding/connect` | Connect sources | Inner | GET `/sources`, POST `/sources/{n}/connect`, apple_health import | ☑ |
| 6 | `/onboarding/reveal` | Mind-map reveal | Inner | POST `/onboarding/complete` | ☑ |
| 7 | `/` | Home (orb field + composer) | Inner | GET `/twins`, GET/POST `/thoughts`, `/insights/last-queries`, `/synthesis/run` | ☑ |
| 8 | `/twin/[name]` | Twin detail + trajectory | Inner | GET `/twins/{name}`, `/twins/{name}/trajectory` | ☑ |
| 9 | `/thoughts` | Thoughts list | Inner | GET/POST `/thoughts` | ☑ |
| 10 | `/thoughts/[id]` | Thought detail | Inner | GET `/thoughts/{id}` | ☑ |
| 11 | `/checkin` | Check-in conversation | Inner | POST `/checkin/start`, `/checkin/{id}/message` | ☑ |
| 12 | `/sources` | Sources list | Operator | GET `/sources`, connect/disconnect, apple_health import | ☑ |
| 13 | `/synthesis` | Synthesis history | Operator | GET `/synthesis/runs`, POST `/synthesis/run` | ☑ |
| 14 | `/synthesis/[run_id]` | Synthesis run detail | Operator | GET `/synthesis/runs/{id}` | ☑ |
| 15 | `/inspector` | Inspector (queries/catalog/SQL) | Operator | GET `/insights/last-queries`, `/insights/catalog`, POST `/insights/sql` | ☑ |
| 16 | `/settings` | Settings (account + profile/mind-map + prefs) | Operator | GET `/onboarding/mind-map`, `/healthz` | ☑ |
| 17 | `*` (unmatched) | Themed 404 (`app/not-found.js`) | — | — | ☑ |

## Auth (local-first, client-side — backend is single-user with no auth)
- ☑ `store/authStore.js` — persisted multi-account store (name/email + PBKDF2-SHA256 hash + salt), hydration-gated
- ☑ `lib/auth.js` — crypto (PBKDF2 hashing, salt), email/password validation, strength, avatar initials
- ☑ `hooks/useAuthGuard.js` — `useAuthGuard` (protect app + onboarding → `/login`) / `useRedirectIfAuthed` (bounce authed off auth pages)
- ☑ `(auth)/{layout,login,signup}` + `components/auth/{AuthScene,Field}` — split-screen constellation, strength meter, reveal toggles, error-shake, a11y-associated errors
- ☑ `components/shared/AccountMenu.js` — nav avatar dropdown (identity + settings + sign out); Settings has full account card + Sign out
- ☑ Signup seeds onboarding (name prefill); flow: `/login` → `/signup` → onboarding → app

## Cross-cutting
- ☑ Root layout + fonts (next/font: Space Grotesk / Inter / JetBrains Mono) + design tokens (globals.css)
- ☑ Providers (TanStack Query) — client component
- ☑ API client (plain fetch wrapper, `ApiError`, multipart upload) + query hooks (one file per domain)
- ☑ Zustand stores: auth (accounts/session), ui (mode/theme/reduced-motion), onboarding draft (persist), transparency
- ☑ `ThemeSync` (applies persisted theme; dark-only by design) + `MotionSync` (MotionConfig + `data-reduce-motion` so the in-app Reduce-motion toggle halts Framer AND CSS-keyframe animation)
- ☑ Orb (R3F + drei MeshDistortMaterial + custom fresnel glow shader + Bloom) + OrbField + 2D fallback
- ☑ AppShell / ModeAwareNav / HealthIndicator / OfflineBanner / AccountMenu
- ☑ TransparencyDrawer (global, `?` shortcut, Esc to close, focuses close on open)
- ☑ Auth gate (signed-out → `/login`) then onboarding gate (no mind map → `/onboarding/welcome`)
- ☑ Loading / Empty / Error states
- ☑ `npm run build` passes (17 routes, no type/lint errors); dev server renders pages with no runtime errors
- ☑ **Onboarding verified end-to-end in a headless browser** against the live backend (`onboarding.e2e.mjs`):
  Welcome → Personality (30 items, keyboard, backend scoring) → Values → Identity → Connect → Reveal
  (POST /complete) → Home (gate satisfied). 8/8 steps pass, no console errors.
- ☑ All onboarding endpoints also driven directly via curl; response shapes match the frontend exactly.
- ☑ **All 9 product pages verified connected to the live backend** (`sweep.e2e.mjs`): each page loads,
  fires its expected API calls, and renders with no runtime errors. ALL PAGES OK ✓
- ☑ Connect/disconnect now surface the backend's status `detail` (e.g. "coral binary not found",
  missing token) instead of silently no-op-ing. Home "Synthesize now" surfaces run errors.
- ☑ Twin pages handle "no state yet" (404) as a gentle empty state, not an error.
- ☑ README

Legend: ☐ todo · ◐ in progress · ☑ done

## Backend connectivity status (verified $(date))

The FastAPI backend is pre-existing and fully implemented; the frontend is wired to all of it.
What works depends only on backend *configuration*, not missing frontend logic:

| Capability | Endpoint(s) | Works without Coral/Gemini? |
| --- | --- | --- |
| Onboarding (personality/values/identity/complete/mind-map) | `/onboarding/*` | ✅ yes (SQLite only) |
| Thought capture + list + detail | `/thoughts*` | ✅ yes |
| Twins state + trajectory | `/twins*` | ✅ wired; empty until a synthesis runs |
| Check-in start | `/checkin/start` | ✅ yes (opening line); replies need Gemini |
| Sources list | `/sources` | ✅ yes |
| Connect / disconnect a source | `/sources/{n}/connect`, DELETE | ⚠ needs Coral installed + tokens (UI shows the reason) |
| Synthesis run | `/synthesis/run` | ⚠ needs Coral (UI shows the 503 reason) |
| Synthesis history / detail | `/synthesis/runs*` | ✅ yes (empty until a run) |
| Inspector catalog | `/insights/catalog` | ⚠ needs Coral (UI shows ErrorState) |
| Inspector recent queries | `/insights/last-queries` | ✅ yes (empty until a run) |
| SQL playground | `/insights/sql` | ⚠ needs `ALLOW_DEBUG_SQL=true` (UI shows "disabled") |

To unlock the ⚠ features: install Coral (`coral` on PATH) and set `GEMINI_API_KEY` in the backend `.env`.

## Notes
- Every endpoint in `openapi.json` (27) is wired except `GET /` (liveness ping, used internally by `client.ping()`).
- Backend must run at `NEXT_PUBLIC_API_BASE` (default `http://127.0.0.1:8000`) for data; pages degrade to
  loading/offline states when it's down (no crashes, no redirect loop).
- 3D orbs are loaded via `next/dynamic` with `ssr: false`; WebGL-less environments fall back to 2D CSS orbs.
