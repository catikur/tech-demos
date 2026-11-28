import type { Place } from "../core/types.ts";

export const GAZETTEER: Place[] = [
  {
    id: "uskup",
    name: "Üsküp",
    aliases: ["Skopje", "Skoplje", "Uskub"],
    c: [21.43, 42.0],
    then: "Kosova vilayetinin merkezi, Osmanlı İmparatorluğu (1912'ye kadar)",
    now: "Skopje, Kuzey Makedonya'nın başkenti",
    summary: "Vardar kıyısında, Rumeli'nin iç kesimlerini Selanik limanına bağlayan demiryolu üzerinde bir kervan ve çarşı kenti.",
  },
  {
    id: "selanik",
    name: "Selanik",
    aliases: ["Thessaloniki", "Tesaloniki", "Salonica"],
    c: [22.94, 40.64],
    then: "Selanik vilayetinin merkezi ve büyük liman",
    now: "Thessaloniki, Yunanistan",
  },
  {
    id: "mudanya",
    name: "Mudanya",
    aliases: [],
    c: [28.88, 40.38],
    then: "Bursa'nın iskelesi",
    now: "Bursa'nın ilçesi, Türkiye",
  },
  {
    id: "bursa",
    name: "Bursa",
    aliases: ["Hüdavendigâr", "Prusa"],
    c: [29.06, 40.19],
    then: "Hüdavendigâr vilayetinin merkezi; ipek ve dokuma kenti",
    now: "Bursa, Türkiye",
    summary: "Osmanlı'nın ilk başkenti; 19. yüzyılda ipek böcekçiliği ve ipek fabrikalarıyla tanınan bir kent.",
  },
  {
    id: "kandiye",
    name: "Kandiye",
    aliases: ["Heraklion", "Iraklio", "Girit", "Kandiya"],
    c: [25.13, 35.34],
    then: "Girit adasının en büyük kenti; 1898'den sonra özerk Girit Devleti",
    now: "Heraklion, Yunanistan",
    summary: "Venedik surlarıyla çevrili bir liman; zeytinyağı, sabun ve harnup ticaretiyle geçinen bir ada kenti.",
  },
  {
    id: "ayvalik",
    name: "Ayvalık",
    aliases: ["Kydonies", "Cunda"],
    c: [26.69, 39.32],
    then: "Karesi sancağına bağlı zeytinyağı ve sabun kasabası",
    now: "Balıkesir'in ilçesi, Türkiye",
    summary: "Zeytinlikleri, sabunhaneleri ve taş evleriyle Ege kıyısında bir kasaba.",
  },
  {
    id: "midilli",
    name: "Midilli",
    aliases: ["Lesbos", "Mytilene"],
    c: [26.55, 39.1],
    then: "Ege'de bir ada; 1912'ye kadar Osmanlı",
    now: "Lesbos, Yunanistan",
  },
  {
    id: "kars",
    name: "Kars",
    aliases: ["Qars"],
    c: [43.1, 40.6],
    then: "1878–1918 arasında Rus İmparatorluğu'na bağlı Kars oblastı",
    now: "Kars, Türkiye",
    summary: "Kalesi, taş köprüleri ve Rus döneminden kalma dik açılı sokaklarıyla bir yayla kenti.",
  },
  {
    id: "ankara",
    name: "Ankara",
    aliases: ["Engürü", "Angora", "Çankaya"],
    c: [32.86, 39.93],
    then: "Ankara vilayetinin merkezi; tiftik ticareti",
    now: "Türkiye'nin başkenti",
    summary: "1920'de Millî Mücadele'nin merkezi, 1923'te başkent olan bozkır kenti.",
  },
  { id: "istanbul", name: "İstanbul", aliases: ["Dersaadet", "Constantinople"], c: [28.98, 41.01], then: "Osmanlı başkenti", now: "İstanbul, Türkiye" },
  { id: "kadikoy", name: "Kadıköy", aliases: [], c: [29.03, 40.99], then: "İstanbul'un Anadolu yakası", now: "İstanbul'un ilçesi" },
  { id: "izmir", name: "İzmir", aliases: ["Smyrna", "Sumurna"], c: [27.14, 38.42], then: "Aydın vilayetinin merkezi ve liman", now: "İzmir, Türkiye" },
  { id: "trabzon", name: "Trabzon", aliases: ["Trebizond"], c: [39.72, 41.0], then: "Trabzon vilayetinin merkezi", now: "Trabzon, Türkiye" },
  { id: "rize", name: "Rize", aliases: [], c: [40.52, 41.02], then: "Trabzon vilayetine bağlı liva", now: "Rize, Türkiye" },
  { id: "erzurum", name: "Erzurum", aliases: ["Erzurûm"], c: [41.27, 39.9], then: "Erzurum vilayetinin merkezi", now: "Erzurum, Türkiye" },
  { id: "batum", name: "Batum", aliases: ["Batumi"], c: [41.64, 41.64], then: "1878'den sonra Rus İmparatorluğu'nda liman", now: "Batumi, Gürcistan" },
  { id: "konya", name: "Konya", aliases: ["Konia"], c: [32.49, 37.87], then: "Konya vilayetinin merkezi", now: "Konya, Türkiye" },
  { id: "sivas", name: "Sivas", aliases: [], c: [37.02, 39.75], then: "Sivas vilayetinin merkezi", now: "Sivas, Türkiye" },
  { id: "edirne", name: "Edirne", aliases: ["Adrianople"], c: [26.56, 41.68], then: "Edirne vilayetinin merkezi", now: "Edirne, Türkiye" },
  { id: "filibe", name: "Filibe", aliases: ["Plovdiv"], c: [24.75, 42.15], then: "Doğu Rumeli'nin merkezi (1878–1885)", now: "Plovdiv, Bulgaristan" },
  { id: "adana", name: "Adana", aliases: [], c: [35.32, 37.0], then: "Adana vilayetinin merkezi; pamuk", now: "Adana, Türkiye" },
  { id: "diyarbakir", name: "Diyarbakır", aliases: ["Diyarbekir", "Amid"], c: [40.23, 37.91], then: "Diyarbekir vilayetinin merkezi", now: "Diyarbakır, Türkiye" },
];

const byId = new Map(GAZETTEER.map((p) => [p.id, p]));

export function getPlace(id: string): Place | undefined {
  return byId.get(id);
}

export function normalizeName(s: string): string {
  return s
    .toLocaleLowerCase("tr")
    .replace(/ı/g, "i")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Resolve free text ("Skopje", "üsküp", "uskup") to a gazetteer id. */
export function resolvePlace(text: string): Place | undefined {
  const n = normalizeName(text);
  if (!n) return undefined;
  if (byId.has(n)) return byId.get(n);
  return GAZETTEER.find((p) => normalizeName(p.name) === n || p.aliases.some((a) => normalizeName(a) === n));
}
