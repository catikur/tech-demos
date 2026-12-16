import { landmarkById } from "../data/gazetteer";
import { costForTask, emptyByModel, emptyByRole } from "./cost";
import { TaskFactory } from "./orchestrator";
import { auditCoverage, coverageObjection, createRework, reviewArtifact, spawnMissingBuild } from "./qa";
import { createRng, type Rng } from "./rng";
import type { Agent } from "./roles";
import type { CostLine, Credit, Plan, SimEvent, SimResult, Task, TaskKind, TaskStatus } from "./types";

/** Base simulated duration per task kind, in minutes. */
export const BASE_MINUTES: Record<TaskKind, number> = {
  brief: 75,
  research: 210,
  storyboard: 300,
  build: 260,
  fabric: 420,
  "review-build": 55,
  coverage: 45,
  render: 330,
  "review-render": 40,
  montage: 240,
  "final-review": 70,
};

const KIND_COMPLEXITY: Partial<Record<string, number>> = {
  dome: 1.35,
  wall: 1.25,
  palace: 1.3,
  bazaar: 1.2,
  suspension: 1.2,
  offmap: 0.4,
};

export function taskDuration(task: Task, rng: Rng): number {
  let minutes = BASE_MINUTES[task.kind] * rng.range(0.75, 1.3);
  if (task.landmarkId && (task.kind === "build" || task.kind === "review-build")) {
    const lm = landmarkById(task.landmarkId);
    if (lm) minutes *= (KIND_COMPLEXITY[lm.kind] ?? 1) * Math.max(0.8, Math.min(1.4, lm.scale));
  }
  if (task.attempt > 1) minutes *= 0.6;
  return Math.round(minutes);
}

type Running = { task: Task; agent: Agent; end: number };

export function simulate(plan: Plan): SimResult {
  const rng = createRng(plan.seed);
  const tasks: Task[] = plan.tasks.map((t) => ({ ...t, deps: [...t.deps] }));
  const factory = new TaskFactory(tasks);
  const status = new Map<string, TaskStatus>(tasks.map((t) => [t.id, "pending"]));
  const byId = new Map<string, Task>(tasks.map((t) => [t.id, t]));
  const events: SimEvent[] = [];
  const costs: CostLine[] = [];
  const busy = new Map<string, Running>();
  const busyMinutes: Record<string, number> = Object.fromEntries(plan.agents.map((a) => [a.id, 0]));
  const doneBy = new Map<string, string>();
  const acceptedBuilds = new Map<string, { buildTaskId: string; reviewTaskId: string }>();
  let objections = 0;
  let reworks = 0;
  let overrides = 0;
  let spawnedBuilds = 0;
  let t = 0;

  const register = (task: Task) => {
    byId.set(task.id, task);
    status.set(task.id, "pending");
  };

  const replaceDep = (oldId: string, newId: string) => {
    for (const task of tasks) {
      if (status.get(task.id) !== "pending") continue;
      task.deps = task.deps.map((d) => (d === oldId ? newId : d));
    }
  };

  const isReady = (task: Task) => status.get(task.id) === "pending" && task.deps.every((d) => status.get(d) === "done");

  const assignReady = () => {
    const ready = tasks.filter(isReady).sort((a, b) => a.stage - b.stage || a.seq - b.seq);
    for (const task of ready) {
      const idle = plan.agents
        .filter((a) => a.role === task.role && !busy.has(a.id))
        .sort((a, b) => busyMinutes[a.id] - busyMinutes[b.id] || a.index - b.index);
      const agent = idle[0];
      if (!agent) continue;
      const duration = taskDuration(task, rng.fork(`dur:${task.id}`));
      const end = t + duration;
      busy.set(agent.id, { task, agent, end });
      status.set(task.id, "running");
      events.push({ t, type: "assign", taskId: task.id, agentId: agent.id, end });
    }
  };

  const complete = (run: Running) => {
    const { task, agent } = run;
    const startEvent = events.findLast((e) => e.type === "assign" && e.taskId === task.id);
    const duration = startEvent ? run.end - startEvent.t : 0;
    busy.delete(agent.id);
    busyMinutes[agent.id] += duration;
    doneBy.set(task.id, agent.id);
    const cost = costForTask(task.kind, task.role, duration, rng.fork(`cost:${task.id}`));
    costs.push(cost);
    events.push({ t, type: "complete", taskId: task.id, agentId: agent.id, cost });

    if (task.reviewOf) {
      const target = byId.get(task.reviewOf) as Task;
      const outcome = reviewArtifact(target, rng.fork(`qa:${task.id}`));
      switch (outcome.verdict) {
        case "pass":
          status.set(task.id, "done");
          break;
        case "override":
          overrides++;
          status.set(task.id, "done");
          events.push({ t, type: "override", taskId: task.id, agentId: agent.id, note: outcome.note });
          break;
        case "objection": {
          objections++;
          reworks++;
          status.set(task.id, "objected");
          events.push({ t, type: "objection", taskId: task.id, agentId: agent.id, objection: outcome.objection });
          const next = createRework(factory, target, task);
          register(next.rework);
          register(next.review);
          replaceDep(task.id, next.review.id);
          events.push({ t, type: "rework", taskId: task.id, reworkTaskId: next.rework.id, reviewTaskId: next.review.id });
          break;
        }
        default: {
          const unreachable: never = outcome;
          throw new Error(`Unhandled outcome ${JSON.stringify(unreachable)}`);
        }
      }
      if (status.get(task.id) === "done" && target.landmarkId && (target.kind === "build")) {
        acceptedBuilds.set(target.landmarkId, { buildTaskId: target.id, reviewTaskId: task.id });
      }
      return;
    }

    if (task.kind === "coverage" && task.era) {
      const missing = auditCoverage(task.era, new Set(acceptedBuilds.keys()));
      if (missing.length === 0) {
        status.set(task.id, "done");
        return;
      }
      status.set(task.id, "objected");
      const newReviews: string[] = [];
      const spawned: string[] = [];
      for (const l of missing) {
        objections++;
        events.push({ t, type: "objection", taskId: task.id, agentId: agent.id, objection: coverageObjection(l, task.id) });
        const s = spawnMissingBuild(factory, l, task);
        register(s.build);
        register(s.review);
        spawnedBuilds++;
        newReviews.push(s.review.id);
        spawned.push(s.build.id, s.review.id);
      }
      const reaudit = factory.add("coverage", `${task.id.replace(/~\d+$/, "")}~${task.attempt + 1}`, `${task.title} (yeniden)`, newReviews, {
        era: task.era,
        attempt: task.attempt + 1,
      });
      register(reaudit);
      spawned.push(reaudit.id);
      replaceDep(task.id, reaudit.id);
      events.push({ t, type: "spawn", taskId: task.id, spawned });
      return;
    }

    status.set(task.id, "done");
  };

  assignReady();
  while (busy.size > 0) {
    const next = [...busy.values()].sort((a, b) => a.end - b.end || a.task.seq - b.task.seq)[0];
    t = next.end;
    complete(next);
    for (const run of [...busy.values()]) {
      if (run.end === t) complete(run);
    }
    assignReady();
  }

  const unfinished = tasks.filter((task) => status.get(task.id) === "pending" || status.get(task.id) === "running");
  if (unfinished.length > 0) {
    throw new Error(`Simulation stalled with ${unfinished.length} unfinished tasks: ${unfinished.map((u) => u.id).join(", ")}`);
  }

  const usdByModel = emptyByModel();
  const usdByRole = emptyByRole();
  let usd = 0;
  for (const c of costs) {
    usd += c.usd;
    usdByModel[c.model] += c.usd;
    usdByRole[c.role] += c.usd;
  }

  const credits: Credit[] = [...acceptedBuilds.entries()].map(([landmarkId, ids]) => ({
    landmarkId,
    builderId: doneBy.get(ids.buildTaskId) ?? "?",
    reviewerId: doneBy.get(ids.reviewTaskId) ?? "?",
    attempts: (byId.get(ids.buildTaskId) as Task).attempt,
  }));

  return {
    plan,
    tasks,
    events,
    totals: { makespanMinutes: t, usd, usdByModel, usdByRole, tasks: tasks.length, objections, reworks, overrides, spawnedBuilds },
    credits,
    agentBusyMinutes: busyMinutes,
  };
}
