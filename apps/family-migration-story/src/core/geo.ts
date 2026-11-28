export type LonLat = [number, number];
export type XY = [number, number];

export const MAP_BOUNDS = { west: 10, south: 31, east: 52, north: 48 } as const;
const LAT0 = 40;
/** SVG units per degree of latitude. */
export const SCALE = 20;
const KX = SCALE * Math.cos((LAT0 * Math.PI) / 180);

export const MAP_WIDTH = (MAP_BOUNDS.east - MAP_BOUNDS.west) * KX;
export const MAP_HEIGHT = (MAP_BOUNDS.north - MAP_BOUNDS.south) * SCALE;

/** Equirectangular projection centred on 40°N; good enough for the Balkans–Caucasus band. */
export function project([lon, lat]: LonLat): XY {
  return [(lon - MAP_BOUNDS.west) * KX, (MAP_BOUNDS.north - lat) * SCALE];
}

export function haversineKm(a: LonLat, b: LonLat): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b[1] - a[1]);
  const dLon = toRad(b[0] - a[0]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a[1])) * Math.cos(toRad(b[1])) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

const DIRECTIONS = ["kuzeyde", "kuzeydoğuda", "doğuda", "güneydoğuda", "güneyde", "güneybatıda", "batıda", "kuzeybatıda"];

/** Where b lies as seen from a, in Turkish: "doğuda", "güneybatıda"… */
export function direction(a: LonLat, b: LonLat): string {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const y = Math.sin(toRad(b[0] - a[0])) * Math.cos(toRad(b[1]));
  const x = Math.cos(toRad(a[1])) * Math.sin(toRad(b[1])) - Math.sin(toRad(a[1])) * Math.cos(toRad(b[1])) * Math.cos(toRad(b[0] - a[0]));
  const bearing = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
  return DIRECTIONS[Math.round(bearing / 45) % 8]!;
}

/** Smooth path through the stops; each leg bows slightly so routes read as journeys. */
export function routePath(stops: LonLat[]): string {
  const pts = stops.map(project);
  if (pts.length < 2) return "";
  let d = `M${pts[0]![0].toFixed(1)},${pts[0]![1].toFixed(1)}`;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1]!;
    const [x1, y1] = pts[i]!;
    const mx = (x0 + x1) / 2;
    const my = (y0 + y1) / 2;
    const bow = 0.18;
    const cx = mx - (y1 - y0) * bow;
    const cy = my + (x1 - x0) * bow;
    d += ` Q${cx.toFixed(1)},${cy.toFixed(1)} ${x1.toFixed(1)},${y1.toFixed(1)}`;
  }
  return d;
}

export interface ViewBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Camera that fits the given points at the given aspect ratio, padded, never too tight. */
export function fitView(points: LonLat[], aspect: number, minWidth = 140, pad = 0.35): ViewBox {
  if (!points.length) return { x: 0, y: 0, w: MAP_WIDTH, h: MAP_WIDTH / aspect };
  const xy = points.map(project);
  const xs = xy.map((p) => p[0]);
  const ys = xy.map((p) => p[1]);
  let minX = Math.min(...xs);
  let maxX = Math.max(...xs);
  let minY = Math.min(...ys);
  let maxY = Math.max(...ys);
  let w = Math.max(maxX - minX, minWidth);
  let h = Math.max(maxY - minY, minWidth / aspect);
  w *= 1 + pad * 2;
  h *= 1 + pad * 2;
  if (w / h > aspect) h = w / aspect;
  else w = h * aspect;
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  minX = cx - w / 2;
  minY = cy - h / 2;
  maxX = minX + w;
  maxY = minY + h;
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}

export function lerpView(a: ViewBox, b: ViewBox, t: number): ViewBox {
  const e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
  return { x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e, w: a.w + (b.w - a.w) * e, h: a.h + (b.h - a.h) * e };
}

export function ringPath(ring: LonLat[]): string {
  return ring.map((p, i) => `${i ? "L" : "M"}${project(p).map((v) => v.toFixed(1)).join(",")}`).join("") + "Z";
}
