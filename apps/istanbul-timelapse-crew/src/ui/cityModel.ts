import { createRng } from "../core/rng";
import { builtUpIndex, TIMELINE_END, TIMELINE_START } from "../data/eras";
import { BBOX, isLand, LANDMARKS, type LatLon } from "../data/gazetteer";

/** World units are 100 m; origin near the Golden Horn mouth. */
export const ORIGIN = { lat: 41.035, lon: 28.99 };
const M_PER_DEG_LAT = 110_540;
const M_PER_DEG_LON = 111_320 * Math.cos((ORIGIN.lat * Math.PI) / 180);

export function project(p: LatLon): { x: number; z: number } {
  return { x: ((p.lon - ORIGIN.lon) * M_PER_DEG_LON) / 100, z: (-(p.lat - ORIGIN.lat) * M_PER_DEG_LAT) / 100 };
}

export type FabricBuilding = { x: number; z: number; w: number; d: number; h: number; born: number; tone: number };

type GrowthSeed = { lat: number; lon: number; start: number; yearsPerUnit: number };

const GROWTH_SEEDS: GrowthSeed[] = [
  { lat: 41.011, lon: 28.98, start: 0, yearsPerUnit: 10 },
  { lat: 41.026, lon: 28.975, start: 380, yearsPerUnit: 14 },
  { lat: 40.99, lon: 29.03, start: 520, yearsPerUnit: 17 },
  { lat: 41.025, lon: 29.02, start: 640, yearsPerUnit: 17 },
  { lat: 41.043, lon: 29.005, start: 900, yearsPerUnit: 16 },
  { lat: 41.067, lon: 29.043, start: 1080, yearsPerUnit: 22 },
  { lat: 41.075, lon: 29.06, start: 1100, yearsPerUnit: 22 },
  { lat: 41.08, lon: 29.01, start: 1250, yearsPerUnit: 12 },
];

const LEVENT = project({ lat: 41.08, lon: 29.011 });

const YEAR_STEP = 2;
let builtUpTable: Float64Array | null = null;

/** Year at which the built-up index first reaches `fraction` (binary search over a cached table). */
export function yearForFraction(fraction: number): number {
  if (!builtUpTable) {
    const n = Math.floor((TIMELINE_END - TIMELINE_START) / YEAR_STEP) + 1;
    builtUpTable = new Float64Array(n);
    for (let i = 0; i < n; i++) builtUpTable[i] = builtUpIndex(TIMELINE_START + i * YEAR_STEP);
  }
  const table = builtUpTable;
  if (fraction > table[table.length - 1]) return TIMELINE_END;
  let lo = 0;
  let hi = table.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (table[mid] >= fraction) hi = mid;
    else lo = mid + 1;
  }
  return TIMELINE_START + lo * YEAR_STEP;
}

export function generateFabric(count: number, seed = "fabric"): FabricBuilding[] {
  const rng = createRng(seed);
  const landmarkPts = LANDMARKS.flatMap((l) => (l.kind === "wall" || l.kind === "tunnel" ? [] : l.points.map(project)));
  const seeds = GROWTH_SEEDS.map((s) => ({ ...project(s), start: s.start, k: s.yearsPerUnit }));
  const raw: Array<{ x: number; z: number; score: number }> = [];
  let guard = 0;
  while (raw.length < count && guard++ < count * 40) {
    const p = { lat: rng.range(BBOX.minlat, BBOX.maxlat), lon: rng.range(BBOX.minlon, BBOX.maxlon) };
    if (!isLand(p)) continue;
    const { x, z } = project(p);
    if (landmarkPts.some((q) => Math.hypot(q.x - x, q.z - z) < 2.2)) continue;
    let score = Infinity;
    for (const s of seeds) score = Math.min(score, s.start + Math.hypot(s.x - x, s.z - z) * s.k);
    raw.push({ x, z, score: score + rng.range(-70, 70) });
  }
  raw.sort((a, b) => a.score - b.score);
  return raw.map((r, i) => {
    const born = yearForFraction((i + 1) / raw.length);
    const modern = born > 1950;
    const nearLevent = Math.hypot(r.x - LEVENT.x, r.z - LEVENT.z) < 9 && born > 1985;
    const h = nearLevent ? rng.range(3.5, 9) : modern ? rng.range(0.5, born > 1990 ? 2.4 : 1.4) : rng.range(0.22, born > 1850 ? 0.75 : 0.5);
    const w = modern ? rng.range(0.5, 0.95) : rng.range(0.35, 0.7);
    return { x: r.x, z: r.z, w, d: w * rng.range(0.7, 1.3), h, born, tone: rng.next() };
  });
}

/** Binary search: number of buildings born at or before `year` (list sorted by born). */
export function bornCount(list: FabricBuilding[], year: number): number {
  let lo = 0;
  let hi = list.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (list[mid].born <= year) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}
