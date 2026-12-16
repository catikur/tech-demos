import { GPU_PER_MINUTE, MODELS, ROLE_INFO, type ModelId, type Role } from "./roles";
import type { Rng } from "./rng";
import type { CostLine, TaskKind } from "./types";

/** Base token budget per task kind, in thousands of tokens. */
export const TOKEN_BUDGET: Record<TaskKind, { inK: number; outK: number }> = {
  brief: { inK: 180, outK: 30 },
  research: { inK: 520, outK: 60 },
  storyboard: { inK: 700, outK: 110 },
  build: { inK: 820, outK: 140 },
  fabric: { inK: 1300, outK: 220 },
  "review-build": { inK: 260, outK: 18 },
  coverage: { inK: 340, outK: 24 },
  render: { inK: 220, outK: 30 },
  "review-render": { inK: 240, outK: 14 },
  montage: { inK: 900, outK: 120 },
  "final-review": { inK: 420, outK: 30 },
};

/** Reference point quoted in the thread for a similar Everest build. */
export const REFERENCE_BUILD = { label: "Benzer Everest yapımı (iddia)", usd: 1160 };

export function priceTokens(model: ModelId, inputTokens: number, outputTokens: number): number {
  const p = MODELS[model];
  return (inputTokens / 1e6) * p.inputPerMTok + (outputTokens / 1e6) * p.outputPerMTok;
}

export function costForTask(kind: TaskKind, role: Role, durationMinutes: number, rng: Rng): CostLine {
  const model = ROLE_INFO[role].model;
  const budget = TOKEN_BUDGET[kind];
  const jitter = rng.range(0.8, 1.25);
  const inputTokens = Math.round(budget.inK * 1000 * jitter);
  const outputTokens = Math.round(budget.outK * 1000 * jitter);
  const gpuMinutes = kind === "render" ? Math.round(durationMinutes) : 0;
  const usd = priceTokens(model, inputTokens, outputTokens) + gpuMinutes * GPU_PER_MINUTE;
  return { model, role, inputTokens, outputTokens, gpuMinutes, usd };
}

export function emptyByModel(): Record<ModelId, number> {
  return { "fable-5.2": 0, "opus-5.5": 0, "gemini-neon": 0 };
}

export function emptyByRole(): Record<Role, number> {
  return { producer: 0, storyboard: 0, builder: 0, render: 0, qa: 0 };
}

export function sumCosts(lines: CostLine[]) {
  const byModel = emptyByModel();
  const byRole = emptyByRole();
  let usd = 0;
  for (const l of lines) {
    usd += l.usd;
    byModel[l.model] += l.usd;
    byRole[l.role] += l.usd;
  }
  return { usd, byModel, byRole };
}

export function formatUsd(usd: number): string {
  return `$${usd.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = Math.floor(minutes % 60);
  return `${h} sa ${String(m).padStart(2, "0")} dk`;
}
