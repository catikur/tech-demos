# Aile Göç Hikâyesi — PLAN

Slug: `family-migration-story` · Path: `apps/family-migration-story/`

## Goal

A single-user, fully offline Bun web app that turns a small family tree into a
sourced migration story: every place the family lived is "researched" for the
years they lived there, each finding carries an honest confidence badge
(belgeli / olası / aile anlatısı / tahmin), and the result is presented as a
report, an animated in-browser migration map with Turkish narration (Web Speech
API, `tr-TR`), and an Obsidian-style vault (markdown notes with frontmatter and
`[[wikilinks]]`, plus a JSON Canvas family tree) that can be downloaded as a zip.
Everything runs on mock data; nothing about real people is parsed or stored.

## Sources blended

- Bookmark: https://x.com/fkadev/status/2125955661632864501
- Upstream skill: https://github.com/f/family-migration-story (MIT) — the stage
  pipeline (Kayıt → Araştırma → Rapor → Hikâye → Video), the four confidence
  levels and their Turkish hedging, "one interleaved timeline with *o sırada…*
  cross-cuts", world events in the room, the "no personal names in research
  queries" rule, ancestry/origins distribution.
- Obsidian agent connectors: https://x.com/obsdmd/status/2125700941156651151 —
  outputs become a vault: one note per person / place / finding / source /
  scene, YAML frontmatter, wikilinks, a map-of-content index and a `.canvas`.

What is original here (not a clone): the upstream is a Claude Code skill that
calls live archives, Python scripts, Remotion and a local TTS model. This demo
re-implements the *shape* of that pipeline as a deterministic TypeScript engine
over a bundled mock knowledge base, replaces video rendering with a live SVG map
player, replaces yazgi-tts with the browser's speech engine, and adds the
vault/canvas export. The bundled "Örnek ailesi" is a new fictional family
(Üsküp, Girit/Kandiye, Kars → Bursa, Ayvalık, Ankara), not the upstream sample.

## User flow (Turkish UI)

1. **Kayıt** — load the bundled fictional *Örnek ailesi*, or hand-enter people
   (ad, soyad, cinsiyet, doğum yılı/yeri, ölüm yılı, anne/baba) and family
   anecdotes ("ailede anlatılan"). Validation shows missing parents, unknown
   places, cycles. Saved to `localStorage`.
2. **Araştırma dosyası** — "Araştırmayı başlat" streams a mock research log:
   per place, per year window, queries against mock archives (salname,
   Wikidata, DergiPark, Internet Archive, nüfus sayımı). Queries contain place +
   years only, never person names. Findings appear as cards with confidence
   badges and mock source chips. Filter by place / confidence.
3. **Rapor** — origin distribution (ancestry share by birthplace), generations,
   places then/now, one timeline that joins family events with world events,
   open questions, bibliography (mock).
4. **Hikâye sahneleri** — generated scenes (chapter cards, interleaved branches,
   "o sırada…" transitions with distance/direction), played on an offline SVG
   map: camera moves, routes draw (dotted = representative route), facts chips
   appear, narration lines are spoken in `tr-TR` with subtitle fallback.
5. **Vault** — preview the generated notes and download `ornek-ailesi-vault.zip`.

## Architecture

- `server.ts` — `Bun.serve` with an HTML import (Bun bundles the React TSX).
  No API routes, no runtime network.
- `src/core/` — pure, tested TypeScript:
  - `types.ts` data model; `tree.ts` validation, generations, kinship labels,
    branches, origins; `confidence.ts` levels + hedging; `research.ts` mock
    research engine over `data/knowledge.ts`; `timeline.ts` family + world
    merge; `story.ts` scene composer; `geo.ts` projection, routes, distance;
    `vault.ts` Obsidian notes + canvas; `zip.ts` minimal STORE zip writer (CRC32).
- `src/data/` — `example-family.ts` (fictional), `gazetteer.ts` (places, coords,
  then/now), `knowledge.ts` (mock findings + sources per place/year), `world.ts`
  (world/Türkiye events), `basemap.json` (Natural Earth 1:50m countries, clipped
  and simplified at build time by `scripts/build-basemap.ts`, public domain).
- `src/ui/` — React components: stepper, intake form, dossier, report, map
  player, vault preview.

## Data model (short)

- `Person { id, given, surname, sex, birth {year, place}, death?, father?, mother?, notes? }`
- `FamilyTree { subject, people[], stories[] }`; `Story { id, personIds[], text, year?, from?, to? }`
- `Place { id, name, aliases, c:[lon,lat], then, now }`
- `Finding { id, place, year, topic, text, confidence, sources[], people? }`
- `Source { id, kind, title, note }` — every source is flagged mock
- `Dossier { places, findings, sources, log, questions }`
- `Scene { id, branch, years, title, card?, focus[], routes[], facts[], say[], transition? }`
- `VaultFile { path, content }`

## Milestones

1. PLAN.md (this file) committed.
2. Core engine + tests (`bun test`).
3. Basemap build + map player.
4. UI for the four stages + vault export.
5. Screenshots + video walkthrough, tracking entry, PR.

## Out of scope

- Parsing real e-Devlet PDFs or GEDCOM files of real people; storing personal data.
- Live archive / web / LLM calls, API keys, remote map tiles.
- Video rendering (Remotion), local TTS models, ASR checks.
- Historical border layers, photo archives, multi-user or sync.

## Success criteria

- `bun install && bun run dev` works from this folder, fully offline at runtime.
- `bun test` covers tree, origins, research filtering, hedging, story, vault, zip.
- PR includes at least one screenshot and one short video of the flow.
