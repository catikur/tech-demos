import { formatDuration, formatUsd, REFERENCE_BUILD } from "../core/cost";
import { projectTotals, type PlaybackState } from "../core/playback";
import { OBJECTION_LABELS } from "../core/qa";
import { MODELS, ROLE_INFO, ROLES, type ModelId } from "../core/roles";
import { STAGE_LABELS, type SimResult, type Stage, type Task } from "../core/types";
import { escapeHtml } from "./html";

const SVG_NS = "http://www.w3.org/2000/svg";

const STATUS_COLORS = {
  pending: "#2c3446",
  done: "#3f8f66",
  objected: "#ff6b6b",
} as const;

const MODEL_COLORS: Record<ModelId, string> = {
  "fable-5.2": "#f5b942",
  "opus-5.5": "#c77dff",
  "gemini-neon": "#6c8cff",
};

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}

function svg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>): SVGElementTagNameMap[K] {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
}

type DagNode = { task: Task; x: number; y: number; circle: SVGCircleElement };

export class Dashboard {
  private result: SimResult | null = null;
  private tiles = new Map<string, { tile: HTMLDivElement; bar: HTMLDivElement }>();
  private dagNodes = new Map<string, DagNode>();
  private edgeLayer: SVGGElement | null = null;
  private feedRendered = 0;
  private taskById = new Map<string, Task>();

  constructor(
    private readonly agentsEl: HTMLElement,
    private readonly dagEl: HTMLElement,
    private readonly feedEl: HTMLOListElement,
    private readonly feedCountEl: HTMLElement,
    private readonly metersEl: HTMLElement,
    agentLegendEl: HTMLElement,
    dagLegendEl: HTMLElement,
  ) {
    agentLegendEl.innerHTML = `<span><i style="background:#2a3245"></i>boşta</span><span><i style="background:#5fb3a1"></i>çalışıyor</span><span><i style="background:#c77dff"></i>denetliyor</span><span><i style="background:#ff9f43"></i>rework</span>`;
    dagLegendEl.innerHTML = `<span><i style="background:${STATUS_COLORS.pending}"></i>bekliyor</span><span><i style="background:#fff"></i>çalışıyor</span><span><i style="background:${STATUS_COLORS.done}"></i>bitti</span><span><i style="background:${STATUS_COLORS.objected}"></i>itiraz</span><span><i style="background:transparent;border:1px dashed #ff9f43"></i>rework / sonradan eklendi</span>`;
  }

  load(result: SimResult) {
    this.result = result;
    this.taskById = new Map(result.tasks.map((t) => [t.id, t]));
    this.buildAgents(result);
    this.buildDag(result);
    this.feedEl.innerHTML = "";
    this.feedRendered = 0;
  }

  private buildAgents(result: SimResult) {
    this.agentsEl.innerHTML = "";
    this.tiles.clear();
    for (const role of ROLES) {
      const info = ROLE_INFO[role];
      const agents = result.plan.agents.filter((a) => a.role === role);
      if (agents.length === 0) continue;
      const group = el("div", "role-group");
      const head = el("div", "role-head");
      head.innerHTML = `<span><b style="color:${info.color}">${info.title}</b> × ${agents.length}</span><span class="model">${MODELS[info.model].label}</span>`;
      const tiles = el("div", "tiles");
      for (const a of agents) {
        const tile = el("div", `tile${agents.length <= 2 ? " big" : ""}`) as HTMLDivElement;
        tile.textContent = agents.length <= 2 ? `${info.short} ${String(a.index + 1).padStart(2, "0")}` : String(a.index + 1);
        tile.dataset.agent = a.id;
        tile.title = `${a.id} · ${MODELS[a.model].label}`;
        const bar = el("div", "p") as HTMLDivElement;
        tile.appendChild(bar);
        tiles.appendChild(tile);
        this.tiles.set(a.id, { tile, bar });
      }
      group.append(head, tiles);
      this.agentsEl.appendChild(group);
    }
  }

  private buildDag(result: SimResult) {
    this.dagEl.innerHTML = "";
    this.dagNodes.clear();
    const stages = Object.keys(STAGE_LABELS).map(Number) as Stage[];
    const byStage = new Map<Stage, Task[]>(stages.map((s) => [s, []]));
    for (const t of result.tasks) byStage.get(t.stage)!.push(t);
    for (const list of byStage.values()) list.sort((a, b) => a.seq - b.seq);

    const rowsMax = 24;
    const gap = 11;
    const laneWidths = stages.map((s) => Math.max(62, Math.max(1, Math.ceil(byStage.get(s)!.length / rowsMax)) * gap + 18));
    const width = laneWidths.reduce((a, b) => a + b, 0) + 10;
    const height = rowsMax * gap + 40;
    const root = svg("svg", { viewBox: `0 0 ${width} ${height}`, role: "img", "aria-label": "Görev DAG" });

    let x0 = 5;
    const laneCenters: number[] = [];
    stages.forEach((s, i) => {
      const w = laneWidths[i];
      root.appendChild(svg("rect", { x: x0 + 1, y: 22, width: w - 2, height: height - 26, rx: 6, class: "lane-bg" }));
      const label = svg("text", { x: x0 + w / 2, y: 13, "text-anchor": "middle", class: "lane-label" });
      label.textContent = STAGE_LABELS[s];
      root.appendChild(label);
      laneCenters.push(x0 + w / 2);
      const tasks = byStage.get(s)!;
      const cols = Math.max(1, Math.ceil(tasks.length / rowsMax));
      const rows = Math.ceil(tasks.length / cols);
      const yStart = 22 + (height - 26 - rows * gap) / 2 + gap / 2;
      tasks.forEach((task, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const x = x0 + 9 + col * gap + (w - 18 - cols * gap) / 2 + gap / 2;
        const y = yStart + row * gap;
        const circle = svg("circle", { cx: x, cy: y, r: 4, fill: STATUS_COLORS.pending });
        const title = svg("title", {});
        title.textContent = task.title;
        circle.appendChild(title);
        this.dagNodes.set(task.id, { task, x, y, circle });
      });
      x0 += w;
    });

    const flows = svg("g", {});
    for (let i = 0; i < laneCenters.length - 1; i++) {
      const y = height / 2 + 10;
      flows.appendChild(svg("path", { d: `M${laneCenters[i]} ${y} L${laneCenters[i + 1]} ${y}`, class: "flow" }));
    }
    root.appendChild(flows);
    this.edgeLayer = svg("g", {});
    root.appendChild(this.edgeLayer);
    for (const node of this.dagNodes.values()) root.appendChild(node.circle);
    this.dagEl.appendChild(root);
  }

  render(s: PlaybackState) {
    const result = this.result;
    if (!result) return;

    for (const [id, live] of Object.entries(s.agents)) {
      const entry = this.tiles.get(id);
      if (!entry) continue;
      const agent = result.plan.agents.find((a) => a.id === id)!;
      const color = ROLE_INFO[agent.role].color;
      entry.tile.className = `tile${entry.tile.classList.contains("big") ? " big" : ""} ${live.state === "idle" ? "" : live.state}`;
      entry.tile.style.background = live.state === "idle" ? "" : live.state === "rework" ? "" : color;
      entry.bar.style.width = `${Math.round(live.progress * 100)}%`;
      const task = live.taskId ? this.taskById.get(live.taskId) : undefined;
      entry.tile.title = `${id} · ${MODELS[agent.model].label}${task ? `\n${task.title}` : "\nboşta"} · ${live.completed} görev bitti`;
    }

    const running: DagNode[] = [];
    for (const [id, node] of this.dagNodes) {
      const st = s.taskStatus[id];
      const isLate = node.task.attempt > 1 || node.task.spawnedBy !== undefined || /~\d+$/.test(id);
      if (st === "hidden") {
        node.circle.setAttribute("visibility", "hidden");
        continue;
      }
      node.circle.setAttribute("visibility", "visible");
      const fill = st === "running" ? ROLE_INFO[node.task.role].color : STATUS_COLORS[st as keyof typeof STATUS_COLORS];
      node.circle.setAttribute("fill", fill);
      node.circle.setAttribute("r", st === "running" ? "5" : "4");
      node.circle.setAttribute("stroke", isLate ? "#ff9f43" : st === "running" ? "#fff" : "none");
      node.circle.setAttribute("stroke-dasharray", isLate ? "2 1.5" : "");
      node.circle.setAttribute("stroke-width", isLate ? "1.4" : "1");
      if (st === "running") running.push(node);
    }

    if (this.edgeLayer) {
      this.edgeLayer.innerHTML = "";
      for (const node of running.slice(0, 60)) {
        for (const dep of node.task.deps.slice(0, 6)) {
          const from = this.dagNodes.get(dep);
          if (!from) continue;
          const mx = (from.x + node.x) / 2;
          this.edgeLayer.appendChild(svg("path", { d: `M${from.x} ${from.y} C${mx} ${from.y} ${mx} ${node.y} ${node.x} ${node.y}`, class: "edge" }));
        }
      }
    }

    this.renderFeed(s);
    this.renderMeters(s);
  }

  private renderFeed(s: PlaybackState) {
    if (s.feed.length < this.feedRendered) {
      this.feedEl.innerHTML = "";
      this.feedRendered = 0;
    }
    for (let i = this.feedRendered; i < s.feed.length; i++) {
      const item = s.feed[i];
      const li = el("li");
      const time = formatDuration(item.t);
      switch (item.type) {
        case "objection": {
          const o = item.objection;
          li.innerHTML = `<div class="meta"><span class="chip sev-${o.severity}">${o.severity}</span><span class="chip kind">${OBJECTION_LABELS[o.kind]}</span><span>${item.agentId}</span><span>· ${time}</span></div>${escapeHtml(o.message)}`;
          if (item.reworkTaskId) li.innerHTML += ` <span class="rework-tag">→ ${escapeHtml(this.taskById.get(item.reworkTaskId)?.title ?? "rework")}</span>`;
          break;
        }
        case "override":
          li.className = "override";
          li.innerHTML = `<div class="meta"><span class="chip">yapımcı onayı</span><span>${item.agentId}</span><span>· ${time}</span></div>${escapeHtml(item.note)}`;
          break;
        case "spawn":
          li.className = "spawn";
          li.innerHTML = `<div class="meta"><span class="chip">yeni görevler</span><span>· ${time}</span></div>Kapsam denetimi ${item.count} yeni görev açtı (eksik yapılar inşa edilip yeniden denetlenecek).`;
          break;
        default: {
          const unreachable: never = item;
          throw new Error(`Unhandled feed item ${JSON.stringify(unreachable)}`);
        }
      }
      this.feedEl.prepend(li);
    }
    this.feedRendered = s.feed.length;
    this.feedCountEl.textContent = `${s.objections} itiraz · ${s.reworks} rework`;
  }

  private renderMeters(s: PlaybackState) {
    const r = this.result!;
    const proj = projectTotals(s);
    const total = r.totals.makespanMinutes;
    const pct = Math.min(100, (s.t / total) * 100);
    const scaleMax = Math.max(REFERENCE_BUILD.usd * 1.5, r.totals.usd * 1.1);
    const modelBars = (Object.keys(MODEL_COLORS) as ModelId[])
      .map((m) => `<span style="width:${(s.usdByModel[m] / scaleMax) * 100}%;background:${MODEL_COLORS[m]}" title="${MODELS[m].label}: ${formatUsd(s.usdByModel[m])}"></span>`)
      .join("");
    const modelLegend = (Object.keys(MODEL_COLORS) as ModelId[])
      .map((m) => `<span style="color:${MODEL_COLORS[m]}">●</span> ${MODELS[m].label} ${formatUsd(s.usdByModel[m])}`)
      .join(" &nbsp;");
    const busyNow = Object.values(s.agents).filter((a) => a.state !== "idle").length;

    this.metersEl.innerHTML = `
      <div class="meter"><div class="k">Simüle süre</div><div class="v">${formatDuration(s.t)}</div>
        <div class="s">${s.done ? "tamamlandı" : `tahmini toplam ≈ ${Number.isFinite(proj.minutes) ? formatDuration(proj.minutes) : "—"}`}</div>
        <div class="bar"><span style="width:${pct}%;background:var(--accent)"></span></div></div>
      <div class="meter" style="grid-column: span 2"><div class="k">Çalışan maliyet (tahmini, mock fiyatlar)</div>
        <div class="v">${formatUsd(s.usd)} <span class="s" style="font-size:13px">${s.done ? "final" : `→ projeksiyon ≈ ${Number.isFinite(proj.usd) ? formatUsd(proj.usd) : "—"}`}</span></div>
        <div class="bar">${modelBars}<i class="ref" data-label="${REFERENCE_BUILD.label}: ${formatUsd(REFERENCE_BUILD.usd)}" style="left:${(REFERENCE_BUILD.usd / scaleMax) * 100}%"></i></div>
        <div class="s" style="margin-top:6px">${modelLegend}</div></div>
      <div class="meter"><div class="k">Görevler</div><div class="v">${s.completedTasks} / ${s.visibleTasks}</div>
        <div class="s">${busyNow} ajan şu an aktif · ${r.plan.agents.length} kişilik ekip</div></div>
      <div class="meter"><div class="k">QA döngüsü</div><div class="v" style="color:${s.objections ? "var(--bad)" : "inherit"}">${s.objections} itiraz</div>
        <div class="s">${s.reworks} rework · ${r.plan.omitted.length} yapı storyboard'da unutuldu</div></div>`;
  }
}
