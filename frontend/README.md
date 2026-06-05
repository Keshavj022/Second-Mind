# Second Mind — Frontend (Next.js)

The browser app for **Second Mind**, a personal digital-twin system. It onboards you, shows three
living "twins" (Best / Present / Shadow) whose state evolves daily, captures thoughts with a
writing-first surface, and makes **every cross-source Coral SQL query the backend ran visible and
inspectable**.

> This is a fresh **Next.js (App Router) + JavaScript** implementation living in `frontend/`. It talks
> to the existing Python/FastAPI backend at the repo root (`app/`). The legacy Vite + TypeScript
> frontend under the repo's `src/` is kept untouched as a reference and is unrelated to this app.

**Stack:** Next.js 15 (App Router) · React 19 · JavaScript (no TypeScript) · Tailwind CSS v4 ·
TanStack Query v5 · Zustand · Framer Motion + GSAP · React Three Fiber + drei + three.js · Recharts ·
lucide-react.

---

## 1. The two modes

One design-token set (`src/app/globals.css`), two surfaces that feel different on purpose:

- **Inner mode** (`/`, `/twin/:name`, `/thoughts`, `/checkin`, onboarding): dark cosmic background,
  glowing breathing orbs, the display face (**Space Grotesk**), generous space, slow 0.5–1.0s motion.
- **Operator mode** (`/sources`, `/synthesis`, `/inspector`, `/settings`): faint 32px grid, dense
  tables with `tabular-nums`, body face (**Inter**), monospace (**JetBrains Mono**) for SQL, crisp
  0.15–0.25s transitions.

Twin accents — taken from `Design elements/*.html` and the reference `images/*.png`: **best** = gold
`#f5c563`, **present** = cyan `#7fb9d4`, **shadow** = coral `#c4554d`. A global **transparency drawer**
(press `?`) bridges the two modes by revealing the SQL behind whatever's on screen.

## 2. Prerequisites

- **Node 18.18+ / 20+**.
- The **Second Mind backend running** at `http://127.0.0.1:8000` (see the repo-root `README.md`). The UI
  degrades to loading/offline states without it, but needs it for real data.

## 3. Quickstart

```bash
cd frontend
npm install
cp .env.example .env.local        # edit if the backend isn't on the default port
npm run dev                       # http://127.0.0.1:3000
```

Production:

```bash
npm run build && npm run start
```

## 4. Configuration

| Var | Default | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_API_BASE` | `http://127.0.0.1:8000` | Base URL of the Second Mind backend. Must be `NEXT_PUBLIC_` to reach the browser. |

## 5. Architecture & code map

```
frontend/
  PAGES.md                  page checklist + backend-endpoint mapping (build tracker)
  next.config.mjs           transpilePackages: three; tracing root pinned to this app
  jsconfig.json             "@/*" -> "src/*" path alias
  src/
    app/
      layout.js             root: fonts (next/font), <Providers>, globals.css
      providers.js          TanStack Query client (client component)
      globals.css           Tailwind v4 entry + design tokens (:root) + @theme mapping
      (app)/                route group sharing the AppShell chrome + onboarding gate
        layout.js           <AppShell>
        page.js             Home (orb field, twin-message cycle, thought composer)
        twin/[name]/        Twin detail + 7-day trajectory
        thoughts/           list + [id] detail
        checkin/            Best-Self conversation
        sources/ synthesis/ synthesis/[run_id]/ inspector/ settings/   (Operator)
      onboarding/
        layout.js           step-dot chrome
        welcome|personality|values|identity|connect|reveal/page.js
    api/
      client.js             fetch wrapper, ApiError, ping(), uploadAppleHealth()
      queryKeys.js          centralized TanStack Query keys
      hooks/                one file per backend domain (useTwins, useThoughts, ...)
    store/                  Zustand: uiStore, onboardingStore (persist), transparencyStore
    hooks/                  useReducedMotion, useWebGL, useTransparency
    lib/                    twins (metadata), format, motion (variants), schemaColor, cn
    components/
      ui/                   Button, Card, Pill/SchemaBadge
      shared/               AppShell, ModeAwareNav, HealthIndicator, OfflineBanner,
                            TransparencyDrawer, Loading/Empty/Error states
      inner/                Orb, OrbCanvas, OrbField, Orb2DFallback, TwinOrb, glowMaterial,
                            Atmosphere, ThoughtComposer, TwinMessage  (+ *Dynamic ssr:false wrappers)
      operator/             SqlBlock, DataTable, CatalogTree, RunListItem, SignalChip,
                            TrajectoryChart, SynthesisView
```

## 6. The orbs

`components/inner/Orb.js` + `OrbField.js` (React Three Fiber). Each orb is a 96×96 sphere with drei's
**`MeshDistortMaterial`** core, wrapped in **`Float`** for autonomous drift, plus three stacked fresnel
glow shells (custom GLSL in `glowMaterial.js`) and a tinted point light. A **Bloom** pass
(`@react-three/postprocessing`) makes the emissive cores and halos bleed light. A `useFrame` loop drives
slow sine breathing; **each twin's phase is desynced** (0 / 2.1s / 4.3s) so they never pulse in lockstep.

Real data → motion: **`weight`** (0–1) sets radius + emissive intensity + float strength; **`momentum`**
(−1..1) sets distortion speed. WebGL is detected (`useWebGL`); without it a 2D CSS-gradient fallback
(`Orb2DFallback`) renders. `prefers-reduced-motion` (or the Settings override) freezes the orbs. The
canvases are loaded via `next/dynamic` with `ssr: false` so three.js never runs on the server.

## 7. The transparency layer

`components/shared/TransparencyDrawer.js` is mounted once in `AppShell`, driven by a Zustand store. Open
it three ways: **press `?`** anywhere, click the panel icon in the chrome, or programmatically via
`useTransparency().show({ sql, sources, rowCount, ... })`. Home (featured twin), Twin detail, Check-in
(cited rows), and the Synthesis run detail push their query. The drawer shows schema-aware highlighted
SQL, the schemas joined, row count + latency, evidence rows, and citations. The dedicated **Inspector**
page has the recent-queries feed, the catalog tree, and the SQL playground (needs `ALLOW_DEBUG_SQL=true`
on the backend; degrades gracefully on 403).

## 8. Routes ↔ backend endpoints

See [`PAGES.md`](./PAGES.md) for the full table. Every endpoint in the backend's `openapi.json` is wired
except `GET /` (used internally as a liveness ping by `client.ping()`).

## 9. Demo path

1. Start the backend (port 8000) + `npm run dev`; open `http://127.0.0.1:3000`.
2. First run → redirected to `/onboarding/welcome`. Click **Begin**.
3. Personality: tap dots or press **1–5** for each of 30 items → "Reveal traits" shows your scores.
4. Values: move the sliders → Continue. Identity: write the three prompts → "Seed my mind map".
5. Connect sources (or skip) → mind-map reveal animates the three twins in → **Enter** → Home.
6. Home: three breathing orbs + the composer. Type a thought + Enter (a "witnessed" thought shows a
   quiet "registered" and no twin reply).
7. **Operator** (chrome toggle) → `/synthesis` → **Run now** → inspect the three per-twin SQL queries.
8. Back on Home the orbs/messages update. Press **`?`** → the drawer shows the SQL.

## 10. Accessibility

Visible focus rings on all interactive elements; the personality test is fully keyboard-driven (1–5);
orbs carry `aria-label`s; `prefers-reduced-motion` (plus a Settings override) halts orb breathing,
particles, and message cycling; the drawer closes on `Escape`; backend `detail` errors surface verbatim.

## 11. Troubleshooting

- **"Backend not reachable" banner** — the backend isn't on `NEXT_PUBLIC_API_BASE`. Start it; the banner
  auto-clears (health polls every 15s).
- **Orbs don't render** — no WebGL; the app falls back to 2D CSS orbs automatically.
- **SQL playground says "disabled"** — the backend was started without `ALLOW_DEBUG_SQL=true`.
- **Port 3000 in use** — `npx next dev -p <other>`.

## 12. Acknowledgements

Coral (Apache 2.0, the read-only SQL data layer) · the Second Mind backend · Next.js, React, Tailwind CSS,
TanStack Query, Zustand, Framer Motion, GSAP, React Three Fiber + drei + three.js, Recharts, lucide-react,
Space Grotesk / Inter / JetBrains Mono (SIL OFL).
