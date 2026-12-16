import osm from "./istanbul-osm.json";
import { eraForYear, type EraId } from "./eras";

export type LatLon = { lat: number; lon: number };

export type LandmarkKind =
  | "acropolis"
  | "wall"
  | "hippodrome"
  | "column"
  | "aqueduct"
  | "cistern"
  | "dome"
  | "tower"
  | "fortress"
  | "bazaar"
  | "palace"
  | "bridge"
  | "suspension"
  | "station"
  | "tunnel"
  | "port"
  | "skyline"
  | "offmap";

export const LANDMARK_KINDS: readonly LandmarkKind[] = [
  "acropolis", "wall", "hippodrome", "column", "aqueduct", "cistern", "dome", "tower", "fortress",
  "bazaar", "palace", "bridge", "suspension", "station", "tunnel", "port", "skyline", "offmap",
];

export type Landmark = {
  id: string;
  osmId: number;
  name: string;
  nameTr: string;
  kind: LandmarkKind;
  built: number;
  era: EraId;
  points: LatLon[];
  scale: number;
  height: number;
  minarets: number;
  minaretsFrom: number | null;
  easyToMiss: boolean;
  note: string;
};

export type Landmass = { id: string; name: string; ring: LatLon[] };

type OsmElement = {
  type: "node" | "way";
  id: number;
  lat?: number;
  lon?: number;
  geometry?: LatLon[];
  tags: Record<string, string>;
};

const elements = osm.elements as unknown as OsmElement[];

export const BBOX = osm.bbox;

function isKind(value: string): value is LandmarkKind {
  return (LANDMARK_KINDS as readonly string[]).includes(value);
}

function slugify(s: string): string {
  return s
    .toLocaleLowerCase("tr")
    .replace(/ı/g, "i").replace(/ş/g, "s").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ö/g, "o").replace(/ç/g, "c")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function parseLandmarks(source: OsmElement[] = elements): Landmark[] {
  const out: Landmark[] = [];
  for (const el of source) {
    const kindTag = el.tags["demo:kind"];
    if (!kindTag) continue;
    if (!isKind(kindTag)) throw new Error(`Unknown demo:kind "${kindTag}" on ${el.id}`);
    const points =
      el.type === "node" ? [{ lat: el.lat as number, lon: el.lon as number }] : (el.geometry ?? []).map((p) => ({ ...p }));
    const built = Number(el.tags.start_date);
    const minaretsFrom = el.tags["demo:minarets_from"] ? Number(el.tags["demo:minarets_from"]) : null;
    out.push({
      id: slugify(el.tags.name ?? String(el.id)),
      osmId: el.id,
      name: el.tags.name ?? "",
      nameTr: el.tags["name:tr"] ?? el.tags.name ?? "",
      kind: kindTag,
      built,
      era: eraForYear(built).id,
      points,
      scale: Number(el.tags["demo:scale"] ?? 1),
      height: Number(el.tags["demo:height"] ?? 1),
      minarets: Number(el.tags["demo:minarets"] ?? 0),
      minaretsFrom,
      easyToMiss: el.tags["demo:easy_to_miss"] === "yes",
      note: el.tags["demo:note"] ?? "",
    });
  }
  return out.sort((a, b) => a.built - b.built || a.osmId - b.osmId);
}

export function parseLandmasses(source: OsmElement[] = elements): Landmass[] {
  return source
    .filter((el) => el.type === "way" && el.tags.natural === "coastline")
    .map((el) => ({ id: el.tags["demo:landmass"], name: el.tags["name:tr"], ring: el.geometry ?? [] }));
}

export const LANDMARKS: Landmark[] = parseLandmarks();
export const LANDMASSES: Landmass[] = parseLandmasses();

export function landmarkById(id: string): Landmark | undefined {
  return LANDMARKS.find((l) => l.id === id);
}

export function pointInRing(p: LatLon, ring: LatLon[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i];
    const b = ring[j];
    const crosses = a.lat > p.lat !== b.lat > p.lat && p.lon < ((b.lon - a.lon) * (p.lat - a.lat)) / (b.lat - a.lat) + a.lon;
    if (crosses) inside = !inside;
  }
  return inside;
}

export function isLand(p: LatLon): boolean {
  return LANDMASSES.some((m) => pointInRing(p, m.ring));
}
