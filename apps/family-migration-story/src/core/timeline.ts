import { WORLD } from "../data/knowledge.ts";
import { fullName, indexPeople, placeName } from "./tree.ts";
import { withCase } from "./turkish.ts";
import type { Confidence, Dossier, FamilyTree, WorldEvent } from "./types.ts";

export type TimelineKind = "dogum" | "olum" | "goc" | "yer" | "dunya" | "turkiye";

export interface TimelineEntry {
  year: number;
  date?: string;
  kind: TimelineKind;
  text: string;
  place?: string;
  people: string[];
  confidence?: Confidence;
  ref?: string;
}

const KIND_ORDER: Record<TimelineKind, number> = { dunya: 0, turkiye: 1, yer: 2, goc: 3, dogum: 4, olum: 5 };

/** One chronology that joins family events, place findings and world events. */
export function buildTimeline(tree: FamilyTree, dossier: Dossier, world: WorldEvent[] = WORLD): TimelineEntry[] {
  const people = indexPeople(tree);
  const out: TimelineEntry[] = [];
  for (const p of tree.people) {
    out.push({ year: p.birth.year, kind: "dogum", text: `${fullName(p)} ${withCase(placeName(p.birth.place), "loc")} doğdu`, place: p.birth.place, people: [p.id], confidence: "belgeli", ref: p.id });
    if (p.death) out.push({ year: p.death.year, kind: "olum", text: `${fullName(p)} öldü`, people: [p.id], confidence: "belgeli", ref: p.id });
  }
  for (const m of dossier.moves) {
    const names = m.people.map((id) => people.get(id)?.given ?? id).join(" ve ");
    out.push({ year: m.year, kind: "goc", text: `${names}: ${placeName(m.from)} → ${placeName(m.to)}`, place: m.to, people: [...m.people], confidence: m.confidence, ref: m.id });
  }
  for (const f of dossier.findings) {
    if (f.origin !== "arsiv") continue;
    out.push({ year: f.year, date: f.date, kind: "yer", text: f.text, place: f.place === "*" ? undefined : f.place, people: [...f.people], confidence: f.confidence, ref: f.id });
  }
  const years = tree.people.map((p) => p.birth.year);
  const min = Math.min(...years);
  for (const w of world) {
    if (w.year < min) continue;
    out.push({ year: w.year, date: w.date, kind: w.scope, text: w.text, people: [], ref: w.id });
  }
  return out.sort((a, b) => a.year - b.year || (a.date ?? `${a.year}-99`).localeCompare(b.date ?? `${b.year}-99`) || KIND_ORDER[a.kind] - KIND_ORDER[b.kind]);
}
