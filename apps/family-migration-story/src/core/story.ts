import { GAZETTEER, getPlace } from "../data/gazetteer.ts";
import { WORLD } from "../data/knowledge.ts";
import { hedge } from "./confidence.ts";
import { direction, haversineKm } from "./geo.ts";
import { SHARED_BRANCH, ancestorPaths, computeBranches, indexPeople, kinship, origins, placeName, properNouns } from "./tree.ts";
import { capitalize, formatDate, formatKm, shareWords, withCase, yearWithCase } from "./turkish.ts";
import type { Branch, Dossier, FamilyTree, Finding, Move, Person, Scene, Topic, WorldEvent } from "./types.ts";

export const ERAS = [
  { kick: "Bölüm I", title: "İmparatorluk", from: -Infinity, to: 1911 },
  { kick: "Bölüm II", title: "Savaşlar ve mübadele", from: 1912, to: 1924 },
  { kick: "Bölüm III", title: "Yeni yurt", from: 1925, to: 1959 },
  { kick: "Bölüm IV", title: "Buluşma", from: 1960, to: Infinity },
] as const;

export function eraOf(year: number): number {
  return ERAS.findIndex((e) => year >= e.from && year <= e.to);
}

const MAX_LINES = 5;

const TOPIC_TITLE: Partial<Record<Topic, string>> = {
  savas: "Savaş kapıda",
  sinir: "Sınır yer değiştiriyor",
  ayna: "Aynanın öbür yüzü",
  afet: "Felaket",
  goc: "Yeni gelenler",
};
const TOPIC_PRIORITY: Topic[] = ["savas", "sinir", "ayna", "afet", "goc"];
const LOW_PRIORITY: Topic[] = ["ekonomi", "gundelik", "nufus"];

type Beat = { year: number; kind: "birth"; person: Person } | { year: number; kind: "finding"; finding: Finding };

interface Draft {
  scene: Omit<Scene, "id" | "say" | "facts" | "transition" | "card"> & { say: string[]; facts: Scene["facts"] };
  era: number;
  sortKey: number;
  minYear: number;
  maxYear: number;
  mainPlace: string;
  lastPlace: string;
}

export interface StoryResult {
  scenes: Scene[];
  branches: Branch[];
}

function majorityBranch(ids: string[], personBranch: Map<string, string>): string | undefined {
  const counts = new Map<string, number>();
  for (const id of ids) {
    const b = personBranch.get(id);
    if (!b) continue;
    counts.set(b, (counts.get(b) ?? 0) + (b === SHARED_BRANCH.id ? 0.5 : 1));
  }
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
}

export function buildStory(tree: FamilyTree, dossier: Dossier, world: WorldEvent[] = WORLD): StoryResult {
  const people = indexPeople(tree);
  const paths = ancestorPaths(tree);
  const { branches, personBranch } = computeBranches(tree);
  const nouns = properNouns(tree, GAZETTEER.flatMap((p) => [p.name, ...p.aliases]));
  const subject = people.get(tree.subject);
  const kin = (p: Person) => kinship(paths.get(p.id) ?? "", p.sex);

  const storyMoves = new Set(dossier.moves.map((m) => m.storyId).filter(Boolean).map((id) => `f-${id}`));
  const moveFindings = new Set(dossier.moves.map((m) => `f-${m.id}`));
  const viaFindings = new Set<string>();
  for (const m of dossier.moves) for (const f of dossier.findings) if (m.via.includes(f.place)) viaFindings.add(f.id);

  const arrivals = new Map<string, number>();
  for (const m of dossier.moves) {
    const b = majorityBranch(m.people, personBranch) ?? SHARED_BRANCH.id;
    const key = `${b}|${m.to}`;
    arrivals.set(key, Math.min(arrivals.get(key) ?? Infinity, m.year));
  }

  const groups = new Map<string, { branch: string; place: string; era: number; beats: Beat[] }>();
  const addBeat = (branch: string, place: string, beat: Beat) => {
    const era = eraOf(beat.year);
    const key = `${branch}|${place}|${era}`;
    const g = groups.get(key) ?? { branch, place, era, beats: [] };
    g.beats.push(beat);
    groups.set(key, g);
  };
  for (const p of tree.people) {
    if (p.id === tree.subject || !paths.has(p.id)) continue;
    addBeat(personBranch.get(p.id) ?? SHARED_BRANCH.id, p.birth.place, { year: p.birth.year, kind: "birth", person: p });
  }
  for (const f of dossier.findings) {
    if (f.place === "*" || storyMoves.has(f.id) || moveFindings.has(f.id) || viaFindings.has(f.id)) continue;
    const b = majorityBranch(f.people, personBranch);
    if (!b) continue;
    addBeat(b, f.place, { year: f.year, kind: "finding", finding: f });
  }

  const drafts: Draft[] = [];
  for (const g of groups.values()) {
    const beats = g.beats.sort((a, b) => a.year - b.year || (a.kind === "birth" ? -1 : 1));
    const births = beats.filter((b): b is Extract<Beat, { kind: "birth" }> => b.kind === "birth");
    let findings = beats.filter((b): b is Extract<Beat, { kind: "finding" }> => b.kind === "finding");
    const budget = Math.max(1, MAX_LINES - 1 - births.length);
    if (findings.length > budget) {
      const ranked = [...findings].sort((a, b) => Number(LOW_PRIORITY.includes(a.finding.topic)) - Number(LOW_PRIORITY.includes(b.finding.topic)) || a.year - b.year);
      const keep = new Set(ranked.slice(0, budget));
      findings = findings.filter((f) => keep.has(f));
    }
    const kept = beats.filter((b) => b.kind === "birth" || findings.includes(b));
    const years = kept.map((b) => b.year);
    const minYear = Math.min(...years);
    const maxYear = Math.max(...years);
    const arrival = arrivals.get(`${g.branch}|${g.place}`);
    const sortKey = births.length
      ? Math.min(...births.map((b) => b.year))
      : Math.max(minYear, arrival !== undefined ? arrival + 0.5 : -Infinity);
    const topic = TOPIC_PRIORITY.find((t) => findings.some((f) => f.finding.topic === t));
    const name = placeName(g.place);
    const say: string[] = [];
    const facts: Scene["facts"] = [{ text: `#${name}` }];
    for (const b of kept) {
      if (b.kind === "birth") {
        say.push(`${capitalize(kin(b.person))} ${b.person.given} ${yearWithCase(b.year, "loc")} ${withCase(name, "loc")} doğdu.`);
        facts.push({ text: `${b.person.given} · d. ${b.year}, ${name}`, confidence: "belgeli" });
      } else {
        say.push(hedge(b.finding.text, b.finding.confidence, nouns));
        const fallback = b.finding.origin === "aile" ? `Aile anlatısı · ${b.year}` : `${b.year} · ${name}`;
        facts.push({ text: b.finding.chip ?? fallback, world: !!b.finding.date, confidence: b.finding.confidence });
      }
    }
    drafts.push({
      scene: {
        branch: g.branch,
        years: minYear === maxYear ? `${minYear}` : `${minYear} – ${maxYear}`,
        title: topic ? `${TOPIC_TITLE[topic]!}: ${name}` : births.length ? `${withCase(name, "loc")} yeni bir kuşak` : "Gündelik hayat",
        focus: [g.place],
        routes: [],
        facts,
        say,
      },
      era: g.era,
      sortKey,
      minYear,
      maxYear,
      mainPlace: g.place,
      lastPlace: g.place,
    });
  }

  for (const m of dossier.moves) {
    const branch = majorityBranch(m.people, personBranch) ?? SHARED_BRANCH.id;
    const names = m.people.map((id) => people.get(id)).filter((p): p is Person => !!p);
    const say: string[] = [];
    const story = tree.stories.find((s) => s.id === m.storyId);
    if (story) say.push(hedge(story.text, "aile", nouns));
    else {
      const f = dossier.findings.find((x) => x.id === `f-${m.id}`);
      if (f) say.push(hedge(f.text, f.confidence, nouns));
    }
    const via = dossier.findings.filter((f) => m.via.includes(f.place) && Math.abs(f.year - m.year) <= 1);
    for (const f of via) say.push(hedge(f.text, f.confidence, nouns));
    if (m.confidence !== "tahmin") say.push(`${withCase(placeName(m.to), "loc")} yeni bir hayat başladı.`);
    const facts: Scene["facts"] = [
      { text: `#${placeName(m.from)} → ${placeName(m.to)}` },
      ...names.map((p) => ({ text: `${p.given} · ${capitalize(kin(p))}` })),
      ...via.map((f) => ({ text: f.chip ?? f.text, confidence: f.confidence })),
      { text: m.confidence === "tahmin" ? "Yıl tahmini · çıkarım" : "Temsilî güzergâh", confidence: m.confidence },
    ];
    drafts.push({
      scene: {
        branch,
        years: `${m.year}`,
        title: m.sea ? "Bir vapur, bir yolculuk" : m.confidence === "tahmin" ? "Yeni bir şehir" : "Yola çıkış",
        focus: [m.from, ...m.via, m.to],
        routes: [{ move: m.id, from: m.from, to: m.to, sea: m.sea, dotted: m.confidence !== "belgeli" }],
        facts,
        say,
      },
      era: eraOf(m.year),
      sortKey: m.year,
      minYear: m.year,
      maxYear: m.year,
      mainPlace: m.from,
      lastPlace: m.to,
    });
  }

  drafts.sort((a, b) => a.era - b.era || a.sortKey - b.sortKey || a.scene.branch.localeCompare(b.scene.branch));

  const usedWorld = new Set<string>();
  const scenes: Scene[] = [];
  let prev: Draft | undefined;
  for (const [i, d] of drafts.entries()) {
    const s: Scene = { id: `s${String(i + 1).padStart(2, "0")}`, ...d.scene, say: [...d.scene.say], facts: [...d.scene.facts] };
    const newEra = !prev || prev.era !== d.era;
    if (newEra) {
      const eraDrafts = drafts.filter((x) => x.era === d.era);
      const from = Math.min(...eraDrafts.map((x) => x.minYear));
      const to = Math.max(...eraDrafts.map((x) => x.maxYear));
      const era = ERAS[d.era]!;
      s.card = { kick: era.kick, title: era.title, sub: from === to ? `${from}` : `${from} – ${to}` };
    }
    const firstOfBranch = !scenes.some((x) => x.branch === d.scene.branch);
    const place = getPlace(d.mainPlace);
    if (firstOfBranch && place && d.scene.routes.length === 0 && d.scene.branch !== SHARED_BRANCH.id) {
      s.say.unshift(`${d.minYear}, ${place.name}. ${capitalize(place.then)}.`);
      s.title = `Kökler: ${place.name}`;
    }
    if (prev && !newEra && prev.scene.branch !== d.scene.branch) {
      const a = getPlace(prev.lastPlace);
      const b = getPlace(d.mainPlace);
      if (a && b) {
        s.transition = a.id === b.id ? `O sırada, aynı şehirde…` : `O sırada, ${formatKm(haversineKm(a.c, b.c))} km ${direction(a.c, b.c)}, ${withCase(b.name, "loc")}…`;
        s.say.unshift(s.transition);
      }
    }
    const w = world.find((e) => !usedWorld.has(e.id) && e.year >= d.minYear && e.year <= d.maxYear);
    if (w) {
      usedWorld.add(w.id);
      s.facts.push({ text: `${formatDate(w.date)} · ${w.text}`, world: true });
    }
    s.say = s.say.slice(0, MAX_LINES + 1);
    s.facts = s.facts.slice(0, 6);
    scenes.push(s);
    prev = d;
  }

  if (subject) {
    const shares = origins(tree);
    const originLine = shares
      .map((o) => `${shareWords(o.share)} ${withCase(placeName(o.place), "abl")}`)
      .join(", ");
    const allPlaces = dossier.places.map((p) => p.place).filter((id) => !!getPlace(id));
    scenes.push({
      id: `s${String(scenes.length + 1).padStart(2, "0")}`,
      branch: SHARED_BRANCH.id,
      years: `${subject.birth.year} · bugün`,
      title: "Bütün yollar",
      card: { kick: "Son", title: "Bugün", sub: `${subject.birth.year}` },
      focus: allPlaces,
      routes: dossier.moves.map((m) => ({ move: m.id, from: m.from, to: m.to, sea: m.sea, dotted: m.confidence !== "belgeli" })),
      facts: [{ text: "#Köken dağılımı" }, ...shares.map((o) => ({ text: `${placeName(o.place)} · %${Math.round(o.share * 100)}` }))],
      say: [
        `${yearWithCase(subject.birth.year, "loc")} sen, ${subject.given}, ${withCase(placeName(subject.birth.place), "loc")} doğdun.`,
        `Köklerinin ${originLine} geliyor.`,
        `Bu hikâyedeki her cümlenin ne kadar kesin olduğu araştırma dosyasında yazılı.`,
      ],
      all: true,
    });
  }

  return { scenes, branches };
}

export function moveStops(m: Pick<Move, "from" | "to" | "via">): [number, number][] {
  return [m.from, ...m.via, m.to].map((id) => getPlace(id)?.c).filter((c): c is [number, number] => !!c);
}
