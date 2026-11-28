// One-off build step: turns a local Natural Earth 1:50m countries GeoJSON
// (public domain) into the small offline basemap shipped in src/data/basemap.json.
// The app never fetches map data at runtime.
//
//   curl -L -o /tmp/ne50.geojson https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_countries.geojson
//   bun scripts/build-basemap.ts /tmp/ne50.geojson

type Ring = [number, number][];

const BBOX = { west: 10, south: 31, east: 52, north: 48 } as const;
const TOLERANCE = 0.04;

const input = process.argv[2];
if (!input) {
  console.error("usage: bun scripts/build-basemap.ts <ne_50m_admin_0_countries.geojson>");
  process.exit(1);
}

const geo = (await Bun.file(input).json()) as {
  features: { properties: Record<string, unknown>; geometry: { type: string; coordinates: unknown } }[];
};

function perpendicular(p: [number, number], a: [number, number], b: [number, number]): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  if (dx === 0 && dy === 0) return Math.hypot(p[0] - a[0], p[1] - a[1]);
  const t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy);
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

function simplify(points: Ring, tol: number): Ring {
  if (points.length < 3) return points;
  let maxD = 0;
  let idx = 0;
  const first = points[0]!;
  const last = points[points.length - 1]!;
  for (let i = 1; i < points.length - 1; i++) {
    const d = perpendicular(points[i]!, first, last);
    if (d > maxD) {
      maxD = d;
      idx = i;
    }
  }
  if (maxD <= tol) return [first, last];
  return [...simplify(points.slice(0, idx + 1), tol).slice(0, -1), ...simplify(points.slice(idx), tol)];
}

function touchesBbox(ring: Ring): boolean {
  return ring.some(([x, y]) => x >= BBOX.west - 4 && x <= BBOX.east + 4 && y >= BBOX.south - 4 && y <= BBOX.north + 4);
}

const countries: { name: string; rings: Ring[] }[] = [];
for (const f of geo.features) {
  const polys =
    f.geometry.type === "Polygon"
      ? [f.geometry.coordinates as Ring[]]
      : f.geometry.type === "MultiPolygon"
        ? (f.geometry.coordinates as Ring[][])
        : [];
  const rings: Ring[] = [];
  for (const poly of polys) {
    const outer = poly[0];
    if (!outer || !touchesBbox(outer)) continue;
    const simple = simplify(outer, TOLERANCE).map(([x, y]) => [Math.round(x * 100) / 100, Math.round(y * 100) / 100] as [number, number]);
    if (simple.length >= 4) rings.push(simple);
  }
  if (rings.length) countries.push({ name: String(f.properties.NAME_TR ?? f.properties.NAME ?? "?"), rings });
}

const out = { source: "Natural Earth 1:50m admin-0 countries (public domain)", bbox: BBOX, countries };
await Bun.write(new URL("../src/data/basemap.json", import.meta.url), JSON.stringify(out));
console.log(`wrote ${countries.length} countries`);
