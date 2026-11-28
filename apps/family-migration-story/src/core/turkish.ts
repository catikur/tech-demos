const BACK_VOWELS = "aıou";
const FRONT_VOWELS = "eiöü";
const HARD_CONSONANTS = "fstkçşhp";

export type Case = "loc" | "abl" | "dat";

function lastVowel(word: string): string | undefined {
  const lower = word.toLocaleLowerCase("tr");
  for (let i = lower.length - 1; i >= 0; i--) {
    const ch = lower[i]!;
    if (BACK_VOWELS.includes(ch) || FRONT_VOWELS.includes(ch)) return ch;
    if (ch === "â") return "a";
    if (ch === "î") return "i";
    if (ch === "û") return "u";
  }
  return undefined;
}

function suffixFor(lastSound: string, vowel: string | undefined, kind: Case): string {
  const back = vowel !== undefined && BACK_VOWELS.includes(vowel);
  const endsWithVowel = BACK_VOWELS.includes(lastSound) || FRONT_VOWELS.includes(lastSound);
  const hard = HARD_CONSONANTS.includes(lastSound);
  switch (kind) {
    case "loc":
      return `${hard ? "t" : "d"}${back ? "a" : "e"}`;
    case "abl":
      return `${hard ? "t" : "d"}${back ? "a" : "e"}n`;
    case "dat":
      return `${endsWithVowel ? "y" : ""}${back ? "a" : "e"}`;
    default: {
      const never: never = kind;
      throw new Error(`unknown case ${String(never)}`);
    }
  }
}

/** Proper noun + case suffix with apostrophe: Kars'ta, Bursa'dan, Üsküp'e. */
export function withCase(name: string, kind: Case): string {
  const lower = name.toLocaleLowerCase("tr");
  const last = lower[lower.length - 1] ?? "a";
  return `${name}'${suffixFor(last, lastVowel(name), kind)}`;
}

const ONES = ["", "bir", "iki", "üç", "dört", "beş", "altı", "yedi", "sekiz", "dokuz"];
const TENS = ["", "on", "yirmi", "otuz", "kırk", "elli", "altmış", "yetmiş", "seksen", "doksan"];

/** The last spoken word of a number, which decides its suffix. */
export function lastNumberWord(n: number): string {
  const abs = Math.abs(Math.trunc(n));
  if (abs === 0) return "sıfır";
  if (abs % 10 !== 0) return ONES[abs % 10]!;
  if (abs % 100 !== 0) return TENS[(abs % 100) / 10]!;
  if (abs % 1000 !== 0) return "yüz";
  if (abs % 1_000_000 !== 0) return "bin";
  return "milyon";
}

/** 1898'de, 1913'te, 1960'ta, 1924'ten, 1940'a. */
export function yearWithCase(year: number, kind: Case): string {
  const word = lastNumberWord(year);
  const last = word[word.length - 1]!;
  return `${year}'${suffixFor(last, lastVowel(word), kind)}`;
}

export function formatKm(km: number): string {
  const rounded = km >= 200 ? Math.round(km / 50) * 50 : Math.round(km / 10) * 10;
  return rounded.toLocaleString("tr-TR");
}

const MONTHS = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];

/** "1912-10-26" → "26 Ekim 1912"; "1913" → "1913". */
export function formatDate(date: string): string {
  const [y, m, d] = date.split("-");
  if (!m) return y ?? date;
  const month = MONTHS[Number(m) - 1] ?? m;
  return d ? `${Number(d)} ${month} ${y}` : `${month} ${y}`;
}

export function capitalize(s: string): string {
  return s ? s[0]!.toLocaleUpperCase("tr") + s.slice(1) : s;
}

/** Lowercase the first letter unless the sentence opens with a proper noun. */
export function lowerFirst(s: string, properNouns: ReadonlySet<string>): string {
  const firstWord = s.split(/\s+/)[0] ?? "";
  const stem = firstWord.split("'")[0]!.replace(/[.,;:]/g, "");
  if (properNouns.has(stem) || /^\d/.test(stem)) return s;
  return s ? s[0]!.toLocaleLowerCase("tr") + s.slice(1) : s;
}

/** Fraction words used in narration: yarısı, dörtte biri, sekizde üçü… */
export function shareWords(share: number): string {
  const table: [number, string][] = [
    [1, "tamamı"],
    [0.75, "dörtte üçü"],
    [0.5, "yarısı"],
    [0.375, "sekizde üçü"],
    [0.25, "dörtte biri"],
    [0.125, "sekizde biri"],
    [0.0625, "on altıda biri"],
  ];
  for (const [v, w] of table) if (Math.abs(share - v) < 1e-9) return w;
  return `yüzde ${Math.round(share * 100)} kadarı`;
}
