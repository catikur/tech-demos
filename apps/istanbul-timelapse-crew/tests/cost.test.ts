import { describe, expect, test } from "bun:test";
import { costForTask, formatDuration, formatUsd, priceTokens, REFERENCE_BUILD, sumCosts } from "../src/core/cost";
import { orchestrate } from "../src/core/orchestrator";
import { projectTotals, stateAt } from "../src/core/playback";
import { createRng } from "../src/core/rng";
import { GPU_PER_MINUTE, MODELS } from "../src/core/roles";
import { simulate } from "../src/core/scheduler";

describe("cost model", () => {
  test("prices tokens per million with input/output split", () => {
    expect(priceTokens("opus-5.5", 1_000_000, 0)).toBe(MODELS["opus-5.5"].inputPerMTok);
    expect(priceTokens("opus-5.5", 0, 1_000_000)).toBe(MODELS["opus-5.5"].outputPerMTok);
    expect(priceTokens("gemini-neon", 2_000_000, 500_000)).toBeCloseTo(2 * 1.25 + 0.5 * 10, 9);
  });

  test("only render tasks bill GPU minutes", () => {
    const render = costForTask("render", "render", 300, createRng("r"));
    const build = costForTask("build", "builder", 300, createRng("r"));
    expect(render.gpuMinutes).toBe(300);
    expect(build.gpuMinutes).toBe(0);
    expect(render.usd).toBeGreaterThan(300 * GPU_PER_MINUTE);
    expect(build.model).toBe("opus-5.5");
  });

  test("simulation totals equal the sum of per-task cost lines", () => {
    const r = simulate(orchestrate());
    const lines = r.events.flatMap((e) => (e.type === "complete" ? [e.cost] : []));
    const sum = sumCosts(lines);
    expect(sum.usd).toBeCloseTo(r.totals.usd, 6);
    const byModel = Object.values(r.totals.usdByModel).reduce((a, b) => a + b, 0);
    expect(byModel).toBeCloseTo(r.totals.usd, 6);
  });

  test("default run lands within ±40% of the thread's ~$1,160 reference", () => {
    const r = simulate(orchestrate());
    expect(r.totals.usd).toBeGreaterThan(REFERENCE_BUILD.usd * 0.6);
    expect(r.totals.usd).toBeLessThan(REFERENCE_BUILD.usd * 1.4);
  });

  test("running cost in playback is monotonic and ends at the total", () => {
    const r = simulate(orchestrate(undefined, "galata", "standart"));
    let prev = 0;
    for (let i = 0; i <= 20; i++) {
      const s = stateAt(r, (r.totals.makespanMinutes * i) / 20);
      expect(s.usd).toBeGreaterThanOrEqual(prev);
      prev = s.usd;
    }
    const end = stateAt(r, r.totals.makespanMinutes);
    expect(end.usd).toBeCloseTo(r.totals.usd, 6);
    expect(end.done).toBe(true);
    expect(projectTotals(end).usd).toBeCloseTo(r.totals.usd, 6);
  });

  test("formatters", () => {
    expect(formatUsd(1160)).toBe("$1,160.00");
    expect(formatDuration(80 * 60 + 5)).toBe("80 sa 05 dk");
  });
});

describe("playback feed", () => {
  test("every QA objection that triggered a rework links to its rework task", () => {
    const r = simulate(orchestrate());
    const end = stateAt(r, r.totals.makespanMinutes);
    const objections = end.feed.filter((f) => f.type === "objection");
    const linked = objections.filter((f) => f.type === "objection" && f.reworkTaskId);
    expect(linked.length).toBe(r.totals.reworks);
    expect(linked.length).toBeGreaterThan(0);
  });
});
