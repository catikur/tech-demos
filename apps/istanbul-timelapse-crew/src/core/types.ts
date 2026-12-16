import type { EraId } from "../data/eras";
import type { Agent, CrewPreset, ModelId, Role } from "./roles";

export type TaskKind =
  | "brief"
  | "research"
  | "storyboard"
  | "build"
  | "fabric"
  | "review-build"
  | "coverage"
  | "render"
  | "review-render"
  | "montage"
  | "final-review";

export const TASK_KINDS: readonly TaskKind[] = [
  "brief", "research", "storyboard", "build", "fabric", "review-build", "coverage", "render", "review-render", "montage", "final-review",
];

export type Stage = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;

export const STAGE_LABELS: Record<Stage, string> = {
  0: "Brif",
  1: "Araştırma",
  2: "Storyboard",
  3: "Şehir inşası",
  4: "İnşa QA",
  5: "Render",
  6: "Render QA",
  7: "Montaj",
};

export type TaskStatus = "pending" | "running" | "done" | "objected";

export type Task = {
  id: string;
  seq: number;
  kind: TaskKind;
  role: Role;
  stage: Stage;
  title: string;
  deps: string[];
  era?: EraId;
  landmarkId?: string;
  shotIndex?: number;
  source?: string;
  attempt: number;
  reviewOf?: string;
  spawnedBy?: string;
};

export type ObjectionKind = "anakronizm" | "eksik-yapi" | "geometri" | "isik" | "altyazi" | "konum";

export type Severity = "düşük" | "orta" | "yüksek";

export type Objection = {
  kind: ObjectionKind;
  severity: Severity;
  message: string;
  targetTaskId: string;
  landmarkId?: string;
};

export type CostLine = { model: ModelId; role: Role; inputTokens: number; outputTokens: number; gpuMinutes: number; usd: number };

export type SimEvent =
  | { t: number; type: "assign"; taskId: string; agentId: string; end: number }
  | { t: number; type: "complete"; taskId: string; agentId: string; cost: CostLine }
  | { t: number; type: "objection"; taskId: string; agentId: string; objection: Objection }
  | { t: number; type: "rework"; taskId: string; reworkTaskId: string; reviewTaskId: string }
  | { t: number; type: "spawn"; taskId: string; spawned: string[] }
  | { t: number; type: "override"; taskId: string; agentId: string; note: string };

export type SimEventType = SimEvent["type"];

export type Plan = {
  topic: string;
  seed: string;
  preset: CrewPreset;
  agents: Agent[];
  tasks: Task[];
  omitted: string[];
  shotsPerEra: number;
  note: string | null;
};

export type Credit = { landmarkId: string; builderId: string; reviewerId: string; attempts: number };

export type SimTotals = {
  makespanMinutes: number;
  usd: number;
  usdByModel: Record<ModelId, number>;
  usdByRole: Record<Role, number>;
  tasks: number;
  objections: number;
  reworks: number;
  overrides: number;
  spawnedBuilds: number;
};

export type SimResult = {
  plan: Plan;
  tasks: Task[];
  events: SimEvent[];
  totals: SimTotals;
  credits: Credit[];
  agentBusyMinutes: Record<string, number>;
};
