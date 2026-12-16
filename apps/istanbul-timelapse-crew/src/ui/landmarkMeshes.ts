import * as THREE from "three";
import type { Landmark } from "../data/gazetteer";
import { project } from "./cityModel";

const mat = {
  stone: new THREE.MeshStandardMaterial({ color: "#d9ccb2", roughness: 0.85 }),
  wall: new THREE.MeshStandardMaterial({ color: "#b7a483", roughness: 0.95 }),
  brick: new THREE.MeshStandardMaterial({ color: "#c98b6b", roughness: 0.8 }),
  lead: new THREE.MeshStandardMaterial({ color: "#8f9cab", roughness: 0.45, metalness: 0.4 }),
  roof: new THREE.MeshStandardMaterial({ color: "#a5523a", roughness: 0.8 }),
  marble: new THREE.MeshStandardMaterial({ color: "#efe9dc", roughness: 0.6 }),
  steel: new THREE.MeshStandardMaterial({ color: "#d7dce3", roughness: 0.35, metalness: 0.6 }),
  deck: new THREE.MeshStandardMaterial({ color: "#5d636d", roughness: 0.7 }),
  glass: new THREE.MeshStandardMaterial({ color: "#8fb8d8", roughness: 0.15, metalness: 0.7 }),
  tunnel: new THREE.MeshStandardMaterial({ color: "#ffb347", emissive: "#ff8a1f", emissiveIntensity: 1.4, transparent: true, opacity: 0.85 }),
  cistern: new THREE.MeshStandardMaterial({ color: "#3fd0e0", emissive: "#1aa6b8", emissiveIntensity: 0.8, transparent: true, opacity: 0.75 }),
  ship: new THREE.MeshStandardMaterial({ color: "#f6f7fb", roughness: 0.4 }),
  arrow: new THREE.MeshStandardMaterial({ color: "#7fd3ff", emissive: "#3aa8e0", emissiveIntensity: 1.2 }),
  grass: new THREE.MeshStandardMaterial({ color: "#7b8b55", roughness: 1 }),
};

function box(w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  mesh.position.set(x, y + h / 2, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function cyl(rTop: number, rBottom: number, h: number, m: THREE.Material, x = 0, y = 0, z = 0, seg = 16): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, seg), m);
  mesh.position.set(x, y + h / 2, z);
  mesh.castShadow = true;
  return mesh;
}

function dome(r: number, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), m);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  return mesh;
}

function cone(r: number, h: number, m: THREE.Material, x = 0, y = 0, z = 0, seg = 12): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), m);
  mesh.position.set(x, y + h / 2, z);
  mesh.castShadow = true;
  return mesh;
}

/** Places `mesh` centered between a and b, rotated to the segment direction (local X along segment). */
function alongSegment(a: { x: number; z: number }, b: { x: number; z: number }, make: (len: number) => THREE.Object3D): THREE.Object3D {
  const len = Math.hypot(b.x - a.x, b.z - a.z);
  const obj = make(len);
  const pivot = new THREE.Group();
  pivot.position.set((a.x + b.x) / 2, 0, (a.z + b.z) / 2);
  pivot.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x);
  pivot.add(obj);
  return pivot;
}

export type LandmarkObject = {
  landmark: Landmark;
  root: THREE.Group;
  growable: THREE.Group;
  minarets: THREE.Group | null;
  anchor: THREE.Vector3;
};

function minaretRing(count: number, radius: number, height: number): THREE.Group {
  const g = new THREE.Group();
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + Math.PI / 4;
    const x = Math.cos(a) * radius;
    const z = Math.sin(a) * radius;
    g.add(cyl(0.11, 0.13, height, mat.marble, x, 0, z, 8));
    g.add(cone(0.14, 0.6, mat.lead, x, height, z, 8));
  }
  return g;
}

export function buildLandmark(l: Landmark): LandmarkObject {
  const root = new THREE.Group();
  const growable = new THREE.Group();
  root.add(growable);
  let minarets: THREE.Group | null = null;
  const pts = l.points.map(project);
  const c = pts.reduce((acc, p) => ({ x: acc.x + p.x / pts.length, z: acc.z + p.z / pts.length }), { x: 0, z: 0 });
  let anchorY = 2;

  switch (l.kind) {
    case "dome": {
      const s = l.scale;
      const isChurch = l.minarets === 0 || l.minaretsFrom !== null;
      const body = isChurch && l.id === "hagia-sophia" ? mat.brick : mat.stone;
      growable.add(box(2.6 * s, 1.0 * s, 2.6 * s, body));
      growable.add(dome(1.05 * s, mat.lead, 0, 1.0 * s, 0));
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) growable.add(dome(0.5 * s, mat.lead, dx * 1.05 * s, 1.0 * s, dz * 1.05 * s));
      if (l.minarets > 0) {
        minarets = minaretRing(l.minarets, 1.9 * s, 2.9 * s);
        growable.add(minarets);
      }
      anchorY = 3.6 * s;
      break;
    }
    case "acropolis": {
      growable.add(box(2.4, 0.3, 1.5, mat.marble));
      for (let i = 0; i < 6; i++) growable.add(cyl(0.08, 0.08, 0.8, mat.marble, -1 + i * 0.4, 0.3, 0.55, 8));
      for (let i = 0; i < 6; i++) growable.add(cyl(0.08, 0.08, 0.8, mat.marble, -1 + i * 0.4, 0.3, -0.55, 8));
      const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.9, 2.4, 3), mat.roof);
      roof.rotation.z = Math.PI / 2;
      roof.scale.set(1, 1, 0.5);
      roof.position.set(0, 1.35, 0);
      growable.add(roof);
      anchorY = 2;
      break;
    }
    case "wall": {
      const h = 0.55 * l.height;
      for (let i = 0; i < pts.length - 1; i++) {
        const a = { x: pts[i].x - c.x, z: pts[i].z - c.z };
        const b = { x: pts[i + 1].x - c.x, z: pts[i + 1].z - c.z };
        growable.add(alongSegment(a, b, (len) => box(len, h, 0.35, mat.wall)));
        const len = Math.hypot(b.x - a.x, b.z - a.z);
        const towers = Math.max(1, Math.floor(len / 3));
        for (let t = 0; t <= towers; t++) {
          const f = t / towers;
          growable.add(box(0.7, h * 1.6, 0.7, mat.wall, a.x + (b.x - a.x) * f, 0, a.z + (b.z - a.z) * f));
        }
      }
      anchorY = h * 2.5;
      break;
    }
    case "hippodrome": {
      const [a, b] = pts.map((p) => ({ x: p.x - c.x, z: p.z - c.z }));
      growable.add(alongSegment(a, b, (len) => {
        const g = new THREE.Group();
        g.add(box(len + 1.2, 0.35, 1.7, mat.stone));
        g.add(box(len * 0.75, 0.42, 0.18, mat.marble));
        g.add(cone(0.14, 1.6, mat.marble, len * 0.15, 0.4, 0, 4));
        return g;
      }));
      anchorY = 2;
      break;
    }
    case "column":
      growable.add(cyl(0.25, 0.3, 3.2, mat.marble));
      anchorY = 3.8;
      break;
    case "aqueduct": {
      const [a, b] = pts.map((p) => ({ x: p.x - c.x, z: p.z - c.z }));
      growable.add(alongSegment(a, b, (len) => {
        const g = new THREE.Group();
        g.add(box(len, 0.25, 0.4, mat.wall, 0, 1.0, 0));
        const piers = Math.max(3, Math.floor(len / 0.8));
        for (let i = 0; i <= piers; i++) g.add(box(0.22, 1.0, 0.4, mat.wall, -len / 2 + (len * i) / piers, 0, 0));
        return g;
      }));
      anchorY = 2;
      break;
    }
    case "cistern":
      growable.add(box(1.4, 0.06, 1.0, mat.cistern));
      for (let i = 0; i < 4; i++) growable.add(cyl(0.05, 0.05, 0.25, mat.cistern, -0.5 + i * 0.33, 0, 0, 6));
      anchorY = 1.2;
      break;
    case "tower": {
      const h = 2.4 * l.height;
      const onWater = l.id === "maiden-s-tower";
      if (onWater) growable.add(cyl(0.9, 1.0, 0.25, mat.wall, 0, -0.1, 0));
      growable.add(cyl(0.42, 0.5, h, mat.stone));
      growable.add(cone(0.55, 0.9, mat.lead, 0, h, 0));
      anchorY = h + 1.4;
      break;
    }
    case "fortress":
      for (const [x, z, r, h] of [[0, 0, 0.6, 2.2], [1.6, 0.8, 0.5, 1.8], [-1.1, 1.3, 0.45, 1.6]] as const) {
        growable.add(cyl(r, r, h, mat.wall, x, 0, z));
        growable.add(cone(r * 1.1, 0.7, mat.lead, x, h, z));
      }
      growable.add(box(3.2, 0.7, 0.3, mat.wall, 0.3, 0, 1.6));
      anchorY = 3.2;
      break;
    case "bazaar":
      for (let i = 0; i < 6; i++)
        for (let j = 0; j < 4; j++) {
          const x = -1.5 + i * 0.6;
          const z = -0.9 + j * 0.6;
          growable.add(box(0.56, 0.35, 0.56, mat.stone, x, 0, z));
          growable.add(dome(0.24, mat.lead, x, 0.35, z));
        }
      anchorY = 1.6;
      break;
    case "palace":
      growable.add(box(3.4, 0.08, 2.4, mat.grass));
      for (const [x, z, w, d, h] of [[-1.1, -0.7, 1.4, 0.6, 0.6], [0.6, -0.8, 1.6, 0.5, 0.5], [1.2, 0.5, 0.6, 1.4, 0.55], [-0.6, 0.8, 1.6, 0.5, 0.45]] as const) {
        growable.add(box(w, h, d, mat.marble, x, 0.08, z));
        growable.add(box(w * 1.05, 0.12, d * 1.1, mat.roof, x, 0.08 + h, z));
      }
      growable.add(dome(0.3, mat.lead, -1.1, 0.8, -0.7));
      anchorY = 2;
      break;
    case "bridge": {
      const [a, b] = [pts[0], pts[pts.length - 1]].map((p) => ({ x: p.x - c.x, z: p.z - c.z }));
      growable.add(alongSegment(a, b, (len) => {
        const g = new THREE.Group();
        g.add(box(len, 0.14, 0.55, mat.deck, 0, 0.35, 0));
        const piers = Math.max(2, Math.floor(len / 1.2));
        for (let i = 0; i <= piers; i++) g.add(box(0.15, 0.4, 0.5, mat.stone, -len / 2 + (len * i) / piers, -0.05, 0));
        return g;
      }));
      anchorY = 1.6;
      break;
    }
    case "suspension": {
      const [a, b] = [pts[0], pts[pts.length - 1]].map((p) => ({ x: p.x - c.x, z: p.z - c.z }));
      growable.add(alongSegment(a, b, (len) => {
        const g = new THREE.Group();
        g.add(box(len, 0.18, 0.7, mat.steel, 0, 1.4, 0));
        const towerH = 5;
        for (const f of [-0.33, 0.33]) {
          g.add(box(0.22, towerH, 0.18, mat.steel, f * len, 0, 0.32));
          g.add(box(0.22, towerH, 0.18, mat.steel, f * len, 0, -0.32));
          g.add(box(0.22, 0.2, 0.8, mat.steel, f * len, towerH - 0.3, 0));
        }
        for (const side of [0.32, -0.32]) {
          const curve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(-len / 2, 1.5, side),
            new THREE.Vector3(-len * 0.33, towerH, side),
            new THREE.Vector3(0, 1.9, side),
            new THREE.Vector3(len * 0.33, towerH, side),
            new THREE.Vector3(len / 2, 1.5, side),
          ]);
          g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.035, 5), mat.steel));
        }
        return g;
      }));
      anchorY = 6;
      break;
    }
    case "station":
      growable.add(box(2.6, 0.6, 0.9, mat.stone));
      growable.add(box(2.7, 0.18, 1.0, mat.roof, 0, 0.6, 0));
      growable.add(box(0.3, 1.1, 0.3, mat.stone, 1.2, 0, 0.35));
      growable.add(box(0.3, 1.1, 0.3, mat.stone, -1.2, 0, 0.35));
      anchorY = 1.8;
      break;
    case "tunnel": {
      const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p.x - c.x, -0.05, p.z - c.z)));
      growable.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 64, 0.16, 8), mat.tunnel));
      for (const p of [pts[0], pts[pts.length - 1]]) growable.add(box(0.6, 0.3, 0.6, mat.deck, p.x - c.x, 0, p.z - c.z));
      anchorY = 1.4;
      break;
    }
    case "port": {
      for (let i = 0; i < pts.length - 1; i++) {
        const a = { x: pts[i].x - c.x, z: pts[i].z - c.z };
        const b = { x: pts[i + 1].x - c.x, z: pts[i + 1].z - c.z };
        growable.add(alongSegment(a, b, (len) => {
          const g = new THREE.Group();
          g.add(box(len, 0.3, 0.7, mat.glass));
          g.add(box(len * 0.8, 0.5, 0.45, mat.ship, 0, 0, 0.75));
          g.add(box(len * 0.4, 0.35, 0.35, mat.ship, -len * 0.1, 0.5, 0.75));
          return g;
        }));
      }
      anchorY = 1.6;
      break;
    }
    case "skyline":
      for (let i = 0; i < 11; i++) {
        const a = i * 2.39;
        const r = 0.4 + (i % 4) * 0.55;
        const h = 3 + ((i * 37) % 7);
        growable.add(box(0.55, h, 0.55, mat.glass, Math.cos(a) * r, 0, Math.sin(a) * r));
      }
      anchorY = 10.5;
      break;
    case "offmap": {
      const g = new THREE.Group();
      g.add(cyl(0.15, 0.15, 2.4, mat.arrow, 0, 0, 0, 8));
      g.add(cone(0.45, 1.0, mat.arrow, 0, 2.4, 0, 12));
      g.rotation.x = -Math.PI / 2;
      g.position.y = 1.2;
      growable.add(g);
      anchorY = 2.4;
      break;
    }
    default: {
      const unreachable: never = l.kind;
      throw new Error(`Unhandled landmark kind ${unreachable}`);
    }
  }

  const baseY = l.kind === "tunnel" ? 0.17 : l.id === "maiden-s-tower" ? 0.1 : 0.6;
  root.position.set(c.x, baseY, c.z);
  return { landmark: l, root, growable, minarets, anchor: new THREE.Vector3(0, anchorY, 0) };
}
