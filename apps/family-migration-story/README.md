# Aile Göç Hikâyesi (demo)

A fully offline, single-user Bun app: give it a small family tree and it produces
a sourced migration story. Every place the family lived is "researched" for the
years they were there, each finding carries a confidence badge, and the result is
shown as a report, an animated migration map with Turkish narration, and an
Obsidian-style vault you can download.

Inspired by [f/family-migration-story](https://github.com/f/family-migration-story)
(Claude Code skill: e-Devlet / GEDCOM → archive research → HTML report → Remotion
video with yazgi-tts) and by Obsidian's agent connectors (outputs as vault notes).
This is an original re-implementation of the *shape* of that pipeline, not a port.

## Run

```sh
cd apps/family-migration-story
bun install
bun run dev        # http://localhost:3000
bun test           # core logic
bun run typecheck
```

`PORT=4000 bun run dev` changes the port.

## Flow

1. **Kayıt**: load the fictional *Örnek ailesi* or hand-enter people and family anecdotes. Validation catches missing parents, impossible ages, cycles and unknown places.
2. **Araştırma dosyası**: a streamed research log runs per place and per year window against mock archives (salname, Wikidata, DergiPark, Internet Archive, census, press). Queries contain place names and years only, never people. Findings are tagged `belgeli`, `olası`, `aile anlatısı` or `tahmin`.
3. **Rapor**: origin distribution (each person is half father, half mother), generations, places then and now, one timeline joining family and world events, open questions, bibliography.
4. **Hikâye sahneleri**: generated scenes with chapter cards, interleaved lineages and "O sırada, 1.200 km doğuda, Kars'ta…" cross-cuts. They play on an SVG map with camera moves, drawn routes (dotted means representative) and a boat on sea legs. Narration uses the browser's Web Speech API (`tr-TR`). Without a voice it falls back to timed subtitles.
5. **Vault**: notes for people, places, findings, sources and scenes, with YAML frontmatter and `[[wikilinks]]`, a home note, a timeline, open questions and a JSON Canvas family tree. Downloads as a zip. A small STORE zip writer is included, with no dependencies.

## What is mocked

- **People**: *Örnek ailesi* is invented. No e-Devlet PDF or GEDCOM parsing, no real personal data.
- **Archives**: `src/data/knowledge.ts` is a bundled knowledge base. The historical statements about places are general knowledge. Every citation is a representative placeholder (`temsilî künye`, `mock: true`), not a real catalogue reference.
- **Research**: deterministic filtering of that knowledge base by the family's presence windows (30 years of look-back context), plus inferences from the tree (moves, surname-law guesses).
- **Narration**: browser speech instead of yazgi-tts. No video rendering and no ASR check.

## Offline map

`src/data/basemap.json` is Natural Earth 1:50m admin-0 countries (public domain), clipped to the Balkans–Caucasus band and simplified by `scripts/build-basemap.ts`. It is generated once and committed, so nothing is fetched at runtime. Places come from a 22-entry gazetteer in `src/data/gazetteer.ts`.

## Layout

```
server.ts            Bun.serve + HTML import (no API routes)
index.html
src/core/            pure, tested logic
  tree.ts            validation, generations, kinship labels, branches, origins
  research.ts        moves, presence windows, mock research, log, open questions
  confidence.ts      levels + Turkish hedging
  turkish.ts         case suffixes (Kars'ta, 1913'te), dates, fractions
  timeline.ts        family + world chronology
  story.ts           scene composer
  geo.ts             projection, routes, camera, distance/direction
  vault.ts           Obsidian notes + JSON Canvas
  zip.ts             STORE zip writer/reader + CRC32
  pipeline.ts        Kayıt → Araştırma → Rapor → Hikâye → Vault
src/data/            example family, gazetteer, mock knowledge, world events, basemap
src/ui/              React views
tests/core.test.ts
```

## Limitations

- The gazetteer and knowledge base only cover the example's region well. Other places still work, but they get few findings and more open questions.
- Hand-entered places outside the gazetteer have no coordinates, so they are not drawn on the map.
- Historical borders are not drawn; the basemap shows today's countries.
- Speech quality depends on the browser and OS voices. Headless browsers usually have none, so subtitles are used.
