import { describe, expect, test } from "bun:test";
import { yearForFraction } from "../src/ui/cityModel";
import { createRng } from "../src/core/rng";
import {
  builtUpIndex,
  eraForYear,
  ERAS,
  formatYear,
  populationAt,
  progressToYear,
  TIMELINE_END,
  TIMELINE_START,
  yearToProgress,
} from "../src/data/eras";
import { BBOX, isLand, LANDMARKS, LANDMASSES } from "../src/data/gazetteer";

describe("era data", () => {
  test("eras are contiguous and cover the whole timeline", () => {
    expect(ERAS[0].from).toBe(TIMELINE_START);
    for (let i = 1; i < ERAS.length; i++) expect(ERAS[i].from).toBe(ERAS[i - 1].to);
    expect(ERAS[ERAS.length - 1].to).toBeGreaterThan(TIMELINE_END);
  });

  test("period-correct city names", () => {
    expect(eraForYear(-500).cityName).toBe("Byzantion");
    expect(eraForYear(1000).cityName).toBe("Konstantinopolis");
    expect(eraForYear(1452).id).toBe("konstantinopolis");
    expect(eraForYear(1453).id).toBe("osmanli");
    expect(eraForYear(2026).cityName).toBe("İstanbul");
  });

  test("timeline mapping round-trips and is monotonic", () => {
    let prev = -Infinity;
    for (let i = 0; i <= 100; i++) {
      const y = progressToYear(i / 100);
      expect(y).toBeGreaterThanOrEqual(prev);
      prev = y;
      expect(yearToProgress(y)).toBeCloseTo(i / 100, 6);
    }
    expect(progressToYear(0)).toBe(TIMELINE_START);
    expect(progressToYear(1)).toBe(TIMELINE_END);
  });

  test("population curve: ~15.7M today, dip after 1204 and 1453, built-up index never shrinks", () => {
    expect(populationAt(2026)).toBe(15_700_000);
    expect(populationAt(1453)).toBeLessThan(populationAt(1100));
    let prev = 0;
    for (let y = TIMELINE_START; y <= TIMELINE_END; y += 25) {
      const b = builtUpIndex(y);
      expect(b).toBeGreaterThanOrEqual(prev - 1e-9);
      prev = b;
    }
    expect(builtUpIndex(TIMELINE_END)).toBeCloseTo(1, 6);
  });

  test("formatYear uses Turkish MÖ", () => {
    expect(formatYear(-667)).toBe("MÖ 667");
    expect(formatYear(1453.4)).toBe("1453");
  });
});

describe("OSM sample / gazetteer", () => {
  test("contains the landmarks viewers asked for", () => {
    const names = LANDMARKS.map((l) => l.id);
    for (const id of ["hagia-sophia", "theodosian-walls", "severan-walls", "walls-of-constantine", "suleymaniye-mosque", "galata-tower", "grand-bazaar", "galata-bridge", "bosphorus-bridge", "eurasia-tunnel", "marmaray", "galataport"]) {
      expect(names).toContain(id);
    }
  });

  test("landmark ids are unique, sorted by build year and assigned to the right era", () => {
    expect(new Set(LANDMARKS.map((l) => l.id)).size).toBe(LANDMARKS.length);
    for (let i = 1; i < LANDMARKS.length; i++) expect(LANDMARKS[i].built).toBeGreaterThanOrEqual(LANDMARKS[i - 1].built);
    for (const l of LANDMARKS) {
      const era = ERAS.find((e) => e.id === l.era)!;
      expect(l.built).toBeGreaterThanOrEqual(era.from);
      expect(l.built).toBeLessThan(era.to);
      expect(l.points.length).toBeGreaterThan(0);
    }
  });

  test("every era has at least three landmarks", () => {
    for (const era of ERAS) expect(LANDMARKS.filter((l) => l.era === era.id).length).toBeGreaterThanOrEqual(3);
  });

  test("all coordinates sit inside the sample bbox", () => {
    for (const l of LANDMARKS)
      for (const p of l.points) {
        expect(p.lat).toBeGreaterThanOrEqual(BBOX.minlat);
        expect(p.lat).toBeLessThanOrEqual(BBOX.maxlat);
        expect(p.lon).toBeGreaterThanOrEqual(BBOX.minlon);
        expect(p.lon).toBeLessThanOrEqual(BBOX.maxlon);
      }
  });

  test("land/water mask: monuments on land, Maiden's Tower and the Bosphorus in water", () => {
    expect(LANDMASSES.map((m) => m.id).sort()).toEqual(["asya", "avrupa"]);
    for (const id of ["hagia-sophia", "suleymaniye-mosque", "topkapi-palace", "galata-tower", "grand-bazaar", "dolmabahce-palace"]) {
      const l = LANDMARKS.find((x) => x.id === id)!;
      expect(isLand(l.points[0])).toBe(true);
    }
    expect(isLand(LANDMARKS.find((x) => x.id === "maiden-s-tower")!.points[0])).toBe(false);
    expect(isLand({ lat: 41.03, lon: 29.01 })).toBe(false);
  });

  test("Ayasofya gains minarets only after the conquest", () => {
    const hs = LANDMARKS.find((l) => l.id === "hagia-sophia")!;
    expect(hs.built).toBe(537);
    expect(hs.minaretsFrom).toBeGreaterThan(1453);
  });
});

describe("rng", () => {
  test("same seed same stream; forks are independent of call order", () => {
    const a = createRng("s");
    const b = createRng("s");
    expect([a.next(), a.next()]).toEqual([b.next(), b.next()]);
    const c = createRng("s");
    c.next();
    expect(c.fork("x").next()).toBe(createRng("s").fork("x").next());
  });
});

describe("fabric growth table", () => {
  test("yearForFraction is monotonic and fast", () => {
    const start = performance.now();
    let prev = -Infinity;
    for (let i = 1; i <= 7000; i++) {
      const y = yearForFraction(i / 7000);
      expect(y).toBeGreaterThanOrEqual(prev);
      prev = y;
    }
    expect(prev).toBeLessThanOrEqual(TIMELINE_END);
    expect(performance.now() - start).toBeLessThan(500);
  });
});
