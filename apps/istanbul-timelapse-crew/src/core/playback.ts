import { emptyByModel } from "./cost";
import type { ModelId } from "./roles";
import type { Objection, SimEvent, SimResult, TaskStatus } from "./types";

export type AgentLive = {
  state: "idle" | "working" | "rework" | "reviewing";
  taskId: string | null;
  progress: number;
  completed: number;
};

export type FeedItem =
  | { t: number; type: "objection"; taskId: string; agentId: string; objection: Objection; reworkTaskId?: string }
  | { t: number; type: "override"; agentId: string; note: string }
  | { t: number; type: "spawn"; taskId: string; count: number };

export type PlaybackState = {
  t: number;
  done: boolean;
  agents: Record<string, AgentLive>;
  taskStatus: Record<string, TaskStatus | "hidden">;
  usd: number;
  usdByModel: Record<ModelId, number>;
  completedTasks: number;
  visibleTasks: number;
  feed: FeedItem[];
  objections: number;
  reworks: number;
};

/** Index of the first event with e.t > t (events are sorted by t). */
export function eventCutoff(events: SimEvent[], t: number): number {
  let lo = 0;
  let hi = events.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (events[mid].t <= t) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

export function stateAt(result: SimResult, t: number): PlaybackState {
  const { plan, tasks, events } = result;
  const initialIds = new Set(plan.tasks.map((x) => x.id));
  const taskStatus: Record<string, TaskStatus | "hidden"> = {};
  for (const task of tasks) taskStatus[task.id] = initialIds.has(task.id) ? "pending" : "hidden";

  const agents: Record<string, AgentLive> = {};
  for (const a of plan.agents) agents[a.id] = { state: "idle", taskId: null, progress: 0, completed: 0 };

  const kindById = new Map(tasks.map((x) => [x.id, x]));
  const running = new Map<string, { start: number; end: number }>();
  const feed: FeedItem[] = [];
  const usdByModel = emptyByModel();
  let usd = 0;
  let completedTasks = 0;
  let objections = 0;
  let reworks = 0;

  const cut = eventCutoff(events, t);
  for (let i = 0; i < cut; i++) {
    const e = events[i];
    switch (e.type) {
      case "assign": {
        const task = kindById.get(e.taskId);
        taskStatus[e.taskId] = "running";
        running.set(e.taskId, { start: e.t, end: e.end });
        const state: AgentLive["state"] = task?.role === "qa" ? "reviewing" : task && task.attempt > 1 ? "rework" : "working";
        agents[e.agentId] = { ...agents[e.agentId], state, taskId: e.taskId };
        break;
      }
      case "complete":
        taskStatus[e.taskId] = "done";
        running.delete(e.taskId);
        usd += e.cost.usd;
        usdByModel[e.cost.model] += e.cost.usd;
        completedTasks++;
        agents[e.agentId] = { state: "idle", taskId: null, progress: 0, completed: agents[e.agentId].completed + 1 };
        break;
      case "objection":
        taskStatus[e.taskId] = "objected";
        objections++;
        feed.push({ t: e.t, type: "objection", taskId: e.taskId, agentId: e.agentId, objection: e.objection });
        break;
      case "rework": {
        reworks++;
        taskStatus[e.reworkTaskId] = "pending";
        taskStatus[e.reviewTaskId] = "pending";
        const last = feed[feed.length - 1];
        if (last && last.type === "objection" && last.taskId === e.taskId) last.reworkTaskId = e.reworkTaskId;
        break;
      }
      case "spawn":
        for (const id of e.spawned) taskStatus[id] = "pending";
        feed.push({ t: e.t, type: "spawn", taskId: e.taskId, count: e.spawned.length });
        break;
      case "override":
        feed.push({ t: e.t, type: "override", agentId: e.agentId, note: e.note });
        break;
      default: {
        const unreachable: never = e;
        throw new Error(`Unhandled event ${JSON.stringify(unreachable)}`);
      }
    }
  }

  for (const live of Object.values(agents)) {
    if (!live.taskId) continue;
    const r = running.get(live.taskId);
    if (r) live.progress = Math.min(1, Math.max(0, (t - r.start) / Math.max(1, r.end - r.start)));
  }

  const visibleTasks = Object.values(taskStatus).filter((s) => s !== "hidden").length;
  return {
    t,
    done: t >= result.totals.makespanMinutes,
    agents,
    taskStatus,
    usd,
    usdByModel,
    completedTasks,
    visibleTasks,
    feed,
    objections,
    reworks,
  };
}

/**
 * Naive projection from known work only: assumes the per-task average so far holds.
 * It cannot foresee rework that has not happened yet, which is why it drifts upward.
 */
export function projectTotals(s: PlaybackState): { minutes: number; usd: number } {
  if (s.completedTasks === 0) return { minutes: Number.NaN, usd: Number.NaN };
  const ratio = s.visibleTasks / s.completedTasks;
  return { minutes: s.t * ratio, usd: s.usd * ratio };
}
