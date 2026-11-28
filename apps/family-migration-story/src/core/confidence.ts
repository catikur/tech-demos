import type { Confidence } from "./types.ts";
import { lowerFirst } from "./turkish.ts";

export const CONFIDENCE_ORDER: Confidence[] = ["belgeli", "olasi", "aile", "tahmin"];

export const CONFIDENCE_META: Record<Confidence, { label: string; meaning: string; color: string; hedge: string | null }> = {
  belgeli: {
    label: "belgeli",
    meaning: "Birincil ya da güvenilir ikincil kaynakta açıkça geçiyor",
    color: "#2f7d4f",
    hedge: null,
  },
  olasi: {
    label: "olası",
    meaning: "Kaynaklar güçlü biçimde işaret ediyor",
    color: "#2f5f9e",
    hedge: "Büyük olasılıkla",
  },
  aile: {
    label: "aile anlatısı",
    meaning: "Ailede anlatılıyor, belgelenmedi",
    color: "#a2622a",
    hedge: "Ailede anlatılana göre",
  },
  tahmin: {
    label: "tahmin",
    meaning: "Makul ama kanıtsız",
    color: "#8a4f9e",
    hedge: "Belki de",
  },
};

const HEDGE_MARKERS: Record<Confidence, RegExp | null> = {
  belgeli: null,
  olasi: /(olasılıkla|kayıtlar|gösteriyor|işaret ediyor)/i,
  aile: /(anlatıl|aile(de|nin) )/i,
  tahmin: /(belki|olabilir|kim bilir|muhtemel)/i,
};

/** Narration wording follows the claim's confidence, as in the upstream story guide. */
export function hedge(text: string, confidence: Confidence, properNouns: ReadonlySet<string> = new Set()): string {
  const meta = CONFIDENCE_META[confidence];
  const marker = HEDGE_MARKERS[confidence];
  if (!meta.hedge || (marker && marker.test(text))) return text;
  const sep = confidence === "olasi" ? ", " : " ";
  return `${meta.hedge}${sep}${lowerFirst(text, properNouns)}`;
}

export function weakest(levels: Confidence[]): Confidence {
  let idx = 0;
  for (const l of levels) idx = Math.max(idx, CONFIDENCE_ORDER.indexOf(l));
  return CONFIDENCE_ORDER[idx]!;
}
