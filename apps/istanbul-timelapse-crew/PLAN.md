# PLAN — istanbul-timelapse-crew

## Goal
A single-user, fully offline **"multi-agent film studio"** that shows how a crew of
specialised AI agents could plan, build, render and peer-review a code-generated
documentary timelapse, and then plays the result. You give it a topic (default
**"İstanbul'un tarihi"**). A deterministic, seeded orchestrator hires a crew (a producer,
a storyboard artist, city builders, render workers and QA checkers, each with a mock model
label), builds a task DAG, and runs a discrete-event simulation. A live dashboard shows who
is doing what, the DAG filling in, QA objections that trigger rework, and a running
cost/time meter. The output is a procedural **Three.js timelapse** in which the historic
peninsula grows from Byzantion through Konstantinopolis and Ottoman İstanbul to today.
It runs from bundled OpenStreetMap-style sample data, with a scrubber and Turkish era captions.

No live models, no API keys, no network at runtime. It is a UX/architecture demo, not a real
render farm.

## Source bookmark / inspiration
- Owner-approved 2026-12-16: https://x.com/jeffgrimes9/status/2131447671881904308
  (Jeff Grimes, Perplexity multiagent mode, 2026-12-11).
  - Crew: 1 exec producer + 1 storyboard (Fable 5.2), 8 city builders (Opus 5.5),
    36 render workers (Gemini Neon), 32 quality reviewers (Opus 5.5).
  - Research inputs: satellite imagery, elevation data, OpenStreetMap, Poly Haven /
    ambientCG materials, public-domain images. 80 hours, first attempt, entirely in code.
- What the thread taught us, which we fold in as product ideas rather than copying the film:
  - **Cost was the #1 question** ("what did it cost?"; a similar Everest build reportedly
    cost ~$1,160). → A **live cost & time meter** with per-model breakdown and a reference line.
  - **Locals immediately spotted omissions**: Kapalıçarşı (Grand Bazaar) and Avrasya Tüneli
    "the only two missing"; others listed Marmaray, Galataport, the Severan and Constantinian
    walls before Theodosius, and the new airport. → A dedicated **"Yerel Tarihçi" (local
    historian) QA lens** that runs a **landmark coverage audit** against the bundled
    gazetteer and files objections such as "Kapalıçarşı eksik", which spawn rework builds.
    This is the original twist: the peer-review loop catches the thread's real complaints
    *before* the film ships.
  - **Naming and era sensitivity** (Byzantion / Konstantinopolis / İstanbul, BCE vs MÖ).
    → Era captions carry the period-correct city name, and a caption-QA objection type
    checks for anachronistic naming.
  - Population growth (~150k → ~15.7M) impressed people. → Population curve drives
    procedural urban-fabric density and appears in captions.

## MVP scope
### In
- Path: `apps/istanbul-timelapse-crew/`, self-contained Bun app (`bun install && bun run dev`).
- **Orchestrator**: topic, seed and crew size (mini / standart / Perplexity-ölçeği 1·1·8·36·32)
  → crew roster with mock model labels → task DAG.
- **Deterministic scheduler** (discrete-event, seeded): research → storyboard → build →
  QA → render → QA → montage; dynamic rework tasks; coverage audit can inject new builds.
- **QA loop**: seeded objections by type (anakronizm, eksik yapı, geometri, ışık, altyazı),
  rework → re-review, retry cap with a producer override.
- **Cost model**: per-model token pricing (mock) + render GPU minutes; running totals.
- **Live dashboard** (Turkish): agent status grid, task DAG (SVG, stage lanes), QA
  objection feed with rework counts, cost/time meters, playback speed.
- **Timelapse** (Three.js): procedural land/water from bundled coastline polygons,
  instanced urban fabric growing with population, ~30 procedural landmarks (walls ×3,
  Ayasofya with post-1453 minarets, Hipodrom, Yerebatan, Bozdoğan Kemeri, Galata Kulesi,
  Topkapı, Kapalıçarşı, Süleymaniye, Sultanahmet, Dolmabahçe, Galata Köprüsü, Boğaziçi
  köprüleri, Marmaray, Avrasya Tüneli, Galataport…), era colour grades, captions,
  play/pause, speed, scrubber, and agent credits per landmark after a run.
- `bun test` for scheduler, QA loop, cost model, era/OSM data.

### Out
- Live LLM / image / video models, real Perplexity or any API, keys.
- Real satellite/elevation/OSM downloads; data is a hand-made OSM-style sample.
- Exporting an MP4 from the app; multi-user; persistence beyond the session.
- Historical accuracy beyond "plausible demo"; positions are approximate.
- Any change outside `apps/istanbul-timelapse-crew/**` and `tracking/seen-bookmarks.json`.

## Stack
- Bun 1.x: `Bun.serve` + HTML import bundling (no Vite), TypeScript, vanilla DOM UI.
- `three` (bundled npm dependency) + `OrbitControls`.
- `bun test`.

## Architecture
```
src/
  core/rng.ts          mulberry32 seeded RNG + helpers
  core/roles.ts        role catalogue, mock model labels, pricing, crew presets
  core/orchestrator.ts topic → crew + initial DAG (uses era/landmark data)
  core/scheduler.ts    discrete-event sim; emits an ordered event log
  core/qa.ts           objection generator, rework policy, coverage audit
  core/cost.ts         token/GPU cost model + aggregation
  core/playback.ts     replays the event log into UI state at sim-time t
  data/istanbul-osm.json  Overpass-style elements (coastline ways, landmark nodes/ways)
  data/eras.ts         eras, captions, population curve, timeline mapping
  data/gazetteer.ts    parse OSM sample → typed landmarks
  ui/dashboard.ts      agent grid, DAG svg, QA feed, meters
  ui/timelapse.ts      Three.js scene, procedural meshes, timeline controls
  main.ts / index.html / styles.css
  server.ts            Bun.serve dev server (port 3000)
tests/*.test.ts
```

**Flow:** `orchestrate(topic, seed, preset)` → `simulate(plan)` (pure, deterministic) →
`SimResult { events[], tasks, agents, totals }` → dashboard plays events back on a clock →
when montage completes, the film tab gets agent credits; the film is always previewable.

## Data model
- `Agent { id, role, model, label }`; `Role = producer | storyboard | builder | render | qa`.
- `Task { id, kind, role, stage, title, deps[], era?, landmarkId?, shotIndex?, attempt,
  reviewOf?, status }`.
- `SimEvent { t (sim minutes), type: assign | complete | objection | rework | override |
  spawn, taskId, agentId?, cost?, objection? }`.
- `Objection { kind, severity, message (TR), targetTaskId, landmarkId? }`.
- `Landmark { id, name, kind, built, minaretsFrom?, era, geometry (lon/lat), easyToMiss? }`.
- `Era { id, name, cityName, from, to, caption, grade }`; population curve points.

## Milestones
1. PLAN.md (this file), committed first.
2. Core: rng, roles, gazetteer/eras, orchestrator, scheduler, QA, cost + tests.
3. Dashboard UI with playback.
4. Three.js timelapse with timeline + captions + credits.
5. README, tracking entry, screenshots + video, PR.

## Success criteria
- `bun install && bun run dev` → http://localhost:3000 works offline.
- Same seed → identical event log; all tasks finish; agents never double-booked;
  coverage audit guarantees every gazetteer landmark is in the final film.
- PR includes at least one screenshot and one screen recording (dashboard + timelapse).
