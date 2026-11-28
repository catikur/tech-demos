import { GAZETTEER, getPlace } from "../data/gazetteer.ts";
import { AILE_SOURCE, KNOWLEDGE, SOURCES } from "../data/knowledge.ts";
import { fullName, indexPeople, placeName } from "./tree.ts";
import { withCase } from "./turkish.ts";
import type { Dossier, FamilyTree, Finding, KnowledgeItem, Move, Person, PresenceWindow, ResearchLogEntry, Source, SourceKind } from "./types.ts";

/** Context years researched before the family's first known year in a place. */
export const LOOKBACK = 30;
export const NOW = 2026;
const ISLANDS = new Set(["kandiye", "midilli"]);

export const ARCHIVES: { kind: SourceKind; label: string; query: string }[] = [
  { kind: "salname", label: "Salnameler", query: "salname" },
  { kind: "wikidata", label: "Wikidata", query: "yer kaydı" },
  { kind: "dergipark", label: "DergiPark", query: "makale" },
  { kind: "internet-archive", label: "Internet Archive", query: "dijital kitap" },
  { kind: "nufus", label: "Nüfus sayımları", query: "nüfus sayımı" },
  { kind: "gazete", label: "Basın ve Resmî Gazete", query: "basın" },
  { kind: "ansiklopedi", label: "Ansiklopediler", query: "ansiklopedi" },
];

function placesInText(text: string, exclude: string[]): string[] {
  const hits: { id: string; at: number }[] = [];
  for (const p of GAZETTEER) {
    if (exclude.includes(p.id)) continue;
    const at = text.indexOf(p.name);
    if (at >= 0) hits.push({ id: p.id, at });
  }
  return hits.sort((a, b) => a.at - b.at).map((h) => h.id);
}

/**
 * A parent whose child was born somewhere else must have moved. Family stories
 * that name the destination give the year (aile anlatısı); otherwise the year is
 * a guess just before the child's birth (tahmin).
 */
export function inferMoves(tree: FamilyTree): Move[] {
  const people = indexPeople(tree);
  const children = [...tree.people].sort((a, b) => a.birth.year - b.birth.year);
  const current = new Map<string, string>();
  const raw: Move[] = [];
  for (const child of children) {
    for (const parentId of [child.father, child.mother]) {
      const parent = parentId ? people.get(parentId) : undefined;
      if (!parent) continue;
      const here = current.get(parent.id) ?? parent.birth.place;
      const dest = child.birth.place;
      if (here === dest) continue;
      current.set(parent.id, dest);
      const story = tree.stories.find((s) => s.personIds.includes(parent.id) && s.to === dest && (!s.from || s.from === here) && s.year);
      const year = story?.year ?? child.birth.year - 1;
      const text = story?.text ?? "";
      raw.push({
        id: "",
        from: here,
        to: dest,
        year,
        people: [parent.id],
        confidence: story ? "aile" : "tahmin",
        sea: /vapur|gemi/i.test(text) || ISLANDS.has(here) || ISLANDS.has(dest),
        via: story ? placesInText(text, [here, dest]) : [],
        reason: story ? "Ailede anlatılan" : `${child.given} ${withCase(placeName(dest), "loc")} doğdu (${child.birth.year})`,
        storyId: story?.id,
      });
    }
  }
  const merged: Move[] = [];
  for (const m of raw) {
    const same = merged.find((x) => x.from === m.from && x.to === m.to && x.year === m.year);
    if (same) same.people.push(...m.people.filter((p) => !same.people.includes(p)));
    else merged.push(m);
  }
  return merged.map((m, i) => ({ ...m, id: `m${i + 1}-${m.from}-${m.to}` }));
}

export interface Segment {
  person: string;
  place: string;
  from: number;
  to: number;
}

export function residences(tree: FamilyTree, moves: Move[]): Segment[] {
  const out: Segment[] = [];
  for (const p of tree.people) {
    const end = p.death?.year ?? NOW;
    let place = p.birth.place;
    let from = p.birth.year;
    const mine = moves.filter((m) => m.people.includes(p.id)).sort((a, b) => a.year - b.year);
    for (const m of mine) {
      out.push({ person: p.id, place, from, to: m.year });
      place = m.to;
      from = m.year;
    }
    out.push({ person: p.id, place, from, to: end });
  }
  return out;
}

export function presenceWindows(segments: Segment[]): PresenceWindow[] {
  const byPlace = new Map<string, PresenceWindow>();
  for (const s of segments) {
    const w = byPlace.get(s.place);
    if (!w) byPlace.set(s.place, { place: s.place, from: s.from, to: s.to, people: [s.person] });
    else {
      w.from = Math.min(w.from, s.from);
      w.to = Math.max(w.to, s.to);
      if (!w.people.includes(s.person)) w.people.push(s.person);
    }
  }
  return [...byPlace.values()].sort((a, b) => a.from - b.from || a.place.localeCompare(b.place));
}

export function peopleAt(segments: Segment[], place: string, year: number): string[] {
  return segments.filter((s) => s.place === place && s.from <= year && year <= s.to).map((s) => s.person);
}

function placeAt(segments: Segment[], person: string, year: number): string | undefined {
  return segments.find((s) => s.person === person && s.from <= year && year <= s.to)?.place;
}

function aliveIn(p: Person, year: number): boolean {
  return p.birth.year <= year && (p.death?.year ?? NOW) >= year;
}

/** Search terms only ever contain place names and years, never people. */
export function researchQuery(placeId: string, from: number, to: number, archiveQuery: string): string {
  return `"${placeName(placeId)}" ${from}–${to} ${archiveQuery}`;
}

export function buildDossier(tree: FamilyTree, knowledge: KnowledgeItem[] = KNOWLEDGE, sources: Source[] = SOURCES): Dossier {
  const people = indexPeople(tree);
  const moves = inferMoves(tree);
  const segments = residences(tree, moves);
  const windows = presenceWindows(segments);
  const findings: Finding[] = [];
  let skipped = 0;

  for (const w of windows) {
    for (const k of knowledge.filter((k) => k.place === w.place)) {
      if (k.year < w.from - LOOKBACK || k.year > w.to) {
        skipped++;
        continue;
      }
      const present = peopleAt(segments, w.place, k.year);
      findings.push({ ...k, people: present.length ? present : [...w.people], origin: "arsiv" });
    }
  }

  for (const m of moves) {
    for (const via of m.via) {
      for (const k of knowledge.filter((k) => k.place === via && Math.abs(k.year - m.year) <= 1)) {
        if (!findings.some((f) => f.id === k.id)) findings.push({ ...k, people: [...m.people], origin: "arsiv" });
      }
    }
  }

  for (const k of knowledge.filter((k) => k.place === "*")) {
    const alive = tree.people.filter((p) => aliveIn(p, k.year));
    if (!alive.length) {
      skipped++;
      continue;
    }
    findings.push({ ...k, people: alive.map((p) => p.id), origin: "arsiv" });
    if (k.id === "k-soyadi") {
      const bySurname = new Map<string, Person>();
      for (const p of alive) if (p.surname && !bySurname.has(p.surname)) bySurname.set(p.surname, p);
      for (const [surname, p] of bySurname) {
        const place = placeAt(segments, p.id, k.year) ?? p.birth.place;
        findings.push({
          id: `f-soyadi-${p.id}`,
          place,
          year: k.year,
          topic: "kanun",
          text: `"${surname}" soyadı belki de 1934–1936 arasında ${withCase(placeName(place), "loc")} nüfus kütüğüne yazıldı.`,
          chip: `"${surname}" soyadı · 1934–36?`,
          confidence: "tahmin",
          sources: [],
          people: alive.filter((a) => a.surname === surname).map((a) => a.id),
          origin: "cikarim",
        });
      }
    }
  }

  for (const s of tree.stories) {
    const first = s.personIds.map((id) => people.get(id)).find(Boolean);
    if (!first) continue;
    const year = s.year ?? first.birth.year + 20;
    const place = s.to ?? placeAt(segments, first.id, year) ?? first.birth.place;
    findings.push({ id: `f-${s.id}`, place, year, topic: s.to ? "goc" : "gundelik", text: s.text, confidence: "aile", sources: [AILE_SOURCE.id], people: [...s.personIds], origin: "aile" });
  }

  for (const m of moves.filter((m) => m.confidence === "tahmin")) {
    const names = m.people.map((id) => people.get(id)?.given ?? id).join(" ile ");
    findings.push({
      id: `f-${m.id}`,
      place: m.to,
      year: m.year,
      topic: "goc",
      text: `${names} belki de ${m.year} civarında ${withCase(placeName(m.from), "abl")} ${withCase(placeName(m.to), "dat")} taşındı; ${m.reason}.`,
      chip: `${placeName(m.from)} → ${placeName(m.to)} · ${m.year}?`,
      confidence: "tahmin",
      sources: [],
      people: [...m.people],
      origin: "cikarim",
    });
  }

  findings.sort((a, b) => a.year - b.year || (a.date ?? "").localeCompare(b.date ?? "") || a.id.localeCompare(b.id));

  const used = new Set(findings.flatMap((f) => f.sources));
  const allSources = [...sources, AILE_SOURCE].filter((s) => used.has(s.id));
  const kindOf = new Map(allSources.map((s) => [s.id, s.kind]));

  const log: ResearchLogEntry[] = [];
  const researched = [...windows.map((w) => ({ place: w.place, from: w.from - LOOKBACK, to: w.to }))];
  for (const m of moves) for (const via of m.via) if (!researched.some((r) => r.place === via)) researched.push({ place: via, from: m.year - 1, to: m.year + 1 });
  for (const r of researched) {
    const known = !!getPlace(r.place);
    for (const a of ARCHIVES) {
      const hits = known ? findings.filter((f) => f.place === r.place && f.sources.some((s) => kindOf.get(s) === a.kind)).length : 0;
      log.push({ place: r.place, query: researchQuery(r.place, r.from, Math.min(r.to, NOW), a.query), archive: a.kind, hits });
    }
  }

  const questions: string[] = [];
  for (const w of windows) if (!getPlace(w.place)) questions.push(`"${w.place}" yer sözlüğünde bulunamadı: bugünkü adı ve hangi ilde olduğu nedir?`);
  const topByPlace = new Map<string, Person[]>();
  for (const p of tree.people) {
    if (p.father || p.mother || p.id === tree.subject) continue;
    const list = topByPlace.get(p.birth.place) ?? [];
    list.push(p);
    topByPlace.set(p.birth.place, list);
  }
  for (const [place, list] of topByPlace) {
    const names = list.map((p) => p.given).join(", ");
    const from = Math.min(...list.map((p) => p.birth.year));
    questions.push(`${names}: anne babası bilinmiyor. ${withCase(placeName(place), "loc")} ${from - 20}–${from} yıllarına ait nüfus defterleri taranabilir.`);
  }
  for (const m of moves.filter((m) => m.confidence === "tahmin")) {
    const names = m.people.map((id) => fullName(people.get(id)!)).join(", ");
    questions.push(`${names}: ${withCase(placeName(m.from), "abl")} ${withCase(placeName(m.to), "dat")} geçiş yılı belgelenmeli (şimdilik tahmin: ${m.year}).`);
  }
  for (const s of tree.stories) {
    const short = s.text.length > 90 ? `${s.text.slice(0, 87)}…` : s.text;
    questions.push(`Aile anlatısı doğrulanmalı: "${short}"`);
  }

  return { places: windows, moves, findings, sources: allSources, log, questions, skipped };
}
