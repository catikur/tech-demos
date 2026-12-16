import { describe, expect, test } from "bun:test";
import { orchestrate, RESEARCH_SOURCES, SHOTS_PER_ERA } from "../src/core/orchestrator";
import { CREW_PRESETS } from "../src/core/roles";
import { simulate } from "../src/core/scheduler";
import { ERAS } from "../src/data/eras";
import type { SimEvent } from "../src/core/types";

const SEEDS = ["istanbul-1453", "galata", "sinan-1557", "x", "42"];

describe("orchestrator", () => {
  test("hires the Perplexity-scale crew 1·1·8·36·32 with model labels", () => {
    const plan = orchestrate(undefined, "istanbul-1453", "perplexity");
    const count = (role: string) => plan.agents.filter((a) => a.role === role).length;
    expect([count("producer"), count("storyboard"), count("builder"), count("render"), count("qa")]).toEqual([1, 1, 8, 36, 32]);
    expect(plan.agents.find((a) => a.role === "render")?.model).toBe("gemini-neon");
    expect(plan.agents.find((a) => a.role === "producer")?.model).toBe("fable-5.2");
  });

  test("builds one storyboard per era, research per source and a render per shot", () => {
    const plan = orchestrate();
    expect(plan.tasks.filter((t) => t.kind === "storyboard")).toHaveLength(ERAS.length);
    expect(plan.tasks.filter((t) => t.kind === "research")).toHaveLength(RESEARCH_SOURCES.length);
    expect(plan.tasks.filter((t) => t.kind === "render")).toHaveLength(ERAS.length * SHOTS_PER_ERA);
  });

  test("defaults the topic and flags non-Istanbul topics", () => {
    expect(orchestrate("  ").topic).toBe("İstanbul'un tarihi");
    expect(orchestrate().note).toBeNull();
    expect(orchestrate("Everest").note).not.toBeNull();
  });

  test("all initial deps reference existing tasks (DAG is closed)", () => {
    const plan = orchestrate();
    const ids = new Set(plan.tasks.map((t) => t.id));
    expect(ids.size).toBe(plan.tasks.length);
    for (const t of plan.tasks) for (const d of t.deps) expect(ids.has(d)).toBe(true);
  });
});

describe("scheduler", () => {
  test("is deterministic for the same seed", () => {
    const a = simulate(orchestrate(undefined, "galata", "standart"));
    const b = simulate(orchestrate(undefined, "galata", "standart"));
    expect(JSON.stringify(a.events)).toBe(JSON.stringify(b.events));
    expect(a.totals).toEqual(b.totals);
  });

  test("different seeds produce different runs", () => {
    const a = simulate(orchestrate(undefined, "galata"));
    const b = simulate(orchestrate(undefined, "sinan-1557"));
    expect(a.totals.usd).not.toBe(b.totals.usd);
  });

  for (const seed of SEEDS) {
    test(`completes every task and respects dependencies (seed ${seed})`, () => {
      const r = simulate(orchestrate(undefined, seed, "standart"));
      const completedAt = new Map<string, number>();
      const assignedAt = new Map<string, number>();
      for (const e of r.events) {
        if (e.type === "complete") completedAt.set(e.taskId, e.t);
        if (e.type === "assign") assignedAt.set(e.taskId, e.t);
      }
      for (const task of r.tasks) {
        expect(completedAt.has(task.id)).toBe(true);
        const start = assignedAt.get(task.id) as number;
        for (const d of task.deps) expect(completedAt.get(d) as number).toBeLessThanOrEqual(start);
      }
    });
  }

  test("an agent never works on two tasks at once and only takes tasks of its role", () => {
    const r = simulate(orchestrate(undefined, "istanbul-1453", "perplexity"));
    const roleOf = new Map(r.plan.agents.map((a) => [a.id, a.role]));
    const taskRole = new Map(r.tasks.map((t) => [t.id, t.role]));
    const current = new Map<string, string | null>();
    for (const e of r.events) {
      if (e.type === "assign") {
        expect(current.get(e.agentId) ?? null).toBeNull();
        expect(taskRole.get(e.taskId)).toBe(roleOf.get(e.agentId));
        current.set(e.agentId, e.taskId);
      }
      if (e.type === "complete") {
        expect(current.get(e.agentId)).toBe(e.taskId);
        current.set(e.agentId, null);
      }
    }
  });

  test("events are sorted by simulated time", () => {
    const r = simulate(orchestrate());
    for (let i = 1; i < r.events.length; i++) expect(r.events[i].t).toBeGreaterThanOrEqual(r.events[i - 1].t);
  });

  test("a bigger crew finishes faster for the same work and cost", () => {
    const mini = simulate(orchestrate(undefined, "istanbul-1453", "mini"));
    const big = simulate(orchestrate(undefined, "istanbul-1453", "perplexity"));
    expect(big.totals.makespanMinutes).toBeLessThan(mini.totals.makespanMinutes);
    expect(big.totals.usd).toBeCloseTo(mini.totals.usd, 6);
  });

  test("Perplexity-scale default run lands in the ~80 hour ballpark", () => {
    const r = simulate(orchestrate());
    const hours = r.totals.makespanMinutes / 60;
    expect(hours).toBeGreaterThan(50);
    expect(hours).toBeLessThan(110);
  });

  test("montage is the last producer task and starts after every render review", () => {
    const r = simulate(orchestrate());
    const events: SimEvent[] = r.events;
    const montageStart = events.find((e) => e.type === "assign" && e.taskId.startsWith("montage"))?.t as number;
    const reviewEnds = events.filter((e) => e.type === "complete" && e.taskId.startsWith("review-render")).map((e) => e.t);
    expect(Math.max(...reviewEnds)).toBeLessThanOrEqual(montageStart);
    expect(CREW_PRESETS.perplexity.counts.producer).toBe(1);
  });
});
