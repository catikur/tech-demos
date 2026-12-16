import { describe, expect, test } from "bun:test";
import { orchestrate, TaskFactory } from "../src/core/orchestrator";
import { auditCoverage, createRework, MAX_ATTEMPTS, objectionProbability, reviewArtifact } from "../src/core/qa";
import { createRng } from "../src/core/rng";
import { simulate } from "../src/core/scheduler";
import type { Task } from "../src/core/types";
import { LANDMARKS } from "../src/data/gazetteer";

const SEEDS = ["istanbul-1453", "galata", "sinan-1557", "x", "42", "byzantion", "marmaray"];

function fakeTask(extra: Partial<Task>): Task {
  return { id: "build-hagia-sophia", seq: 0, kind: "build", role: "builder", stage: 3, title: "İnşa: Ayasofya", deps: [], attempt: 1, ...extra };
}

describe("QA loop", () => {
  test("objection probability decays with each rework", () => {
    const p1 = objectionProbability(fakeTask({ attempt: 1 }));
    const p2 = objectionProbability(fakeTask({ attempt: 2 }));
    const p3 = objectionProbability(fakeTask({ attempt: 3 }));
    expect(p1).toBeGreaterThan(p2);
    expect(p2).toBeGreaterThan(p3);
    expect(objectionProbability(fakeTask({ kind: "research", role: "builder" }))).toBe(0);
  });

  test("never objects past the attempt cap; the producer overrides instead", () => {
    const target = fakeTask({ attempt: MAX_ATTEMPTS });
    for (let i = 0; i < 200; i++) {
      const outcome = reviewArtifact(target, createRng(`cap-${i}`));
      expect(outcome.verdict).not.toBe("objection");
    }
  });

  test("objections carry Turkish messages and reference the target", () => {
    const target = fakeTask({ era: "konstantinopolis", landmarkId: "hagia-sophia" });
    let found = false;
    for (let i = 0; i < 100 && !found; i++) {
      const outcome = reviewArtifact(target, createRng(`msg-${i}`));
      if (outcome.verdict === "objection") {
        found = true;
        expect(outcome.objection.targetTaskId).toBe(target.id);
        expect(outcome.objection.message).toContain("Ayasofya");
      }
    }
    expect(found).toBe(true);
  });

  test("createRework produces a new attempt and a matching re-review", () => {
    const f = new TaskFactory();
    const build = f.add("build", "build-hagia-sophia", "İnşa: Ayasofya", [], { landmarkId: "hagia-sophia" });
    const review = f.add("review-build", "review-build-hagia-sophia", "QA: Ayasofya", [build.id], { reviewOf: build.id });
    const next = createRework(f, build, review);
    expect(next.rework.attempt).toBe(2);
    expect(next.rework.id).toBe("build-hagia-sophia~2");
    expect(next.review.reviewOf).toBe(next.rework.id);
    expect(next.review.deps).toEqual([next.rework.id]);
    expect(next.rework.title).toBe("Rework #1: Ayasofya");
  });

  test("coverage audit lists only missing landmarks of the given era", () => {
    const osmanli = LANDMARKS.filter((l) => l.era === "osmanli");
    const built = new Set(osmanli.filter((l) => l.id !== "grand-bazaar").map((l) => l.id));
    expect(auditCoverage("osmanli", built).map((l) => l.id)).toEqual(["grand-bazaar"]);
    expect(auditCoverage("osmanli", new Set(osmanli.map((l) => l.id)))).toEqual([]);
  });

  test("default seed reproduces the thread: Grand Bazaar and Eurasia Tunnel are forgotten, then caught", () => {
    const r = simulate(orchestrate());
    expect(r.plan.omitted).toContain("grand-bazaar");
    expect(r.plan.omitted).toContain("eurasia-tunnel");
    const caught = r.events.filter((e) => e.type === "objection" && e.objection.kind === "eksik-yapi").map((e) => (e.type === "objection" ? e.objection.landmarkId : ""));
    expect(caught).toContain("grand-bazaar");
    expect(caught).toContain("eurasia-tunnel");
  });

  for (const seed of SEEDS) {
    test(`final film credits every gazetteer landmark (seed ${seed})`, () => {
      const r = simulate(orchestrate(undefined, seed, "standart"));
      const credited = new Set(r.credits.map((c) => c.landmarkId));
      for (const l of LANDMARKS) expect(credited.has(l.id)).toBe(true);
      expect(r.totals.spawnedBuilds).toBe(r.plan.omitted.length);
    });
  }

  test("rework chains never exceed the attempt cap", () => {
    for (const seed of SEEDS) {
      const r = simulate(orchestrate(undefined, seed, "mini"));
      for (const t of r.tasks) expect(t.attempt).toBeLessThanOrEqual(MAX_ATTEMPTS);
      expect(r.totals.reworks).toBe(r.events.filter((e) => e.type === "rework").length);
    }
  });
});
