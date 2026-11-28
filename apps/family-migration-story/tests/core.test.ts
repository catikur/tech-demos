import { describe, expect, test } from "bun:test";
import { hedge, weakest } from "../src/core/confidence.ts";
import { direction, fitView, haversineKm, project, routePath } from "../src/core/geo.ts";
import { runPipeline } from "../src/core/pipeline.ts";
import { LOOKBACK, buildDossier, inferMoves, presenceWindows, residences } from "../src/core/research.ts";
import { buildStory, eraOf } from "../src/core/story.ts";
import { buildTimeline } from "../src/core/timeline.ts";
import { ancestorPaths, computeBranches, formalRelation, generations, kinship, origins, validateTree } from "../src/core/tree.ts";
import { formatDate, formatKm, lastNumberWord, lowerFirst, shareWords, withCase, yearWithCase } from "../src/core/turkish.ts";
import type { FamilyTree } from "../src/core/types.ts";
import { buildVault, chipTitle, frontmatter, safeName } from "../src/core/vault.ts";
import { crc32, createZip, readZip } from "../src/core/zip.ts";
import { EXAMPLE_FAMILY } from "../src/data/example-family.ts";
import { GAZETTEER, resolvePlace } from "../src/data/gazetteer.ts";
import { KNOWLEDGE } from "../src/data/knowledge.ts";

const clone = (t: FamilyTree): FamilyTree => structuredClone(t);

describe("turkish suffixes", () => {
  test("place names take harmonised case suffixes", () => {
    expect(withCase("Kars", "loc")).toBe("Kars'ta");
    expect(withCase("Üsküp", "loc")).toBe("Üsküp'te");
    expect(withCase("Bursa", "loc")).toBe("Bursa'da");
    expect(withCase("Kandiye", "abl")).toBe("Kandiye'den");
    expect(withCase("Ayvalık", "abl")).toBe("Ayvalık'tan");
    expect(withCase("Ankara", "dat")).toBe("Ankara'ya");
    expect(withCase("Üsküp", "dat")).toBe("Üsküp'e");
    expect(withCase("Kars", "dat")).toBe("Kars'a");
  });

  test("years take suffixes from how they are read aloud", () => {
    expect(lastNumberWord(1913)).toBe("üç");
    expect(lastNumberWord(1960)).toBe("altmış");
    expect(lastNumberWord(2000)).toBe("bin");
    expect(yearWithCase(1898, "loc")).toBe("1898'de");
    expect(yearWithCase(1913, "loc")).toBe("1913'te");
    expect(yearWithCase(1940, "loc")).toBe("1940'ta");
    expect(yearWithCase(1906, "loc")).toBe("1906'da");
    expect(yearWithCase(1924, "abl")).toBe("1924'ten");
    expect(yearWithCase(1930, "dat")).toBe("1930'a");
    expect(yearWithCase(1922, "dat")).toBe("1922'ye");
  });

  test("dates, distances and fractions", () => {
    expect(formatDate("1912-10-26")).toBe("26 Ekim 1912");
    expect(formatDate("1934")).toBe("1934");
    expect(formatKm(1234)).toBe("1.250");
    expect(formatKm(87)).toBe("90");
    expect(shareWords(0.5)).toBe("yarısı");
    expect(shareWords(0.25)).toBe("dörtte biri");
    expect(shareWords(0.3)).toBe("yüzde 30 kadarı");
  });

  test("lowerFirst keeps proper nouns", () => {
    const nouns = new Set(["Kandiye"]);
    expect(lowerFirst("Kandiye'nin ticareti", nouns)).toBe("Kandiye'nin ticareti");
    expect(lowerFirst("Zeytinyağı kaldı", nouns)).toBe("zeytinyağı kaldı");
    expect(lowerFirst("1898'de Girit", nouns)).toBe("1898'de Girit");
  });
});

describe("confidence", () => {
  test("narration hedges by confidence level", () => {
    const nouns = new Set(["Osman"]);
    expect(hedge("Sırp ordusu girdi.", "belgeli")).toBe("Sırp ordusu girdi.");
    expect(hedge("Zeytinyağı başlıca geçim kaynağıydı.", "olasi")).toBe("Büyük olasılıkla, zeytinyağı başlıca geçim kaynağıydı.");
    expect(hedge("Osman vapura bindi.", "aile", nouns)).toBe("Ailede anlatılana göre Osman vapura bindi.");
    expect(hedge("Taşındılar.", "tahmin")).toBe("Belki de taşındılar.");
  });

  test("already-hedged text is not hedged twice", () => {
    expect(hedge("Kayıtlar, muhacirlerin yerleştiğini gösteriyor.", "olasi")).toBe("Kayıtlar, muhacirlerin yerleştiğini gösteriyor.");
    expect(hedge("Nermin belki de taşındı.", "tahmin")).toBe("Nermin belki de taşındı.");
  });

  test("weakest picks the least certain level", () => {
    expect(weakest(["belgeli", "olasi"])).toBe("olasi");
    expect(weakest(["belgeli", "tahmin", "aile"])).toBe("tahmin");
  });
});

describe("family tree", () => {
  test("example family is valid", () => {
    expect(validateTree(EXAMPLE_FAMILY)).toEqual([]);
  });

  test("validation catches broken trees", () => {
    const t = clone(EXAMPLE_FAMILY);
    t.people.find((p) => p.id === "pF")!.father = "nobody";
    t.people.find((p) => p.id === "pM")!.birth.year = 1945;
    t.people.find((p) => p.id === "pFF")!.birth.place = "Atlantis";
    const msgs = validateTree(t).map((i) => `${i.level}:${i.message}`);
    expect(msgs.some((m) => m.startsWith("hata") && m.includes("baba kaydı bulunamadı"))).toBe(true);
    expect(msgs.some((m) => m.startsWith("hata") && m.includes("en az 13 yaş"))).toBe(true);
    expect(msgs.some((m) => m.startsWith("uyari") && m.includes("Atlantis"))).toBe(true);
  });

  test("validation catches cycles", () => {
    const t = clone(EXAMPLE_FAMILY);
    t.people.find((p) => p.id === "pFFF")!.father = "p0";
    expect(validateTree(t).some((i) => i.message.includes("döngü"))).toBe(true);
  });

  test("generations and relation labels", () => {
    const gens = generations(EXAMPLE_FAMILY);
    expect(gens.get("p0")).toBe(0);
    expect(gens.get("pFM")).toBe(2);
    expect(gens.get("pFFF")).toBe(3);
    expect(ancestorPaths(EXAMPLE_FAMILY).get("pMFF")).toBe("MFF");
    expect(formalRelation("FM")).toBe("Babasının Annesi");
    expect(formalRelation("MFF")).toBe("Annesinin Babasının Babası");
    expect(kinship("FM", "K")).toBe("babaannen");
    expect(kinship("MM", "K")).toBe("anneannen");
    expect(kinship("FFF", "E")).toBe("büyük deden");
    expect(kinship("FFMM", "K")).toBe("büyük büyük annen");
  });

  test("origins split each person half father, half mother", () => {
    const o = origins(EXAMPLE_FAMILY);
    expect(o).toEqual([
      { place: "kars", share: 0.5 },
      { place: "kandiye", share: 0.25 },
      { place: "uskup", share: 0.25 },
    ]);
    expect(o.reduce((n, x) => n + x.share, 0)).toBeCloseTo(1);
  });

  test("branches follow grandparent slots and merge on the same root", () => {
    const { branches, personBranch } = computeBranches(EXAMPLE_FAMILY);
    expect(branches.map((b) => b.label)).toEqual(["Baba tarafı · Üsküp", "Babaanne tarafı · Kandiye", "Anne tarafı · Kars", "Ortak · bugüne"]);
    expect(personBranch.get("pMM")).toBe(personBranch.get("pMF"));
    expect(personBranch.get("p0")).toBe("ortak");
  });

  test("gazetteer resolves aliases and Turkish spellings", () => {
    expect(resolvePlace("Skopje")?.id).toBe("uskup");
    expect(resolvePlace("uskup")?.id).toBe("uskup");
    expect(resolvePlace("İZMİR")?.id).toBe("izmir");
    expect(resolvePlace("Heraklion")?.id).toBe("kandiye");
    expect(resolvePlace("Narnia")).toBeUndefined();
  });
});

describe("research (mock)", () => {
  const dossier = buildDossier(EXAMPLE_FAMILY);

  test("moves come from births elsewhere; stories set year and via", () => {
    const moves = inferMoves(EXAMPLE_FAMILY);
    const usk = moves.find((m) => m.from === "uskup")!;
    expect(usk).toMatchObject({ to: "bursa", year: 1913, confidence: "aile", sea: true, via: ["selanik", "mudanya"] });
    expect(usk.people.sort()).toEqual(["pFFF", "pFFM"]);
    const kerem = moves.find((m) => m.people.includes("pF"))!;
    expect(kerem).toMatchObject({ from: "bursa", to: "ankara", year: 1993, confidence: "tahmin" });
    expect(moves.find((m) => m.from === "kars")!.people.sort()).toEqual(["pMF", "pMM"]);
  });

  test("presence windows span the years the family lived there", () => {
    const w = presenceWindows(residences(EXAMPLE_FAMILY, inferMoves(EXAMPLE_FAMILY)));
    expect(w.find((x) => x.place === "uskup")).toMatchObject({ from: 1901, to: 1913 });
    expect(w.find((x) => x.place === "ankara")!.from).toBe(1962);
  });

  test("findings outside the family's years are skipped", () => {
    const ids = new Set(dossier.findings.map((f) => f.id));
    expect(ids.has("k-usk-1912")).toBe(true);
    expect(ids.has("k-usk-1963")).toBe(false);
    expect(ids.has("k-bur-1855")).toBe(false);
    expect(ids.has("k-kar-1878")).toBe(true);
    expect(dossier.skipped).toBeGreaterThanOrEqual(3);
    for (const f of dossier.findings.filter((f) => f.origin === "arsiv" && f.place !== "*")) {
      const w = dossier.places.find((p) => p.place === f.place);
      if (w) expect(f.year).toBeGreaterThanOrEqual(w.from - LOOKBACK);
    }
  });

  test("transit places are researched for the year of the journey", () => {
    expect(dossier.findings.find((f) => f.id === "k-sel-port")?.people.sort()).toEqual(["pFFF", "pFFM"]);
  });

  test("every confidence level is represented and stories stay aile anlatısı", () => {
    const levels = new Set(dossier.findings.map((f) => f.confidence));
    expect([...levels].sort()).toEqual(["aile", "belgeli", "olasi", "tahmin"]);
    for (const s of EXAMPLE_FAMILY.stories) expect(dossier.findings.find((f) => f.id === `f-${s.id}`)?.confidence).toBe("aile");
  });

  test("surname law yields one tahmin per surname alive in 1934", () => {
    const sur = dossier.findings.filter((f) => f.id.startsWith("f-soyadi-"));
    expect(sur.map((f) => f.text.match(/"(.+?)"/)?.[1]).sort()).toEqual(["Aydın", "Zeytinci", "Örnek"]);
    expect(sur.every((f) => f.confidence === "tahmin")).toBe(true);
  });

  test("every cited source exists and is flagged as mock", () => {
    const ids = new Set(dossier.sources.map((s) => s.id));
    for (const f of dossier.findings) for (const s of f.sources) expect(ids.has(s)).toBe(true);
    expect(dossier.sources.every((s) => s.mock)).toBe(true);
  });

  test("research queries never contain personal names", () => {
    const names = EXAMPLE_FAMILY.people.flatMap((p) => [p.given, p.surname]);
    expect(dossier.log.length).toBeGreaterThan(20);
    for (const entry of dossier.log) for (const n of names) expect(entry.query.includes(n)).toBe(false);
  });

  test("open questions name unknown parents, guessed moves and stories", () => {
    const q = dossier.questions.join("\n");
    expect(q).toContain("Osman, Hatice: anne babası bilinmiyor");
    expect(q).toContain("Kerem Örnek: Bursa'dan Ankara'ya geçiş yılı belgelenmeli");
    expect(dossier.questions.filter((x) => x.startsWith("Aile anlatısı")).length).toBe(EXAMPLE_FAMILY.stories.length);
  });

  test("an unknown place still produces a dossier and a question", () => {
    const t = clone(EXAMPLE_FAMILY);
    t.people.find((p) => p.id === "pMFF")!.birth.place = "Sarıkamış köyü";
    const d = buildDossier(t);
    expect(d.questions.some((q) => q.includes("Sarıkamış köyü"))).toBe(true);
    expect(d.log.filter((l) => l.query.includes("Sarıkamış")).every((l) => l.hits === 0)).toBe(true);
  });

  test("knowledge base points only at gazetteer places", () => {
    const ids = new Set(GAZETTEER.map((p) => p.id));
    for (const k of KNOWLEDGE) expect(k.place === "*" || ids.has(k.place)).toBe(true);
  });
});

describe("timeline", () => {
  test("joins family and world events in order", () => {
    const tl = buildTimeline(EXAMPLE_FAMILY, buildDossier(EXAMPLE_FAMILY));
    const years = tl.map((e) => e.year);
    expect([...years].sort((a, b) => a - b)).toEqual(years);
    const kinds = new Set(tl.map((e) => e.kind));
    for (const k of ["dogum", "olum", "goc", "yer", "dunya", "turkiye"]) expect(kinds.has(k as never)).toBe(true);
    const i1912 = tl.findIndex((e) => e.ref === "w-1912");
    const iSerb = tl.findIndex((e) => e.ref === "k-usk-1912");
    expect(i1912).toBeLessThan(iSerb);
  });
});

describe("story", () => {
  const dossier = buildDossier(EXAMPLE_FAMILY);
  const { scenes } = buildStory(EXAMPLE_FAMILY, dossier);

  test("eras", () => {
    expect(eraOf(1900)).toBe(0);
    expect(eraOf(1912)).toBe(1);
    expect(eraOf(1934)).toBe(2);
    expect(eraOf(1994)).toBe(3);
  });

  test("one interleaved chronology with chapter cards", () => {
    expect(scenes.length).toBeGreaterThan(12);
    expect(scenes.filter((s) => s.card).map((s) => s.card!.title)).toEqual(["İmparatorluk", "Savaşlar ve mübadele", "Yeni yurt", "Buluşma", "Bugün"]);
    const branchesInOrder = scenes.map((s) => s.branch);
    const switches = branchesInOrder.filter((b, i) => i > 0 && b !== branchesInOrder[i - 1]).length;
    expect(switches).toBeGreaterThan(5);
  });

  test("branch switches inside an era get an 'o sırada…' transition", () => {
    const t = scenes.filter((s) => s.transition);
    expect(t.length).toBeGreaterThan(4);
    for (const s of t) {
      expect(s.transition!.startsWith("O sırada")).toBe(true);
      expect(s.say[0]).toBe(s.transition!);
    }
    expect(scenes.some((s) => /O sırada, [\d.]+ km doğuda, Kars'ta…/.test(s.transition ?? ""))).toBe(true);
  });

  test("migration scenes draw routes; guesses are dotted", () => {
    const routes = scenes.flatMap((s) => (s.all ? [] : s.routes));
    expect(routes.length).toBe(dossier.moves.length);
    expect(routes.every((r) => r.dotted)).toBe(true);
    expect(routes.some((r) => r.sea)).toBe(true);
  });

  test("narration hedges match the dossier", () => {
    const lines = scenes.flatMap((s) => s.say);
    expect(lines.some((l) => l.startsWith("Ailede anlatılana göre Osman ile Hatice"))).toBe(true);
    expect(lines.some((l) => l.startsWith("Büyük olasılıkla, Kandiye'nin"))).toBe(true);
    expect(lines.some((l) => l === "Büyük deden Osman 1901'de Üsküp'te doğdu.")).toBe(true);
    expect(lines.every((l) => l.length < 260)).toBe(true);
    expect(scenes.every((s) => s.say.length > 0 && s.say.length <= 6)).toBe(true);
  });

  test("closing scene lights everything and reads the origins", () => {
    const last = scenes[scenes.length - 1]!;
    expect(last.all).toBe(true);
    expect(last.say[0]).toBe("1994'te sen, Deniz, Ankara'da doğdun.");
    expect(last.say[1]).toBe("Köklerinin yarısı Kars'tan, dörtte biri Kandiye'den, dörtte biri Üsküp'ten geliyor.");
  });

  test("parents' scenes come after the grandparents' arrivals", () => {
    const idx = (pred: (s: (typeof scenes)[number]) => boolean) => scenes.findIndex(pred);
    expect(idx((s) => s.say.some((l) => l.includes("Annen Selin")))).toBeLessThan(idx((s) => s.routes.some((r) => r.from === "bursa" && r.to === "ankara") && !s.all));
  });
});

describe("geo", () => {
  test("projection keeps west-left, north-up", () => {
    const [x1, y1] = project([21.43, 42.0]);
    const [x2, y2] = project([43.1, 40.6]);
    expect(x2).toBeGreaterThan(x1);
    expect(y2).toBeGreaterThan(y1);
  });

  test("distance and direction", () => {
    const uskup: [number, number] = [21.43, 42.0];
    const kars: [number, number] = [43.1, 40.6];
    expect(haversineKm(uskup, kars)).toBeGreaterThan(1700);
    expect(haversineKm(uskup, kars)).toBeLessThan(1900);
    expect(direction(uskup, kars)).toBe("doğuda");
    expect(direction([29.06, 40.19], [25.13, 35.34])).toBe("güneybatıda");
  });

  test("routes and camera", () => {
    expect(routePath([[21.43, 42], [22.94, 40.64], [29.06, 40.19]]).match(/Q/g)?.length).toBe(2);
    const v = fitView([[21.43, 42], [29.06, 40.19]], 16 / 9);
    expect(v.w / v.h).toBeCloseTo(16 / 9);
    const [x, y] = project([21.43, 42]);
    expect(x).toBeGreaterThan(v.x);
    expect(y).toBeGreaterThan(v.y);
  });
});

describe("vault + zip", () => {
  const r = runPipeline(EXAMPLE_FAMILY);
  const byPath = new Map(r.vault.map((f) => [f.path, f.content]));
  const basenames = new Set(r.vault.map((f) => f.path.split("/").pop()!.replace(/\.md$/, "")));

  test("frontmatter and safe names", () => {
    expect(frontmatter({ a: "x", b: 2, c: ["[[A]]"], d: undefined, e: null })).toBe('---\na: "x"\nb: 2\nc: \n  - "[[A]]"\ne: null\n---\n');
    expect(safeName('Kaynak: "a/b" #1 [x]')).toBe("Kaynak ab 1 x");
    expect(chipTitle({ chip: "26 Ekim 1912 · Sırp ordusu Üsküp'te", text: "" })).toBe("Sırp ordusu Üsküp'te");
    expect(chipTitle({ chip: '"Örnek" soyadı · 1934–36?', text: "" })).toBe('"Örnek" soyadı');
  });

  test("one note per person, place, finding, source and scene", () => {
    const count = (dir: string) => r.vault.filter((f) => f.path.includes(`/${dir}/`)).length;
    expect(count("Kişiler")).toBe(EXAMPLE_FAMILY.people.length);
    expect(count("Bulgular")).toBe(r.dossier.findings.length);
    expect(count("Kaynaklar")).toBe(r.dossier.sources.length);
    expect(count("Hikâye")).toBe(r.story.scenes.length);
    expect(byPath.has("Örnek ailesi/00 Ana Sayfa.md")).toBe(true);
    expect(byPath.has("Örnek ailesi/Soy Ağacı.canvas")).toBe(true);
  });

  test("every wikilink resolves to a note in the vault", () => {
    const links = r.vault.flatMap((f) => [...f.content.matchAll(/\[\[([^\]|]+)(\|[^\]]+)?\]\]/g)].map((m) => m[1]!));
    expect(links.length).toBeGreaterThan(200);
    for (const l of links) expect(basenames.has(l) || basenames.has(l.replace(/\.canvas$/, "")) ? l : `missing: ${l}`).toBe(l);
  });

  test("person note carries structured frontmatter", () => {
    const osman = byPath.get("Örnek ailesi/Kişiler/Osman Örnek.md")!;
    expect(osman).toContain('dogum_yeri: "[[Üsküp]]"');
    expect(osman).toContain('yakinlik: "Babasının Babasının Babası"');
    expect(osman).toContain("- [[Rıza Örnek]]");
  });

  test("canvas is valid JSON Canvas pointing at person notes", () => {
    const canvas = JSON.parse(byPath.get("Örnek ailesi/Soy Ağacı.canvas")!) as { nodes: { id: string; file: string; y: number }[]; edges: { fromNode: string; toNode: string }[] };
    expect(canvas.nodes.length).toBe(EXAMPLE_FAMILY.people.length);
    for (const n of canvas.nodes) expect(byPath.has(n.file)).toBe(true);
    expect(canvas.edges.length).toBe(11);
    const y = new Map(canvas.nodes.map((n) => [n.id, n.y]));
    for (const e of canvas.edges) expect(y.get(e.fromNode)!).toBeLessThan(y.get(e.toNode)!);
  });

  test("crc32 matches the reference value", () => {
    expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926);
  });

  test("zip round-trips UTF-8 names and contents", () => {
    const enc = new TextEncoder();
    const dec = new TextDecoder();
    const zip = createZip(r.vault.map((f) => ({ path: f.path, data: enc.encode(f.content) })));
    const back = readZip(zip);
    expect(back.length).toBe(r.vault.length);
    for (const [i, e] of back.entries()) {
      expect(e.path).toBe(r.vault[i]!.path);
      expect(dec.decode(e.data)).toBe(r.vault[i]!.content);
    }
  });

  test("pipeline is deterministic", () => {
    const a = buildVault({ tree: EXAMPLE_FAMILY, dossier: r.dossier, timeline: r.timeline, scenes: r.story.scenes });
    expect(runPipeline(EXAMPLE_FAMILY).vault).toEqual(a);
  });
});

describe("hand-entered tree", () => {
  test("a small two-generation tree runs end to end", () => {
    const t: FamilyTree = {
      title: "Deneme ailesi",
      subject: "a",
      fictional: true,
      people: [
        { id: "a", given: "Ece", surname: "Deneme", sex: "K", birth: { year: 1990, place: "izmir" }, father: "b", mother: "c" },
        { id: "b", given: "Ali", surname: "Deneme", sex: "E", birth: { year: 1960, place: "trabzon" } },
        { id: "c", given: "Ayla", surname: "Deneme", sex: "K", birth: { year: 1962, place: "izmir" } },
      ],
      stories: [],
    };
    const r = runPipeline(t);
    expect(r.issues).toEqual([]);
    expect(r.dossier.moves).toHaveLength(1);
    expect(r.dossier.moves[0]).toMatchObject({ from: "trabzon", to: "izmir", confidence: "tahmin" });
    expect(origins(t)).toEqual([
      { place: "izmir", share: 0.5 },
      { place: "trabzon", share: 0.5 },
    ]);
    expect(r.story.scenes.at(-1)!.say[0]).toBe("1990'da sen, Ece, İzmir'de doğdun.");
    expect(r.vault.some((f) => f.path === "Deneme ailesi/Kişiler/Ali Deneme.md")).toBe(true);
  });
});
