# CloudWise — Intelligence Above the Cloud

CloudWise is a premium 3D cloud-intelligence web app for the **ABES Cloud Hackathon 2026 (Problem 2)**. It turns a workload description into a rule-based recommendation, a five-option monthly cost comparison in INR, a 24-hour elasticity simulation, a saved scenario library and a side-by-side comparison view.

> Everything is built on a **fictional ABES Cloud rate card**. This is an educational simulator: no real servers are created and no real money is billed.

---

## 1. What CloudWise does

| Page | Route | Job |
|---|---|---|
| Landing | `/` | 3D cloud hero, live bill preview, feature bento, workflow and pricing logic |
| Dashboard | `/dashboard` | Live KPIs, 24-hour traffic chart, bill donut, five-option bar chart, clickable 3D architecture topology |
| Workload Estimator | `/estimator` | Sliders for users, peak RPS, storage, transfer, traffic pattern and two control questions, with live 3D preview |
| Cloud Recommendations | `/recommendations` | Rule-based service + deployment answer, animated decision flow, IaaS/PaaS/SaaS cards, deployment models, Community cloud explanation |
| Cost Comparison | `/cost-comparison` | All five cost options (on-demand IaaS, reserved IaaS, PaaS, SaaS, on-premise), cost breakdown, 60-month break-even |
| Elasticity Simulator | `/elasticity` | Hour-by-hour 24-hour simulation with the one-hour scale-up delay, 3D rack floor, KPIs, chart and audit table |
| Saved Scenarios | `/scenarios` | Save/reopen/delete scenarios, load 3 demo scenarios, select up to three for comparison |
| Scenario Comparison | `/compare` | Side-by-side scorecard and grouped bar chart for up to three scenarios |
| How We Decide | `/how-we-decide` | Every rule, rate card item, formula and limit in plain language |
| About CloudWise | `/about` | What it is / is not, architecture layers in English + Hinglish, principles and limits |

Extras: custom 404 page, `/home` redirect, `/health` endpoint, `/api/rate-card`, `/api/estimate`, `/api/scenarios` CRUD, local JSON fallback when MongoDB is not configured, WebGL fallback for every 3D scene, reduced-motion support and mobile layouts.

---

## 2. Quick start

Requirements: **Node.js 20 LTS or newer** (Node 24 was used for testing) and npm.

```bash
npm install
npm run dev
```

`npm run dev` starts both services with `concurrently`:

- API → http://127.0.0.1:5000 (health: http://127.0.0.1:5000/health)
- Web app → http://127.0.0.1:5173 (Vite proxies `/api` and `/health` to the API)

Other scripts:

```bash
npm test          # 18 deterministic engine checks (no server needed)
npm run build     # production bundle in dist/
npm start         # Express serves API + dist/ on PORT (default 5000)
npm run preview   # preview the built frontend on 127.0.0.1:4173
```

No environment variables are required for local development. Without `MONGODB_URI`, saved scenarios are stored in `.data/scenarios.json`. Without a running API, the frontend falls back to the same shared engine in the browser (the top bar shows “Local engine fallback”).

---

## 3. Environment variables

Copy `.env.example` to `.env` if you want to customise values.

| Variable | Used by | Purpose |
|---|---|---|
| `MONGODB_URI` | Backend | MongoDB Atlas connection string. When empty or unreachable, the local JSON store is used. |
| `PORT` | Backend | API port (default `5000`). Render injects its own port. |
| `HOST` | Backend | Bind address (default `127.0.0.1`; Render uses `0.0.0.0` automatically when `RENDER=true`). |
| `CLIENT_ORIGIN` | Backend | Comma-separated allowed CORS origins, e.g. `https://cloudwise.vercel.app`. Same-origin calls need no CORS. When empty, no cross-origin browser calls are allowed. |
| `ADMIN_KEY` | Backend | Long random string required to delete a scenario (sent as the `x-admin-key` header). When empty, deleting is disabled. |
| `ROLL_NO` | Backend `/health` | Your university roll number. |
| `COMMIT_SHA` | Backend `/health` | Commit string to show in `/health` (Render/Vercel commit env vars are read automatically). |
| `VITE_API_URL` | Frontend build | Base URL of a separately hosted API, e.g. `https://cloudwise-api.onrender.com`. Leave empty when frontend and API share an origin (local proxy or single Render service). |

### Admin key for deleting scenarios

Deleting a saved scenario needs an admin key. Set `ADMIN_KEY` to a long random string in `.env` (local) or in Render's environment variables. To generate one, run:

```bash
node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"
```

How to use it:

1. In the app, open **Saved Scenarios**.
2. Click the delete icon on a scenario, then click **Delete**.
3. Enter the admin key in the prompt. The browser keeps the key for the current tab session only, so each new tab asks again.

API calls must send the key in the `x-admin-key` header:

```bash
curl -X DELETE http://127.0.0.1:5000/api/scenarios/<id> -H "x-admin-key: <your-key>"
```

- Missing or wrong key: `401 Unauthorized`.
- `ADMIN_KEY` not set on the server: deleting is disabled and returns `403`.
- Saving a scenario does not need the key.
- Rate limits: `/api/*` allows 120 requests per minute per IP. Saving and deleting allow 10 per minute per IP. Over the limit returns `429` with a `Retry-After` header.
- The scenario library holds at most 100 scenarios. Saving when full returns `409`.

---

## 4. Architecture

```
React 18 + Vite + Three.js/R3F/Drei + Recharts + Framer Motion
                    │  (calls /api/* ; falls back to importing the same engine)
                    ▼
        Express REST API (server/index.js)
          ├─ validation + estimation  ──►  shared/engine.js
          ├─ scenarios CRUD           ──►  server/db.js ──► MongoDB Atlas (Mongoose)
          │                                             └─► .data/scenarios.json (fallback)
          └─ serves dist/ in production
                    │
        shared/rateCard.js  ◄── single source of rates, limits and traffic templates
```

The most important design choice: **one deterministic engine** (`shared/engine.js`) runs on both the server and the client. The API imports it in Node; the React app imports the same ESM file in the browser. Numbers shown in 3D scenes, charts, tables, saved scenarios and the API can therefore never drift apart.

### Major components

| Layer | Files | Responsibility |
|---|---|---|
| Rate card & rules | `shared/rateCard.js` | VM rates, PaaS/SaaS/on-prem rates, storage/transfer rates, 70% utilisation, 720 h month, 1 h delay, five 24-hour traffic templates |
| Engine | `shared/engine.js` | Validation, traffic curve, recommendation rules, five cost options, mixed reserved optimiser, break-even, delayed IaaS/PaaS elasticity, `estimateWorkload`, `simulateElasticity`, `requiredForRps`, `buildTrafficCurve` |
| API | `server/index.js`, `server/db.js` | `GET /health`, `GET /api/rate-card`, `POST /api/estimate`, `GET/POST /api/scenarios`, `GET/DELETE /api/scenarios/:id`, validation errors, CORS, static serving, graceful shutdown |
| App shell | `src/App.jsx`, `src/context/AppContext.jsx`, `src/components/AppLayout.jsx` | Boot loader, lazy routes, draft state with auto-save, API sync, scenario CRUD, compare selection, toasts, sidebar/topbar |
| Shared UI | `src/components/ui.jsx`, `Logo.jsx`, `SceneBoundary.jsx`, `LoadingScreen.jsx` | Glass cards, magnetic buttons, animated numbers, pills, empty states, skeletons, chart tooltip, WebGL error boundary and loaders |
| 3D scenes | `src/three/HeroScene.jsx`, `ServerRack.jsx`, `FlowParticles.jsx`, `ElasticityScene.jsx`, `WorkloadPreviewScene.jsx`, `InfraScene.jsx`, `DataCenterBackdrop.jsx` | Procedural cloud shader, racks, clusters, data pulses, clickable topology, rack floor that follows the simulated hour, cost-page data-centre corridor |
| Pages | `src/pages/*.jsx` | Ten pages + `NotFoundPage.jsx` |
| Helpers | `src/lib/api.js`, `format.js`, `hooks.js`, `infraModel.js` | Fetch wrapper, INR/number/date formatting, media-query and reduced-motion hooks, node data for the 3D topology |
| Styling | `src/index.css` | Design tokens, glass system, landing, app shell, all pages, responsive breakpoints, reduced-motion rules |
| Tests | `scripts/test-engine.mjs` | 18 engine checks |
| Deploy config | `vercel.json`, `render.yaml` | Vercel SPA rewrites; Render web service with `/health` check |

### Dependency list

Runtime: `react`, `react-dom`, `react-router-dom`, `three`, `@react-three/fiber`, `@react-three/drei`, `framer-motion`, `recharts`, `lucide-react`, `express`, `cors`, `dotenv`, `mongoose`.
Dev: `vite`, `@vitejs/plugin-react`, `concurrently`.

No paid API, AI key, database add-on or font licence is required. Three.js scenes are procedural; fonts come from Google Fonts (Inter, Space Grotesk, JetBrains Mono) with system fallbacks.

---

## 5. Project structure

```
cloudwise/
├─ shared/
│  ├─ rateCard.js          # rates, limits, traffic shapes
│  └─ engine.js            # deterministic calculations shared by API + UI
├─ server/
│  ├─ index.js             # Express API, /health, static dist serving
│  └─ db.js                # Mongoose model + JSON fallback
├─ scripts/
│  └─ test-engine.mjs      # 18 engine checks
├─ src/
│  ├─ main.jsx, App.jsx, index.css
│  ├─ context/AppContext.jsx
│  ├─ components/  AppLayout, ui, Logo, LoadingScreen, SceneBoundary
│  ├─ lib/         api, format, hooks, infraModel
│  ├─ three/       HeroScene, ServerRack, FlowParticles, ElasticityScene,
│  │               WorkloadPreviewScene, InfraScene, DataCenterBackdrop
│  └─ pages/       Landing, Dashboard, Estimator, Recommendations,
│                  CostComparison, Elasticity, SavedScenarios, Compare,
│                  HowWeDecide, About, NotFound
├─ .env.example
├─ render.yaml, vercel.json, vite.config.js, index.html
└─ README.md
```

---

## 6. Rules implemented (ABES Cloud, rate card 2026.1)

- **Month:** 30 days = 720 hours. **Target utilisation:** 70%. **Minimum instances:** 1. **Scale-up delay:** 1 hour.
- **IaaS:** Small 2 vCPU / 4 GB / 100 req/s / ₹4 per hour; Medium 4 / 8 / 200 / ₹8; Large 8 / 16 / 400 / ₹16. Effective capacity at 70%: 70 / 140 / 280 req/s.
  - On-demand: hourly requirement uses `max(1, ceil(RPS / (capacity × 0.70)))`, 24-hour curve repeated for 30 days; engine picks the single VM size with the lowest compute.
  - Reserved: 40% discount, `peak requirement × 720 h × 60% of hourly rate`.
- **PaaS:** ₹6/hour, 150 req/s raw (105 effective), can request at most **+1 instance per hour**.
- **SaaS:** ₹150 per user per month, unlimited capacity.
- **On-premise:** ₹2,40,000 per server amortised over 36 months + ₹3,000/server/month upkeep, 400 req/s raw (280 effective).
- **Every option adds:** storage ₹2/GB-month and outbound transfer ₹5/GB, exactly once.
- **Service model:** OS control required → IaaS; else 1–25 users **and** peak ≤ 100 req/s → SaaS; else PaaS.
- **Deployment model:** campus data + OS control → Private; campus data without OS control → Hybrid; else Public. Community cloud is explained but never auto-selected (no consortium input exists).
- **Elasticity:** simulation starts at the hour-0 requirement. Scale-down happens in the same hour; scale-up requested in hour `h` arrives at `h+1`. A breach hour is any hour where active instances < required. IaaS requests the full deficit; PaaS requests at most one instance.
- **Fixed plan:** `max(required)` instances running all 24 hours, used as the savings baseline.
- **Cost details:** compute is the five mandatory options; mixed reserved + on-demand and 60-month on-premise break-even are shown as extra analysis. Break-even compares cumulative cash (capex + monthly upkeep + common costs vs the cheapest cloud option) and honestly reports when there is no crossing inside 60 months.

---

## 7. Explanation in simple English and Hinglish

**English (short):**
CloudWise keeps all maths in one shared file. The website and the server both import that file, so the browser, the API, the charts and the 3D scenes always show the same numbers. React builds the ten pages; Three.js draws the 3D scenes from the same live values; Recharts draws the graphs. Express exposes a small REST API and saves scenarios in MongoDB Atlas when a connection string is present, otherwise in a local JSON file. The frontend still works if the API is offline because it can run the same engine locally. 3D scenes load lazily, use fewer particles on phones and are replaced by a readable fallback when WebGL is missing.

**Hinglish:**
CloudWise mein saara calculation ek hi shared file (`shared/engine.js`) mein hai. Website aur server dono wahi file use karte hain, isliye screens, API, charts aur 3D scenes mein numbers hamesha same rehte hain. React se das pages bane hain; Three.js se 3D scenes live data ke saath bante hain; Recharts se graphs. Express chhota REST API deta hai aur scenarios ko MongoDB Atlas mein save karta hai (agar connection string ho), warna local JSON file mein. Agar API band ho to bhi frontend wahi engine browser mein chala leta hai. 3D scenes sirf zaroorat par load hote hain, phone par halke hote hain, aur WebGL na ho to data wala simple fallback dikhta hai. Isliye ye project free tools par chal sakta hai aur hackathon demo mein bhi reliable rehta hai.

**Component-by-component (English → Hinglish):**

| Component | English | Hinglish |
|---|---|---|
| `shared/rateCard.js` | One list of all ABES Cloud prices and limits. | Saare rates aur limits ek hi jagah. |
| `shared/engine.js` | Takes workload answers, applies rules, returns recommendation, costs, elasticity, mixed plan and break-even. | Input leta hai, rules lagata hai, aur recommendation, cost, elasticity sab wapas deta hai. |
| `server/index.js` | Checks input, runs the engine, exposes REST routes and serves the built frontend. | Input check karta hai, engine chalata hai, API deta hai aur build ki hui website bhi serve karta hai. |
| `server/db.js` | Saves scenarios in MongoDB Atlas; automatically falls back to `.data/scenarios.json`. | Scenarios Atlas mein save karta hai; na ho to local JSON file use karta hai. |
| `src/context/AppContext.jsx` | Holds the draft, syncs estimates with the API, manages saved scenarios, compare picks and toasts. | Draft, API sync, saved scenarios, compare selection aur toasts ko sambhalta hai. |
| `src/three/HeroScene.jsx` | Landing hero: procedural cloud shader, racks, rings, fiber pulses and service chips. | Landing ka 3D cloud, racks, rings aur data pulses. |
| `src/three/InfraScene.jsx` | Dashboard topology: orbitable nodes; clicking a node shows live capacity, CPU, RAM, cost share and network load. | Dashboard ka clickable 3D architecture; node par click karne se uski live details dikhti hain. |
| `src/three/ElasticityScene.jsx` | Rack floor where active, idle and missing racks follow the selected hour of the simulation. | Selected hour ke hisaab se active, idle aur missing racks dikhte hain. |
| `src/pages/*` | One file per page; pages read live values from context, never hardcoded figures. | Har page ki apni file; saare numbers live engine se aate hain. |

---

## 8. Phased implementation plan

| Phase | Scope | Status |
|---|---|---|
| 0. Rules and rate card | Encode the ABES Cloud rate card, traffic templates and validation in `shared/` | Done |
| 1. Engine + tests | Recommendations, five cost options, delayed elasticity, mixed plan, break-even, 18 checks | Done |
| 2. API + storage | Express routes, `/health`, validation errors, Mongoose + JSON fallback | Done |
| 3. App foundation | Vite config, design tokens, app shell/sidebar/topbar, context, toasts, routing and boot loader | Done |
| 4. Pages | Landing, Dashboard, Estimator, Recommendations, Cost, Elasticity, Saved, Compare, How We Decide, About, 404 | Done |
| 5. 3D and motion | Lazy procedural scenes, WebGL boundary, responsive/compact modes, reduced-motion handling | Done |
| 6. Polish and handoff | Full CSS system, responsive breakpoints, build verification, API/UI smoke tests, README | Done |

---

## 9. Testing

### Automated checks

```bash
npm test
```

`scripts/test-engine.mjs` prints 18 checks covering: 24/30/720 constants, validation errors, traffic templates, all recommendation branches, Community cloud never auto-selected, exact flat-workload costs, VM selection, reserved/PaaS/SaaS/on-prem formulas, extras added once, IaaS simulation start and ceiling, one-hour delay breaches, PaaS +1/hour limit, cost/savings/waste consistency, mixed plan never worse than on-demand, and break-even bookkeeping.

### API smoke test (with `npm run dev` running)

```bash
curl http://127.0.0.1:5000/health

curl -X POST http://127.0.0.1:5000/api/estimate \
  -H "Content-Type: application/json" \
  -d '{"name":"Smoke","users":400,"peakRps":900,"storageGB":500,"dataOutGB":200,"osControl":true,"campusData":true,"trafficPattern":"business"}'

curl -X POST http://127.0.0.1:5000/api/scenarios \
  -H "Content-Type: application/json" \
  -d '{"workload":{"name":"Demo","users":300,"peakRps":450,"storageGB":120,"dataOutGB":40,"osControl":false,"campusData":true,"trafficPattern":"campus"}}'

curl http://127.0.0.1:5000/api/scenarios
```

Invalid input returns `400` with field-level `details`; a stored invalid scenario is skipped on list and rejected on single fetch.

### Manual UI walkthrough

1. Open http://127.0.0.1:5173 and check the 3D hero, live bill preview and footer links.
2. Go to **Estimator**: change users to `12`, peak to `80`, OS control off, campus data off → recommendation becomes **SaaS · Public Cloud**; turn OS control on → **IaaS**.
3. Set campus data on with OS control off → **Hybrid Cloud**; with OS control on → **Private Cloud**.
4. Open **Recommendations** and confirm the decision flow highlights the same rules.
5. Open **Cost Comparison** and confirm five cards, extras included once, and the break-even statement.
6. Open **Elasticity Simulator**: press “Run 24 hours”, scrub the timeline, click a table row, and confirm active racks, cost and SLA status update together.
7. Open **Saved Scenarios**: save the draft, load 3 demo scenarios, pick scenarios with **Compare**, then open **Scenario Comparison** and confirm up to three columns and highlighted lowest monthly cost.
8. Resize to a phone width: the sidebar moves into a drawer via the menu button, cards stack, tables scroll horizontally and no page scrolls sideways.
9. In a browser without WebGL (or with hardware acceleration disabled), confirm 3D areas show the readable fallback while charts and tables still work.

---

## 10. API reference

| Method | Path | Description |
|---|---|---|
| `GET` | `/health` | `{ status, service, problem, roll_no, commit, database, rateCardVersion, timestamp }` |
| `GET` | `/api/rate-card` | Rate card constants and traffic templates |
| `POST` | `/api/estimate` | Validate workload and return the full estimate |
| `GET` | `/api/scenarios` | List saved scenarios (recalculated fresh with the current engine) |
| `POST` | `/api/scenarios` | Save a scenario. Accepts `{ workload }` or a bare workload body. Returns `201` |
| `GET` | `/api/scenarios/:id` | One scenario with its full estimate |
| `DELETE` | `/api/scenarios/:id` | Delete a scenario. Needs the `x-admin-key` header with the `ADMIN_KEY` value |

Estimate input: `{ name, users, peakRps, storageGB, dataOutGB, osControl, campusData, trafficPattern }`.
Estimate output: `{ meta, workload, traffic, recommendation, metrics, costs, elasticity, mixed, breakEven }`.

---

## 11. MongoDB Atlas (free)

1. Create a free cluster at https://www.mongodb.com/cloud/atlas.
2. Add a database user (Database Access) and allow network access from your app host (Network Access → `0.0.0.0/0` for a hackathon demo, or Render's static IPs).
3. Copy the connection string and add the database name, e.g. `mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/cloudwise?retryWrites=true&w=majority`.
4. Put it in `.env` as `MONGODB_URI=...` (local) or in Render's environment variables (production).
5. Restart the API. `GET /health` reports `database.mode: "mongodb-atlas"`, and the Saved Scenarios page shows “MongoDB Atlas connected”.

If Atlas is unreachable, the backend falls back to `.data/scenarios.json` and `/health` reports `local-json`.

---

## 12. Deployment (free tiers)

### Option A — Render (API) + Vercel (frontend)

1. Push the project to GitHub.
2. **Render:** New → Web Service → connect the repo.
   - Build: `npm install && npm run build`
   - Start: `npm start`
   - Health check path: `/health`
   - Env vars: `MONGODB_URI`, `ADMIN_KEY` (needed to delete scenarios), `CLIENT_ORIGIN=https://<your-app>.vercel.app`, `ROLL_NO`, `COMMIT_SHA` (optional), `VITE_API_URL` not needed on Render.
   - Render sets `RENDER=true`, so the server binds to `0.0.0.0` and uses Render's `PORT`.
   - `render.yaml` in the repo can create the same service as a Blueprint.
3. **Vercel:** Import the repo → Framework preset **Vite**; build `npm run build`, output `dist`.
   - Add `VITE_API_URL=https://<your-render-service>.onrender.com`.
   - `vercel.json` rewrites all non-asset routes to `index.html`, so deep links such as `/cost-comparison` work on refresh.

### Option B — single Render service

Deploy only on Render with `npm install && npm run build` and `npm start`. Express serves `dist/` and the API from one origin, so `VITE_API_URL` stays empty and no CORS setup is needed. Only `/health`, `/api/*` and static files are handled there.

Note: Render's free instance spins down after idle time; the first request may take ~30–50 seconds. The frontend shows its local engine fallback while the API wakes up and switches to the server engine once `/health` responds.

---

## 13. Limits and honest notes

- ABES Cloud is fictional; prices are fixed constants, not live provider quotes.
- GST, taxes, SLA credits, staff costs, migration effort and hardware replacement after year 3 are not modelled.
- With the mandatory 40% reserved discount, on-premise often does **not** break even inside 60 months; the UI states that instead of forcing a positive result.
- When an IaaS breach occurs, the delayed elastic bill can be lower than the ideal bill because service is under-provisioned; both savings are always shown together.
- 3D scenes are simplified models, not network emulators. They load lazily, use lower DPR and fewer particles on compact screens and pause when animations are reduced.
- Community cloud is explained only; there is no consortium input, so it is never auto-selected.

Built for the **ABES Cloud Hackathon 2026**, Problem 2 — “Intelligence Above the Cloud.”
