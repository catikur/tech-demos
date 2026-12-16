export type EraId = "byzantion" | "konstantinopolis" | "osmanli" | "cumhuriyet";

export type Era = {
  id: EraId;
  name: string;
  cityName: string;
  from: number;
  to: number;
  caption: string;
  grade: { sky: string; light: string; fog: string; land: string; accent: string };
};

export const TIMELINE_START = -700;
export const TIMELINE_END = 2026;

export const ERAS: Era[] = [
  {
    id: "byzantion",
    name: "Antik Byzantion",
    cityName: "Byzantion",
    from: TIMELINE_START,
    to: 330,
    caption: "Megaralı kolonistler Sarayburnu'na yerleşir; karşı kıyıda Khalkedon zaten vardır.",
    grade: { sky: "#d9c7a3", light: "#ffe2b0", fog: "#cdb994", land: "#9c8a62", accent: "#e8c27a" },
  },
  {
    id: "konstantinopolis",
    name: "Konstantinopolis (Doğu Roma)",
    cityName: "Konstantinopolis",
    from: 330,
    to: 1453,
    caption: "Konstantin şehri 'Yeni Roma' ilan eder; surlar üç kez batıya taşınır.",
    grade: { sky: "#b8c3d6", light: "#fff0d6", fog: "#a9b4c6", land: "#8f8a6d", accent: "#d6b45c" },
  },
  {
    id: "osmanli",
    name: "Osmanlı İstanbul'u",
    cityName: "İstanbul (Kostantiniyye)",
    from: 1453,
    to: 1923,
    caption: "1453 fethi; selatin camileri ve çarşılar siluete eklenir.",
    grade: { sky: "#f2c9a0", light: "#ffd9a8", fog: "#e3b892", land: "#8c845e", accent: "#ff9f5a" },
  },
  {
    id: "cumhuriyet",
    name: "Cumhuriyet ve Bugün",
    cityName: "İstanbul",
    from: 1923,
    to: TIMELINE_END + 1,
    caption: "Köprüler, tüneller ve gökdelenler: 15 milyonu aşan bir megakent.",
    grade: { sky: "#9fc4e8", light: "#ffffff", fog: "#a8c3dc", land: "#7f8a6a", accent: "#7fd3ff" },
  },
];

export function eraForYear(year: number): Era {
  for (const era of ERAS) {
    if (year >= era.from && year < era.to) return era;
  }
  return year < TIMELINE_START ? ERAS[0] : ERAS[ERAS.length - 1];
}

export type HistoryEvent = { year: number; text: string };

export const HISTORY_EVENTS: HistoryEvent[] = [
  { year: -667, text: "Byzantion kurulur." },
  { year: 196, text: "Septimius Severus şehri yıkar, yeniden kurdurur." },
  { year: 330, text: "11 Mayıs 330: Konstantinopolis başkent olur." },
  { year: 532, text: "Nika İsyanı; ardından Ayasofya yeniden inşa edilir." },
  { year: 1204, text: "IV. Haçlı Seferi şehri yağmalar." },
  { year: 1453, text: "29 Mayıs 1453: II. Mehmed şehri fetheder." },
  { year: 1509, text: "'Küçük Kıyamet' depremi." },
  { year: 1923, text: "Cumhuriyet ilan edilir; başkent Ankara olur." },
  { year: 1973, text: "Boğaz ilk kez bir köprüyle aşılır." },
  { year: 2013, text: "Marmaray ile kıtalar raylı sistemle bağlanır." },
];

/** Approximate population (demo-grade, rounded). */
export const POPULATION: Array<[number, number]> = [
  [-667, 5_000],
  [-100, 30_000],
  [196, 25_000],
  [330, 90_000],
  [500, 450_000],
  [1000, 300_000],
  [1204, 150_000],
  [1453, 50_000],
  [1478, 80_000],
  [1550, 450_000],
  [1700, 700_000],
  [1850, 800_000],
  [1914, 1_100_000],
  [1927, 690_000],
  [1950, 980_000],
  [1980, 4_700_000],
  [2000, 10_000_000],
  [2026, 15_700_000],
];

export function populationAt(year: number): number {
  if (year <= POPULATION[0][0]) return year < POPULATION[0][0] ? 0 : POPULATION[0][1];
  for (let i = 1; i < POPULATION.length; i++) {
    const [y1, p1] = POPULATION[i];
    const [y0, p0] = POPULATION[i - 1];
    if (year <= y1) {
      const t = (year - y0) / (y1 - y0);
      return Math.round(p0 + (p1 - p0) * t);
    }
  }
  return POPULATION[POPULATION.length - 1][1];
}

/** Monotonic "built-up area" index in [0,1]; the city rarely shrinks visibly, so take the running max. */
export function builtUpIndex(year: number): number {
  const max = POPULATION[POPULATION.length - 1][1];
  let peak = 0;
  for (const [y] of POPULATION) {
    if (y > year) break;
    peak = Math.max(peak, populationAt(y));
  }
  peak = Math.max(peak, populationAt(year));
  return Math.sqrt(peak / max);
}

/** Timeline knots: equal-ish screen time per era instead of linear years. */
const KNOTS: Array<[number, number]> = [
  [0, TIMELINE_START],
  [0.16, 330],
  [0.48, 1453],
  [0.76, 1923],
  [1, TIMELINE_END],
];

export function progressToYear(progress: number): number {
  const p = Math.min(1, Math.max(0, progress));
  for (let i = 1; i < KNOTS.length; i++) {
    const [x1, y1] = KNOTS[i];
    const [x0, y0] = KNOTS[i - 1];
    if (p <= x1) return y0 + ((p - x0) / (x1 - x0)) * (y1 - y0);
  }
  return TIMELINE_END;
}

export function yearToProgress(year: number): number {
  const y = Math.min(TIMELINE_END, Math.max(TIMELINE_START, year));
  for (let i = 1; i < KNOTS.length; i++) {
    const [x1, y1] = KNOTS[i];
    const [x0, y0] = KNOTS[i - 1];
    if (y <= y1) return x0 + ((y - y0) / (y1 - y0)) * (x1 - x0);
  }
  return 1;
}

export function formatYear(year: number): string {
  const y = Math.round(year);
  return y < 0 ? `MÖ ${-y}` : `${y}`;
}
