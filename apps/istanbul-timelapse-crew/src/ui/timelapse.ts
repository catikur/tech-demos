import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { CSS2DObject, CSS2DRenderer } from "three/examples/jsm/renderers/CSS2DRenderer.js";
import type { Credit } from "../core/types";
import { eraForYear, ERAS, formatYear, HISTORY_EVENTS, populationAt, progressToYear, yearToProgress, type Era } from "../data/eras";
import { LANDMARKS, LANDMASSES } from "../data/gazetteer";
import { bornCount, generateFabric, project, type FabricBuilding } from "./cityModel";
import { buildLandmark, type LandmarkObject } from "./landmarkMeshes";
import { escapeHtml } from "./html";

const GROW_YEARS = 30;
const FRESH_YEARS = 90;
const FILM_SECONDS = 70;

function easeOutBack(t: number): number {
  const c1 = 1.4;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function landTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, size, size);
  let s = 1234567;
  const rand = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 9000; i++) {
    const v = 200 + Math.floor(rand() * 55);
    ctx.fillStyle = `rgba(${v},${v},${v - 10},0.35)`;
    const r = rand() * 6 + 1;
    ctx.fillRect(rand() * size, rand() * size, r, r);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(0.05, 0.05);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function lerpColor(a: string, b: string, t: number): THREE.Color {
  return new THREE.Color(a).lerp(new THREE.Color(b), t);
}

export type TimelapseDom = {
  stage: HTMLElement;
  year: HTMLElement;
  city: HTMLElement;
  era: HTMLElement;
  pop: HTMLElement;
  caption: HTMLElement;
  list: HTMLOListElement;
  count: HTMLElement;
  creditsNote: HTMLElement;
  play: HTMLButtonElement;
  scrub: HTMLInputElement;
  speed: HTMLSelectElement;
  eraStrip: HTMLElement;
  labelsAll: HTMLInputElement;
};

export class Timelapse {
  private renderer: THREE.WebGLRenderer;
  private labelRenderer: CSS2DRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private sun: THREE.DirectionalLight;
  private hemi: THREE.HemisphereLight;
  private landMat: THREE.MeshStandardMaterial;
  private water: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  private fabric: FabricBuilding[];
  private fabricMesh: THREE.InstancedMesh;
  private landmarks: Array<LandmarkObject & { label: CSS2DObject; labelEl: HTMLDivElement; li: HTMLLIElement }> = [];
  private progress = 0;
  private playing = false;
  private speed = 1;
  private lastTime = performance.now();
  private active = false;
  private credits = new Map<string, Credit>();
  private lastListYear = Number.NaN;

  constructor(private dom: TimelapseDom) {
    const { stage } = dom;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    stage.appendChild(this.renderer.domElement);

    this.labelRenderer = new CSS2DRenderer();
    this.labelRenderer.domElement.style.position = "absolute";
    this.labelRenderer.domElement.style.inset = "0";
    this.labelRenderer.domElement.style.pointerEvents = "none";
    stage.appendChild(this.labelRenderer.domElement);

    this.camera = new THREE.PerspectiveCamera(42, 1, 0.5, 2000);
    this.camera.position.set(-10, 62, 88);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.maxPolarAngle = Math.PI * 0.44;
    this.controls.minDistance = 12;
    this.controls.maxDistance = 220;
    this.controls.autoRotate = true;
    this.controls.autoRotateSpeed = 0.35;
    this.controls.target.set(-12, 0, 22);

    this.hemi = new THREE.HemisphereLight("#dfe8ff", "#3a3020", 0.9);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight("#ffffff", 2.2);
    this.sun.position.set(-120, 180, 80);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera;
    sc.left = -170; sc.right = 170; sc.top = 170; sc.bottom = -170; sc.near = 10; sc.far = 600;
    sc.updateProjectionMatrix();
    this.sun.shadow.bias = -0.0005;
    this.scene.add(this.sun);
    this.scene.fog = new THREE.Fog("#a8c3dc", 120, 330);

    this.water = new THREE.Mesh(
      new THREE.PlaneGeometry(900, 900),
      new THREE.MeshStandardMaterial({ color: "#1f5a7a", roughness: 0.3, metalness: 0 }),
    );
    this.water.rotation.x = -Math.PI / 2;
    this.water.position.y = 0.1;
    this.water.receiveShadow = true;
    this.scene.add(this.water);

    this.landMat = new THREE.MeshStandardMaterial({ color: "#8a8a66", roughness: 0.95, map: landTexture() });
    for (const mass of LANDMASSES) {
      const shape = new THREE.Shape(mass.ring.map((p) => {
        const { x, z } = project(p);
        return new THREE.Vector2(x, -z);
      }));
      const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.6, bevelEnabled: false });
      geo.rotateX(-Math.PI / 2);
      const mesh = new THREE.Mesh(geo, this.landMat);
      mesh.receiveShadow = true;
      this.scene.add(mesh);
    }

    this.fabric = generateFabric(7000);
    const geo = new THREE.BoxGeometry(1, 1, 1);
    geo.translate(0, 0.5, 0);
    this.fabricMesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.8 }), this.fabric.length);
    this.fabricMesh.castShadow = true;
    this.fabricMesh.receiveShadow = true;
    const m = new THREE.Matrix4();
    const color = new THREE.Color();
    this.fabric.forEach((b, i) => {
      m.compose(new THREE.Vector3(b.x, 0.6, b.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), b.tone * 0.6), new THREE.Vector3(b.w, b.h, b.d));
      this.fabricMesh.setMatrixAt(i, m);
      if (b.born < 1900) color.setHSL(0.06 + b.tone * 0.04, 0.45, 0.55 + b.tone * 0.15);
      else if (b.h > 3) color.setHSL(0.57, 0.25, 0.65 + b.tone * 0.1);
      else color.setHSL(0.08, 0.08, 0.7 + b.tone * 0.18);
      this.fabricMesh.setColorAt(i, color);
    });
    this.fabricMesh.count = 0;
    this.scene.add(this.fabricMesh);

    for (const l of LANDMARKS) {
      const obj = buildLandmark(l);
      const labelEl = document.createElement("div");
      labelEl.className = "lm-label";
      labelEl.textContent = l.kind === "offmap" ? `↑ ${l.nameTr}` : l.nameTr;
      const label = new CSS2DObject(labelEl);
      label.position.copy(obj.anchor);
      obj.root.add(label);
      this.scene.add(obj.root);
      const li = document.createElement("li");
      this.landmarks.push({ ...obj, label, labelEl, li });
    }
    this.renderList();
    this.buildEraStrip();
    this.bindControls();

    new ResizeObserver(() => this.resize()).observe(stage);
    this.resize();
    this.setProgress(0);
    requestAnimationFrame((t) => this.loop(t));
  }

  setCredits(credits: Credit[] | null) {
    this.credits = new Map((credits ?? []).map((c) => [c.landmarkId, c]));
    this.dom.creditsNote.textContent = credits
      ? "Her yapının altında onu inşa eden ve onaylayan simüle ajanlar yazar."
      : "Önizleme: ekip simülasyonu bitince yapı başına ajan künyesi eklenir.";
    this.lastListYear = Number.NaN;
    this.renderList();
    this.setProgress(this.progress);
  }

  setActive(active: boolean) {
    this.active = active;
    this.lastTime = performance.now();
    if (active) this.resize();
  }

  play(fromStart = false) {
    if (fromStart || this.progress >= 1) this.setProgress(0);
    this.playing = true;
    this.dom.play.textContent = "❚❚";
  }

  pause() {
    this.playing = false;
    this.dom.play.textContent = "▶";
  }

  private bindControls() {
    this.dom.play.addEventListener("click", () => (this.playing ? this.pause() : this.play()));
    this.dom.scrub.addEventListener("input", () => {
      this.pause();
      this.setProgress(Number(this.dom.scrub.value) / 10000);
    });
    this.dom.speed.addEventListener("change", () => (this.speed = Number(this.dom.speed.value)));
    this.dom.labelsAll.addEventListener("change", () => this.setProgress(this.progress));
  }

  private buildEraStrip() {
    this.dom.eraStrip.innerHTML = "";
    for (const era of ERAS) {
      const from = yearToProgress(era.from);
      const to = yearToProgress(Math.min(era.to, 2026));
      const btn = document.createElement("button");
      btn.style.width = `${(to - from) * 100}%`;
      btn.style.background = era.grade.accent;
      btn.textContent = `${era.cityName} · ${formatYear(era.from)}`;
      btn.title = era.name;
      btn.addEventListener("click", () => {
        this.setProgress(from + 0.002);
        this.play();
      });
      this.dom.eraStrip.appendChild(btn);
    }
  }

  private resize() {
    const w = this.dom.stage.clientWidth || 1;
    const h = this.dom.stage.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = `${w}px`;
    this.renderer.domElement.style.height = `${h}px`;
    this.labelRenderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  private gradeFor(year: number): { sky: THREE.Color; light: THREE.Color; fog: THREE.Color; land: THREE.Color } {
    const era = eraForYear(year);
    const idx = ERAS.indexOf(era);
    const next: Era | undefined = ERAS[idx + 1];
    const blendSpan = 60;
    const t = next ? Math.max(0, Math.min(1, (year - (next.from - blendSpan)) / blendSpan)) : 0;
    const to = next ?? era;
    return {
      sky: lerpColor(era.grade.sky, to.grade.sky, t),
      light: lerpColor(era.grade.light, to.grade.light, t),
      fog: lerpColor(era.grade.fog, to.grade.fog, t),
      land: lerpColor(era.grade.land, to.grade.land, t),
    };
  }

  setProgress(p: number) {
    this.progress = Math.max(0, Math.min(1, p));
    const year = progressToYear(this.progress);
    this.dom.scrub.value = String(Math.round(this.progress * 10000));

    this.fabricMesh.count = bornCount(this.fabric, year);

    const showAll = this.dom.labelsAll.checked;
    for (const lm of this.landmarks) {
      const age = year - lm.landmark.built;
      const visible = age >= 0;
      lm.root.visible = visible;
      if (visible) {
        const g = Math.min(1, age / GROW_YEARS);
        const s = Math.max(0.001, easeOutBack(g));
        const flat = lm.landmark.kind === "tunnel" || lm.landmark.kind === "cistern";
        lm.growable.scale.set(flat ? Math.max(0.001, g) : 1, flat ? 1 : s, flat ? Math.max(0.001, g) : 1);
      }
      if (lm.minarets) lm.minarets.visible = lm.landmark.minaretsFrom === null || year >= lm.landmark.minaretsFrom;
      const fresh = visible && age < FRESH_YEARS;
      lm.labelEl.style.opacity = visible && (showAll || fresh) ? "1" : "0";
      lm.labelEl.classList.toggle("fresh", fresh);
    }

    const era = eraForYear(year);
    const grade = this.gradeFor(year);
    this.scene.background = grade.sky;
    (this.scene.fog as THREE.Fog).color.copy(grade.fog);
    this.sun.color.copy(grade.light);
    this.landMat.color.copy(grade.land);
    this.water.material.color.copy(new THREE.Color("#1f5a7a").lerp(grade.sky, 0.08));

    const modernity = Math.max(0, Math.min(1, (year - 1700) / 326));
    this.controls.target.lerp(new THREE.Vector3(-12 + modernity * 14, 0, 22 - modernity * 22), 0.04);

    this.dom.year.textContent = formatYear(year);
    this.dom.city.textContent = era.cityName;
    this.dom.era.textContent = era.name;
    const pop = populationAt(year);
    this.dom.pop.textContent = pop > 0 ? `Nüfus ≈ ${pop.toLocaleString("tr-TR")} (yaklaşık)` : "";

    const recentLm = [...LANDMARKS].reverse().find((l) => year >= l.built && year - l.built < FRESH_YEARS);
    const recentEv = [...HISTORY_EVENTS].reverse().find((e) => year >= e.year && year - e.year < FRESH_YEARS);
    const pickLm = recentLm && (!recentEv || recentLm.built >= recentEv.year);
    const ev = pickLm && recentLm ? `${formatYear(recentLm.built)} — ${recentLm.nameTr}: ${recentLm.note}` : recentEv ? `${formatYear(recentEv.year)} — ${recentEv.text}` : "";
    this.dom.caption.innerHTML = `${era.caption}${ev ? `<span class="ev">${escapeHtml(ev)}</span>` : ""}`;

    if (Math.floor(year) !== this.lastListYear) {
      this.lastListYear = Math.floor(year);
      this.updateList(year);
    }
  }

  private renderList() {
    this.dom.list.innerHTML = "";
    for (const lm of this.landmarks) {
      const l = lm.landmark;
      const credit = this.credits.get(l.id);
      lm.li.innerHTML = `<span class="y">${formatYear(l.built)}</span>${escapeHtml(l.nameTr)}${
        credit ? `<span class="c">İnşa: ${credit.builderId} · QA: ${credit.reviewerId}${credit.attempts > 1 ? ` · ${credit.attempts}. deneme` : ""}</span>` : ""
      }`;
      this.dom.list.appendChild(lm.li);
    }
  }

  private updateList(year: number) {
    let on = 0;
    for (const lm of this.landmarks) {
      const visible = year >= lm.landmark.built;
      if (visible) on++;
      lm.li.classList.toggle("on", visible);
      lm.li.classList.toggle("fresh", visible && year - lm.landmark.built < FRESH_YEARS);
    }
    this.dom.count.textContent = `${on}/${this.landmarks.length}`;
  }

  private loop(now: number) {
    const dt = Math.min(0.1, (now - this.lastTime) / 1000);
    this.lastTime = now;
    if (this.active) {
      if (this.playing) {
        this.setProgress(this.progress + (dt * this.speed) / FILM_SECONDS);
        if (this.progress >= 1) this.pause();
      } else {
        const year = progressToYear(this.progress);
        const modernity = Math.max(0, Math.min(1, (year - 1700) / 326));
        this.controls.target.lerp(new THREE.Vector3(-12 + modernity * 14, 0, 22 - modernity * 22), 0.04);
      }
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
      this.labelRenderer.render(this.scene, this.camera);
    }
    requestAnimationFrame((t) => this.loop(t));
  }
}
