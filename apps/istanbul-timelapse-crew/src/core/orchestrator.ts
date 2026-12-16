import { ERAS, type EraId } from "../data/eras";
import { LANDMARKS, type Landmark } from "../data/gazetteer";
import { createRng } from "./rng";
import { CREW_PRESETS, hireCrew, type CrewPresetId, type Role } from "./roles";
import type { Plan, Stage, Task, TaskKind } from "./types";

export const DEFAULT_TOPIC = "İstanbul'un tarihi";
export const DEFAULT_SEED = "istanbul-1453";
export const SHOTS_PER_ERA = 9;
/** Chance the storyboard artist forgets an "easy to miss" landmark (the thread's top complaint). */
export const OMIT_CHANCE = 0.65;

export const RESEARCH_SOURCES = [
  "Uydu görüntüleri",
  "Yükseklik verisi (DEM)",
  "OpenStreetMap görünümleri",
  "Malzemeler (Poly Haven / ambientCG)",
  "Kamu malı görseller",
] as const;

export const KIND_META: Record<TaskKind, { role: Role; stage: Stage }> = {
  brief: { role: "producer", stage: 0 },
  research: { role: "builder", stage: 1 },
  storyboard: { role: "storyboard", stage: 2 },
  build: { role: "builder", stage: 3 },
  fabric: { role: "builder", stage: 3 },
  "review-build": { role: "qa", stage: 4 },
  coverage: { role: "qa", stage: 4 },
  render: { role: "render", stage: 5 },
  "review-render": { role: "qa", stage: 6 },
  montage: { role: "producer", stage: 7 },
  "final-review": { role: "qa", stage: 7 },
};

export class TaskFactory {
  private seq = 0;
  constructor(public readonly tasks: Task[] = []) {
    this.seq = tasks.length;
  }

  add(kind: TaskKind, id: string, title: string, deps: string[], extra: Partial<Task> = {}): Task {
    const meta = KIND_META[kind];
    const task: Task = { id, seq: this.seq++, kind, role: meta.role, stage: meta.stage, title, deps, attempt: 1, ...extra };
    this.tasks.push(task);
    return task;
  }
}

export function landmarksForEra(era: EraId, landmarks: Landmark[] = LANDMARKS): Landmark[] {
  return landmarks.filter((l) => l.era === era);
}

export function buildTaskTitle(l: Landmark): string {
  return `İnşa: ${l.nameTr}`;
}

export function reviewTitle(target: Task): string {
  const base = target.title.replace(/^(İnşa|Render|Rework #\d+): /, "");
  return `QA: ${base}`;
}

export function orchestrate(topic: string = DEFAULT_TOPIC, seed: string = DEFAULT_SEED, presetId: CrewPresetId = "perplexity"): Plan {
  const preset = CREW_PRESETS[presetId];
  const agents = hireCrew(preset);
  const rng = createRng(seed);
  const f = new TaskFactory();
  const cleanTopic = topic.trim() || DEFAULT_TOPIC;

  const brief = f.add("brief", "brief", `Brif: "${cleanTopic}"`, []);
  const research = RESEARCH_SOURCES.map((source, i) =>
    f.add("research", `research-${i + 1}`, `Araştırma: ${source}`, [brief.id], { source }),
  );

  const omitted: string[] = [];
  for (const era of ERAS) {
    const board = f.add("storyboard", `storyboard-${era.id}`, `Storyboard: ${era.name}`, research.map((r) => r.id), { era: era.id });
    const reviews: string[] = [];

    const fabric = f.add("fabric", `fabric-${era.id}`, `İnşa: Kentsel doku (${era.cityName})`, [board.id], { era: era.id });
    reviews.push(f.add("review-build", `review-${fabric.id}`, reviewTitle(fabric), [fabric.id], { era: era.id, reviewOf: fabric.id }).id);

    for (const l of landmarksForEra(era.id)) {
      if (l.easyToMiss && rng.fork(`omit:${l.id}`).chance(OMIT_CHANCE)) {
        omitted.push(l.id);
        continue;
      }
      const build = f.add("build", `build-${l.id}`, buildTaskTitle(l), [board.id], { era: era.id, landmarkId: l.id });
      reviews.push(
        f.add("review-build", `review-${build.id}`, reviewTitle(build), [build.id], { era: era.id, landmarkId: l.id, reviewOf: build.id }).id,
      );
    }

    const coverage = f.add("coverage", `coverage-${era.id}`, `Yerel tarihçi kapsam denetimi: ${era.name}`, reviews, { era: era.id });

    for (let s = 0; s < SHOTS_PER_ERA; s++) {
      const n = String(s + 1).padStart(2, "0");
      const render = f.add("render", `render-${era.id}-${n}`, `Render: ${era.cityName} plan ${n}`, [coverage.id], { era: era.id, shotIndex: s });
      f.add("review-render", `review-${render.id}`, reviewTitle(render), [render.id], { era: era.id, shotIndex: s, reviewOf: render.id });
    }
  }

  const renderReviews = f.tasks.filter((t) => t.kind === "review-render").map((t) => t.id);
  const montage = f.add("montage", "montage", "Montaj: timelapse + altyazılar", renderReviews);
  f.add("final-review", "final-review", "QA: Final izleme (altyazı ve adlandırma)", [montage.id], { reviewOf: montage.id });

  const note = /stanbul|konstantinopolis|byzantion|bizans/i.test(cleanTopic)
    ? null
    : "Bu demo yalnızca paketlenmiş İstanbul verisini içerir; konu başlığı etikete yansır, film yine İstanbul'dur.";

  return { topic: cleanTopic, seed, preset, agents, tasks: f.tasks, omitted, shotsPerEra: SHOTS_PER_ERA, note };
}
