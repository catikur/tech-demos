import { getPlace } from "../data/gazetteer.ts";
import type { Branch, FamilyTree, Person } from "./types.ts";

export interface TreeIssue {
  level: "hata" | "uyari";
  personId?: string;
  message: string;
}

export function fullName(p: Person): string {
  return `${p.given} ${p.surname}`.trim();
}

export function indexPeople(tree: FamilyTree): Map<string, Person> {
  return new Map(tree.people.map((p) => [p.id, p]));
}

export function placeName(id: string): string {
  return getPlace(id)?.name ?? id;
}

export function validateTree(tree: FamilyTree): TreeIssue[] {
  const issues: TreeIssue[] = [];
  const seen = new Set<string>();
  for (const p of tree.people) {
    if (seen.has(p.id)) issues.push({ level: "hata", personId: p.id, message: `Aynı kimlik iki kez kullanılmış: ${p.id}` });
    seen.add(p.id);
  }
  const people = indexPeople(tree);
  if (!people.has(tree.subject)) issues.push({ level: "hata", message: "Hikâyenin öznesi (kendisi) ağaçta yok." });

  for (const p of tree.people) {
    if (!p.given.trim()) issues.push({ level: "hata", personId: p.id, message: "Ad boş bırakılmış." });
    if (!Number.isFinite(p.birth.year) || p.birth.year < 1700 || p.birth.year > 2026)
      issues.push({ level: "hata", personId: p.id, message: `${fullName(p)}: doğum yılı 1700–2026 arasında olmalı.` });
    if (p.death && p.death.year < p.birth.year)
      issues.push({ level: "hata", personId: p.id, message: `${fullName(p)}: ölüm yılı doğumdan önce.` });
    if (!getPlace(p.birth.place))
      issues.push({ level: "uyari", personId: p.id, message: `${fullName(p)}: "${p.birth.place}" yer sözlüğünde yok; haritada gösterilemez.` });
    for (const [role, id, sex] of [
      ["baba", p.father, "E"],
      ["anne", p.mother, "K"],
    ] as const) {
      if (!id) continue;
      const parent = people.get(id);
      if (!parent) {
        issues.push({ level: "hata", personId: p.id, message: `${fullName(p)}: ${role} kaydı bulunamadı (${id}).` });
        continue;
      }
      if (parent.sex !== sex) issues.push({ level: "uyari", personId: p.id, message: `${fullName(p)}: ${role} olarak seçilen kişinin cinsiyeti uyuşmuyor.` });
      if (p.birth.year - parent.birth.year < 13)
        issues.push({ level: "hata", personId: p.id, message: `${fullName(p)}: ${role} (${fullName(parent)}) en az 13 yaş büyük olmalı.` });
    }
  }

  const visiting = new Set<string>();
  const done = new Set<string>();
  const visit = (id: string): boolean => {
    if (done.has(id)) return false;
    if (visiting.has(id)) return true;
    visiting.add(id);
    const p = people.get(id);
    const cyc = !!p && [p.father, p.mother].some((x) => !!x && people.has(x) && visit(x));
    visiting.delete(id);
    done.add(id);
    return cyc;
  };
  if (tree.people.some((p) => visit(p.id))) issues.push({ level: "hata", message: "Soy ağacında döngü var (bir kişi kendi atası olamaz)." });
  return issues;
}

/** Ancestor path from the subject: "" for the subject, "F" father, "FM" father's mother… */
export function ancestorPaths(tree: FamilyTree): Map<string, string> {
  const people = indexPeople(tree);
  const paths = new Map<string, string>();
  const walk = (id: string, path: string, depth: number) => {
    if (depth > 12 || paths.has(id)) return;
    const p = people.get(id);
    if (!p) return;
    paths.set(id, path);
    if (p.father) walk(p.father, path + "F", depth + 1);
    if (p.mother) walk(p.mother, path + "M", depth + 1);
  };
  walk(tree.subject, "", 0);
  return paths;
}

export function generations(tree: FamilyTree): Map<string, number> {
  const out = new Map<string, number>();
  for (const [id, path] of ancestorPaths(tree)) out.set(id, path.length);
  return out;
}

/** e-Devlet style relation label: "Babasının Annesi". */
export function formalRelation(path: string): string {
  if (!path) return "Kendisi";
  const parts = [...path].map((c, i) => {
    const last = i === path.length - 1;
    if (c === "F") return last ? "Babası" : "Babasının";
    return last ? "Annesi" : "Annesinin";
  });
  return parts.join(" ");
}

/** How a family says it in second person: "baban", "babaannen", "büyük deden". */
export function kinship(path: string, sex: Person["sex"]): string {
  switch (path) {
    case "":
      return "sen";
    case "F":
      return "baban";
    case "M":
      return "annen";
    case "FF":
    case "MF":
      return "deden";
    case "FM":
      return "babaannen";
    case "MM":
      return "anneannen";
  }
  const greats = path.length - 2;
  const prefix = Array.from({ length: greats }, () => "büyük").join(" ");
  return `${prefix} ${sex === "E" ? "deden" : "annen"}`;
}

const SIDE_LABEL: Record<string, string> = {
  FF: "Baba tarafı",
  FM: "Babaanne tarafı",
  MF: "Anne tarafı",
  MM: "Anneanne tarafı",
};

const BRANCH_COLORS = ["#c0552f", "#2a7f8f", "#7a5aa6", "#a08a1f"];
export const SHARED_BRANCH: Branch = { id: "ortak", label: "Ortak · bugüne", color: "#3d3d3d", rootPlace: "" };

/**
 * One lineage per grandparent slot, named after the earliest known ancestor's
 * birthplace. Slots rooted in the same place merge (e.g. both maternal lines from Kars).
 */
export function computeBranches(tree: FamilyTree): { branches: Branch[]; personBranch: Map<string, string> } {
  const paths = ancestorPaths(tree);
  const people = indexPeople(tree);
  const branches: Branch[] = [];
  const slotBranch = new Map<string, string>();
  for (const slot of ["FF", "FM", "MF", "MM"]) {
    const members = [...paths].filter(([, p]) => p.startsWith(slot));
    if (!members.length) continue;
    const earliest = members
      .map(([id]) => people.get(id)!)
      .sort((a, b) => a.birth.year - b.birth.year || (paths.get(b.id)!.length - paths.get(a.id)!.length))[0]!;
    const root = earliest.birth.place;
    const sameSide = branches.find((b) => b.rootPlace === root && b.id.startsWith(slot[0]!));
    if (sameSide) {
      slotBranch.set(slot, sameSide.id);
      continue;
    }
    const id = `${slot}-${root}`;
    branches.push({ id, label: `${SIDE_LABEL[slot]} · ${placeName(root)}`, color: BRANCH_COLORS[branches.length % BRANCH_COLORS.length]!, rootPlace: root });
    slotBranch.set(slot, id);
  }
  const personBranch = new Map<string, string>();
  for (const [id, path] of paths) {
    personBranch.set(id, path.length >= 2 ? (slotBranch.get(path.slice(0, 2)) ?? SHARED_BRANCH.id) : SHARED_BRANCH.id);
  }
  return { branches: [...branches, SHARED_BRANCH], personBranch };
}

/**
 * Ancestry share by birthplace. Each person is half father, half mother; where a
 * parent is unknown, that half is credited to the person's own birthplace.
 */
export function origins(tree: FamilyTree): { place: string; share: number }[] {
  const people = indexPeople(tree);
  const memo = new Map<string, Map<string, number>>();
  const compute = (id: string, depth: number): Map<string, number> => {
    const cached = memo.get(id);
    if (cached) return cached;
    const p = people.get(id);
    const out = new Map<string, number>();
    if (!p) return out;
    const add = (m: Map<string, number>, w: number) => {
      for (const [k, v] of m) out.set(k, (out.get(k) ?? 0) + v * w);
    };
    const own = new Map([[p.birth.place, 1]]);
    for (const parentId of [p.father, p.mother]) {
      add(parentId && people.has(parentId) && depth < 12 ? compute(parentId, depth + 1) : own, 0.5);
    }
    memo.set(id, out);
    return out;
  };
  return [...compute(tree.subject, 0)]
    .map(([place, share]) => ({ place, share }))
    .sort((a, b) => b.share - a.share || a.place.localeCompare(b.place));
}

export function properNouns(tree: FamilyTree, placeNames: string[]): Set<string> {
  const s = new Set<string>(placeNames);
  for (const p of tree.people) {
    s.add(p.given);
    s.add(p.surname);
  }
  return s;
}
