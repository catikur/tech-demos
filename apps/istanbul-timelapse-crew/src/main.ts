import { formatDuration, formatUsd } from "./core/cost";
import { DEFAULT_SEED, DEFAULT_TOPIC, orchestrate } from "./core/orchestrator";
import { stateAt } from "./core/playback";
import type { CrewPresetId } from "./core/roles";
import { simulate } from "./core/scheduler";
import type { SimResult } from "./core/types";
import { Dashboard } from "./ui/dashboard";
import { Timelapse } from "./ui/timelapse";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const dashboard = new Dashboard($("agents"), $("dag"), $("feed") as HTMLOListElement, $("feed-count"), $("meters"), $("agent-legend"), $("dag-legend"));

let timelapse: Timelapse | null = null;
function film(): Timelapse {
  timelapse ??= new Timelapse({
    stage: $("stage"),
    year: $("hud-year"),
    city: $("hud-city"),
    era: $("hud-era"),
    pop: $("hud-pop"),
    caption: $("hud-caption"),
    list: $("lm-list") as HTMLOListElement,
    count: $("lm-count"),
    creditsNote: $("credits-note"),
    play: $("film-play") as HTMLButtonElement,
    scrub: $("film-scrub") as HTMLInputElement,
    speed: $("film-speed") as HTMLSelectElement,
    eraStrip: $("era-strip"),
    labelsAll: $("labels-all") as HTMLInputElement,
  });
  return timelapse;
}

let result: SimResult | null = null;
let simT = 0;
let simPlaying = false;
let simSpeed = 90;
let last = performance.now();
let finishedShown = false;

const playBtn = $("sim-play") as HTMLButtonElement;
const scrub = $("sim-scrub") as HTMLInputElement;
const speedSel = $("sim-speed") as HTMLSelectElement;

function setSimPlaying(on: boolean) {
  simPlaying = on;
  playBtn.textContent = on ? "❚❚" : "▶";
}

function run() {
  const topic = ($("topic") as HTMLInputElement).value || DEFAULT_TOPIC;
  const seed = ($("seed") as HTMLInputElement).value || DEFAULT_SEED;
  const preset = ($("preset") as HTMLSelectElement).value as CrewPresetId;
  result = simulate(orchestrate(topic, seed, preset));
  dashboard.load(result);
  simT = 0;
  finishedShown = false;
  $("done-banner").hidden = true;
  const note = $("topic-note");
  note.hidden = !result.plan.note;
  note.textContent = result.plan.note ?? "";
  $("film-badge").textContent = "önizleme";
  $("film-badge").classList.remove("ready");
  timelapse?.setCredits(null);
  setSimPlaying(true);
  draw();
}

function draw() {
  if (!result) return;
  const s = stateAt(result, simT);
  dashboard.render(s);
  scrub.value = String(Math.round((simT / result.totals.makespanMinutes) * 1000));
  if (s.done && !finishedShown) {
    finishedShown = true;
    setSimPlaying(false);
    const t = result.totals;
    $("done-summary").textContent = `${formatDuration(t.makespanMinutes)} simüle çalışma · ${formatUsd(t.usd)} tahmini maliyet · ${t.objections} QA itirazı, ${t.reworks} rework, ${t.spawnedBuilds} eksik yapı sonradan eklendi.`;
    $("done-banner").hidden = false;
    $("film-badge").textContent = "hazır";
    $("film-badge").classList.add("ready");
    timelapse?.setCredits(result.credits);
  }
}

function tick(now: number) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (result && simPlaying) {
    simT = Math.min(result.totals.makespanMinutes, simT + dt * simSpeed);
    draw();
  }
  requestAnimationFrame(tick);
}

function showTab(name: "studio" | "film") {
  for (const b of document.querySelectorAll<HTMLButtonElement>(".tab")) b.classList.toggle("active", b.dataset.tab === name);
  $("tab-studio").classList.toggle("active", name === "studio");
  $("tab-film").classList.toggle("active", name === "film");
  const f = film();
  f.setActive(name === "film");
  if (name === "film" && result && finishedShown) f.setCredits(result.credits);
}

$("brief-form").addEventListener("submit", (e) => {
  e.preventDefault();
  run();
});
playBtn.addEventListener("click", () => {
  if (!result) return;
  if (simT >= result.totals.makespanMinutes) {
    simT = 0;
    finishedShown = false;
    $("done-banner").hidden = true;
  }
  setSimPlaying(!simPlaying);
});
speedSel.addEventListener("change", () => (simSpeed = Number(speedSel.value)));
scrub.addEventListener("input", () => {
  if (!result) return;
  simT = (Number(scrub.value) / 1000) * result.totals.makespanMinutes;
  if (simT < result.totals.makespanMinutes) {
    finishedShown = false;
    $("done-banner").hidden = true;
  }
  draw();
});
for (const b of document.querySelectorAll<HTMLButtonElement>(".tab")) b.addEventListener("click", () => showTab(b.dataset.tab as "studio" | "film"));
$("watch-btn").addEventListener("click", () => {
  showTab("film");
  film().play(true);
});

const params = new URLSearchParams(location.search);
if (params.get("speed")) {
  simSpeed = Number(params.get("speed"));
  speedSel.value = String(simSpeed);
}
run();
requestAnimationFrame(tick);
if (params.get("tab") === "film") {
  showTab("film");
  film().play(true);
}
