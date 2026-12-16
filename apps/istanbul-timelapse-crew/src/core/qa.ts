import { eraForYear, ERAS, type EraId } from "../data/eras";
import { LANDMARKS, landmarkById, type Landmark } from "../data/gazetteer";
import { buildTaskTitle, reviewTitle, type TaskFactory } from "./orchestrator";
import type { Rng } from "./rng";
import type { Objection, ObjectionKind, Severity, Task, TaskKind } from "./types";

/** Original attempt + 2 reworks; after that the producer signs off with a note. */
export const MAX_ATTEMPTS = 3;

export const OBJECTION_RATE: Partial<Record<TaskKind, number>> = {
  build: 0.3,
  fabric: 0.35,
  render: 0.2,
  montage: 0.55,
};

/** Each rework makes a repeat objection less likely. */
export const REWORK_DECAY = 0.45;

export const OBJECTION_LABELS: Record<ObjectionKind, string> = {
  anakronizm: "Anakronizm",
  "eksik-yapi": "Eksik yapı",
  geometri: "Geometri",
  isik: "Işık / render",
  altyazi: "Altyazı / adlandırma",
  konum: "Konum",
};

export function objectionProbability(target: Task): number {
  const base = OBJECTION_RATE[target.kind] ?? 0;
  return base * Math.pow(REWORK_DECAY, target.attempt - 1);
}

type Template = { kind: ObjectionKind; severity: Severity; text: (ctx: Ctx) => string };
type Ctx = { name: string; era: string; city: string; shot: string };

const BUILD_TEMPLATES: Template[] = [
  { kind: "anakronizm", severity: "yüksek", text: (c) => `${c.name}: ${c.era} dönemi için çelik kiriş ve cam cephe kullanılmış.` },
  { kind: "geometri", severity: "orta", text: (c) => `${c.name}: kubbe yükseklik/çap oranı kaynak fotoğraflarla uyuşmuyor.` },
  { kind: "konum", severity: "orta", text: (c) => `${c.name}: OSM konumundan ~140 m sapma, kıyı çizgisine taşmış.` },
  { kind: "geometri", severity: "düşük", text: (c) => `${c.name}: ölçek komşu yapılara göre 1,4 kat büyük.` },
];

const FABRIC_TEMPLATES: Template[] = [
  { kind: "anakronizm", severity: "orta", text: (c) => `${c.city} dokusunda erken dönem için fazla yüksek bloklar var.` },
  { kind: "konum", severity: "düşük", text: (c) => `${c.city}: yapı adası Haliç'in suyuna taşmış.` },
];

const RENDER_TEMPLATES: Template[] = [
  { kind: "isik", severity: "orta", text: (c) => `${c.shot}: gün batımı sahnesinde gölge yönü tersine dönmüş.` },
  { kind: "isik", severity: "düşük", text: (c) => `${c.shot}: 812–840. kareler arasında titreme var.` },
  { kind: "geometri", severity: "orta", text: (c) => `${c.shot}: kamera Boğaz yüzeyinin altına dalıyor.` },
];

const MONTAGE_TEMPLATES: Template[] = [
  { kind: "altyazi", severity: "yüksek", text: () => `Altyazı: 330–1453 arası için "İstanbul" değil "Konstantinopolis" yazılmalı.` },
  { kind: "altyazi", severity: "orta", text: () => `Altyazı: "BCE" yerine Türkçe "MÖ" kullanılmalı.` },
  { kind: "altyazi", severity: "düşük", text: () => `Altyazı: nüfus 15,7 milyon olarak güncellenmeli.` },
];

function templatesFor(kind: TaskKind): Template[] {
  switch (kind) {
    case "build":
      return BUILD_TEMPLATES;
    case "fabric":
      return FABRIC_TEMPLATES;
    case "render":
      return RENDER_TEMPLATES;
    case "montage":
      return MONTAGE_TEMPLATES;
    case "brief":
    case "research":
    case "storyboard":
    case "review-build":
    case "coverage":
    case "review-render":
    case "final-review":
      return [];
    default: {
      const unreachable: never = kind;
      throw new Error(`Unhandled task kind ${unreachable}`);
    }
  }
}

function ctxFor(target: Task): Ctx {
  const era = ERAS.find((e) => e.id === target.era) ?? eraForYear(2026);
  const lm = target.landmarkId ? landmarkById(target.landmarkId) : undefined;
  const shot = target.shotIndex !== undefined ? `${era.cityName} plan ${String(target.shotIndex + 1).padStart(2, "0")}` : target.title;
  return { name: lm?.nameTr ?? target.title, era: era.name, city: era.cityName, shot };
}

export type ReviewOutcome =
  | { verdict: "pass" }
  | { verdict: "objection"; objection: Objection }
  | { verdict: "override"; note: string };

export function reviewArtifact(target: Task, rng: Rng): ReviewOutcome {
  const objects = rng.chance(objectionProbability(target));
  if (!objects) return { verdict: "pass" };
  if (target.attempt >= MAX_ATTEMPTS) {
    return { verdict: "override", note: `${target.title}: ${MAX_ATTEMPTS}. denemeden sonra yapımcı küçük kusurla onayladı.` };
  }
  const t = rng.pick(templatesFor(target.kind));
  return {
    verdict: "objection",
    objection: { kind: t.kind, severity: t.severity, message: t.text(ctxFor(target)), targetTaskId: target.id, landmarkId: target.landmarkId },
  };
}

/** Local-historian lens: compare built landmarks of an era against the gazetteer. */
export function auditCoverage(era: EraId, builtLandmarkIds: Set<string>, landmarks: Landmark[] = LANDMARKS): Landmark[] {
  return landmarks.filter((l) => l.era === era && !builtLandmarkIds.has(l.id));
}

export function coverageObjection(l: Landmark, coverageTaskId: string): Objection {
  const message =
    l.kind === "offmap"
      ? `${l.nameTr} hiç anılmamış; kadraj dışında olsa da ok ve altyazıyla gösterilmeli.`
      : `${l.nameTr} filmde yok — İstanbullu izleyici bunu ilk bakışta fark eder.`;
  return { kind: "eksik-yapi", severity: "yüksek", message, targetTaskId: coverageTaskId, landmarkId: l.id };
}

export function createRework(f: TaskFactory, target: Task, review: Task): { rework: Task; review: Task } {
  const attempt = target.attempt + 1;
  const base = target.title.replace(/^(İnşa|Render|Montaj|Rework #\d+): /, "");
  const rework = f.add(target.kind, `${target.id.replace(/~\d+$/, "")}~${attempt}`, `Rework #${attempt - 1}: ${base}`, [], {
    era: target.era,
    landmarkId: target.landmarkId,
    shotIndex: target.shotIndex,
    attempt,
  });
  const nextReview = f.add(review.kind, `${review.id.replace(/~\d+$/, "")}~${attempt}`, reviewTitle(rework), [rework.id], {
    era: review.era,
    landmarkId: review.landmarkId,
    shotIndex: review.shotIndex,
    reviewOf: rework.id,
    attempt,
  });
  return { rework, review: nextReview };
}

export function spawnMissingBuild(f: TaskFactory, l: Landmark, coverage: Task): { build: Task; review: Task } {
  const build = f.add("build", `build-${l.id}`, buildTaskTitle(l), [], { era: l.era, landmarkId: l.id, spawnedBy: coverage.id });
  const review = f.add("review-build", `review-${build.id}`, reviewTitle(build), [build.id], {
    era: l.era,
    landmarkId: l.id,
    reviewOf: build.id,
    spawnedBy: coverage.id,
  });
  return { build, review };
}
