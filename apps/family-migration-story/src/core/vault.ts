import { getPlace } from "../data/gazetteer.ts";
import { CONFIDENCE_META } from "./confidence.ts";
import { NOW, inferMoves, residences } from "./research.ts";
import type { TimelineEntry } from "./timeline.ts";
import { SHARED_BRANCH, ancestorPaths, computeBranches, formalRelation, fullName, kinship, origins, placeName } from "./tree.ts";
import { formatDate } from "./turkish.ts";
import type { Dossier, FamilyTree, Finding, Scene, VaultFile } from "./types.ts";

type Yaml = string | number | boolean | null | Yaml[];

function yamlValue(v: Yaml): string {
  if (v === null) return "null";
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  if (Array.isArray(v)) return v.length ? `\n${v.map((x) => `  - ${yamlValue(x)}`).join("\n")}` : "[]";
  return JSON.stringify(v);
}

export function frontmatter(fields: Record<string, Yaml | undefined>): string {
  const lines = Object.entries(fields)
    .filter((e): e is [string, Yaml] => e[1] !== undefined)
    .map(([k, v]) => `${k}: ${yamlValue(v)}`);
  return `---\n${lines.join("\n")}\n---\n`;
}

/** Obsidian forbids these in note names; they would also break [[wikilinks]]. */
export function safeName(s: string): string {
  return s
    .replace(/[\\/:*?"<>|#^[\]]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 100)
    .trim();
}

export function link(name: string, alias?: string): string {
  return alias && alias !== name ? `[[${name}|${alias}]]` : `[[${name}]]`;
}

function uniqueNamer() {
  const used = new Set<string>();
  return (raw: string) => {
    const base = safeName(raw) || "adsız";
    let name = base;
    for (let i = 2; used.has(name.toLocaleLowerCase("tr")); i++) name = `${base} (${i})`;
    used.add(name.toLocaleLowerCase("tr"));
    return name;
  };
}

export const TIMELINE_LABEL: Record<TimelineEntry["kind"], string> = {
  dogum: "doğum",
  olum: "ölüm",
  goc: "göç",
  yer: "yer",
  dunya: "dünya",
  turkiye: "Türkiye",
};

/** The wordiest part of a fact chip ("26 Ekim 1912 · Sırp ordusu Üsküp'te" → "Sırp ordusu Üsküp'te"). */
export function chipTitle(f: Pick<Finding, "chip" | "text">): string {
  if (!f.chip) return f.text.split(/\s+/).slice(0, 6).join(" ");
  const parts = f.chip.split("·").map((s) => s.trim()).filter(Boolean);
  const digits = (s: string) => (s.match(/\d/g) ?? []).length;
  return parts.reduce((best, p) => (digits(p) < digits(best) ? p : best), parts[0] ?? f.chip);
}

export interface VaultInput {
  tree: FamilyTree;
  dossier: Dossier;
  timeline: TimelineEntry[];
  scenes: Scene[];
}

export function buildVault({ tree, dossier, timeline, scenes }: VaultInput, root = safeName(tree.title.split(":")[0] ?? "Aile")): VaultFile[] {
  const files: VaultFile[] = [];
  const paths = ancestorPaths(tree);
  const { branches, personBranch } = computeBranches(tree);
  const branchLabel = new Map(branches.map((b) => [b.id, b.label]));
  const segments = residences(tree, inferMoves(tree));
  const name = uniqueNamer();

  const personNote = new Map(tree.people.map((p) => [p.id, name(fullName(p))]));
  const placeIds = [...new Set([...dossier.places.map((w) => w.place), ...dossier.moves.flatMap((m) => m.via)])];
  const placeNote = new Map(placeIds.map((id) => [id, name(placeName(id))]));
  const sourceNote = new Map<string, string>(dossier.sources.map((s) => [s.id, name(s.title)]));
  const findingNote = new Map<string, string>(
    dossier.findings.map((f) => {
      return [f.id, name(`${f.year} ${chipTitle(f)}`)];
    }),
  );
  const sceneNote = new Map(scenes.map((s, i) => [s.id, name(`${String(i + 1).padStart(2, "0")} ${s.title}`)]));

  const P = (id: string | null | undefined) => (id && personNote.has(id) ? link(personNote.get(id)!) : null);
  const L = (id: string) => (placeNote.has(id) ? link(placeNote.get(id)!) : placeName(id));
  const add = (dir: string, note: string, content: string) => files.push({ path: `${root}/${dir ? `${dir}/` : ""}${note}.md`, content });
  const badge = (f: Pick<Finding, "confidence">) => `\`${CONFIDENCE_META[f.confidence].label}\``;

  for (const p of tree.people) {
    const path = paths.get(p.id);
    const mine = dossier.findings.filter((f) => f.people.includes(p.id));
    const homes = segments.filter((s) => s.person === p.id);
    const kids = tree.people.filter((c) => c.father === p.id || c.mother === p.id);
    const body = [
      `# ${fullName(p)}`,
      "",
      path !== undefined ? `${formalRelation(path)} · ${kinship(path, p.sex)}` : "Ağaçta özneye bağlı değil.",
      "",
      "## Yaşadığı yerler",
      ...homes.map((h) => `- ${L(h.place)} · ${h.from}–${h.to === NOW && !p.death ? "bugün" : h.to}`),
      "",
      ...(kids.length ? ["## Çocukları", ...kids.map((c) => `- ${P(c.id)}`), ""] : []),
      "## Bulgular",
      ...(mine.length ? mine.map((f) => `- ${badge(f)} ${link(findingNote.get(f.id)!)}`) : ["- (henüz yok)"]),
    ];
    add(
      "Kişiler",
      personNote.get(p.id)!,
      frontmatter({
        tur: "kisi",
        ad: p.given,
        soyad: p.surname,
        cinsiyet: p.sex === "E" ? "erkek" : "kadın",
        dogum: p.birth.year,
        dogum_yeri: L(p.birth.place),
        olum: p.death?.year ?? null,
        kusak: path?.length ?? null,
        yakinlik: path !== undefined ? formalRelation(path) : null,
        dal: branchLabel.get(personBranch.get(p.id) ?? SHARED_BRANCH.id) ?? null,
        baba: P(p.father),
        anne: P(p.mother),
        kurgusal: tree.fictional,
        tags: ["aile-goc/kisi"],
      }) + body.join("\n") + "\n",
    );
  }

  for (const id of placeIds) {
    const place = getPlace(id);
    const window = dossier.places.find((w) => w.place === id);
    const mine = dossier.findings.filter((f) => f.place === id);
    const body = [
      `# ${placeName(id)}`,
      "",
      place?.summary ?? "",
      "",
      `- **O zaman:** ${place?.then ?? "bilinmiyor"}`,
      `- **Bugün:** ${place?.now ?? "bilinmiyor"}`,
      window ? `- **Aile burada:** ${window.from}–${window.to >= NOW ? "bugün" : window.to}` : "- **Aile burada:** yalnızca geçiş noktası",
      "",
      "## Kişiler",
      ...(window ? window.people.map((pid) => `- ${P(pid)}`) : ["- (geçiş)"]),
      "",
      "## Bulgular",
      ...mine.map((f) => `- ${f.year} ${badge(f)} ${link(findingNote.get(f.id)!)}`),
    ];
    add(
      "Yerler",
      placeNote.get(id)!,
      frontmatter({
        tur: "yer",
        ad: placeName(id),
        diger_adlar: place?.aliases ?? [],
        koordinat: place ? [place.c[1], place.c[0]] : null,
        o_zaman: place?.then ?? null,
        bugun: place?.now ?? null,
        yillar: window ? `${window.from}–${window.to}` : null,
        tags: ["aile-goc/yer"],
      }) + body.join("\n") + "\n",
    );
  }

  for (const f of dossier.findings) {
    const meta = CONFIDENCE_META[f.confidence];
    const body = [
      `# ${findingNote.get(f.id)}`,
      "",
      `> [!${f.confidence === "belgeli" ? "success" : f.confidence === "olasi" ? "info" : f.confidence === "aile" ? "quote" : "question"}] ${meta.label}`,
      `> ${meta.meaning}`,
      "",
      f.text,
      "",
      `- **Yer:** ${f.place === "*" ? "tüm aile" : L(f.place)}`,
      `- **Tarih:** ${f.date ? formatDate(f.date) : f.year}`,
      `- **Kişiler:** ${f.people.map(P).filter(Boolean).join(", ") || "—"}`,
      `- **Kaynaklar:** ${f.sources.map((s) => (sourceNote.has(s) ? link(sourceNote.get(s)!) : s)).join(", ") || "soy ağacından çıkarım"}`,
    ];
    add(
      "Bulgular",
      findingNote.get(f.id)!,
      frontmatter({
        tur: "bulgu",
        guven: f.confidence,
        yil: f.year,
        tarih: f.date ?? null,
        konu: f.topic,
        yer: f.place === "*" ? null : L(f.place),
        kisiler: f.people.map(P).filter((x): x is string => !!x),
        kaynaklar: f.sources.filter((s) => sourceNote.has(s)).map((s) => link(sourceNote.get(s)!)),
        koken: f.origin,
        tags: [`aile-goc/guven/${f.confidence}`],
      }) + body.join("\n") + "\n",
    );
  }

  for (const s of dossier.sources) {
    const cited = dossier.findings.filter((f) => f.sources.includes(s.id));
    add(
      "Kaynaklar",
      sourceNote.get(s.id)!,
      frontmatter({ tur: "kaynak", arsiv: s.kind, mock: s.mock, tags: ["aile-goc/kaynak"] }) +
        [`# ${s.title}`, "", s.note, "", "> [!warning] Demo kaynağı", "> Bu künye temsilîdir; gerçek bir araştırmada arşiv kaydıyla değiştirilmelidir.", "", "## Dayandığı bulgular", ...cited.map((f) => `- ${link(findingNote.get(f.id)!)}`)].join("\n") +
        "\n",
    );
  }

  for (const [i, s] of scenes.entries()) {
    const body = [
      `# ${s.title}`,
      "",
      `**${s.years}** · ${branchLabel.get(s.branch) ?? s.branch}`,
      "",
      ...(s.card ? [`> [!abstract] ${s.card.kick} · ${s.card.title}`, `> ${s.card.sub}`, ""] : []),
      "## Anlatım",
      ...s.say.map((l) => `- ${l}`),
      "",
      "## Ekranda",
      ...s.facts.map((f) => `- ${f.text}`),
      "",
      `Yerler: ${s.focus.map(L).join(", ")}`,
      "",
      [i > 0 ? `← ${link(sceneNote.get(scenes[i - 1]!.id)!)}` : "", i < scenes.length - 1 ? `${link(sceneNote.get(scenes[i + 1]!.id)!)} →` : ""].filter(Boolean).join(" · "),
    ];
    add("Hikâye", sceneNote.get(s.id)!, frontmatter({ tur: "sahne", sira: i + 1, yillar: s.years, dal: branchLabel.get(s.branch) ?? s.branch, tags: ["aile-goc/sahne"] }) + body.join("\n") + "\n");
  }

  const tl = [
    "# Zaman Çizelgesi",
    "",
    "Aile olayları ile dünya ve Türkiye olayları tek çizgide.",
    "",
    ...timeline.map((e) => {
      const when = e.date ? formatDate(e.date) : String(e.year);
      const icon = `*${TIMELINE_LABEL[e.kind]}*`;
      const conf = e.confidence ? ` \`${CONFIDENCE_META[e.confidence].label}\`` : "";
      const who = e.people.length && (e.kind === "dogum" || e.kind === "olum" || e.kind === "goc") ? ` (${e.people.map(P).filter(Boolean).join(", ")})` : "";
      return `- **${when}** ${icon} ${e.text}${who}${conf}`;
    }),
  ];
  add("", "Zaman Çizelgesi", frontmatter({ tur: "zaman-cizelgesi", tags: ["aile-goc"] }) + tl.join("\n") + "\n");

  add("", "Açık Sorular", frontmatter({ tur: "sorular", tags: ["aile-goc"] }) + ["# Açık Sorular", "", ...dossier.questions.map((q) => `- [ ] ${q}`)].join("\n") + "\n");

  const shares = origins(tree);
  const subject = tree.people.find((p) => p.id === tree.subject);
  const moc = [
    `# ${tree.title}`,
    "",
    tree.fictional ? "> [!note] Kurgusal aile\n> Kişiler uydurmadır; yerler ve dönem bilgileri gerçektir; kaynak künyeleri temsilîdir.\n" : "",
    `Özne: ${P(tree.subject) ?? "—"}${subject ? ` (${subject.birth.year})` : ""}`,
    "",
    "## Köken dağılımı",
    ...shares.map((o) => `- ${L(o.place)} · %${Math.round(o.share * 100)}`),
    "",
    "## Kişiler (kuşaklara göre)",
    ...[...tree.people].sort((a, b) => (paths.get(a.id)?.length ?? 99) - (paths.get(b.id)?.length ?? 99) || a.birth.year - b.birth.year).map((p) => `- ${P(p.id)} · ${p.birth.year}`),
    "",
    "## Yerler",
    ...placeIds.map((id) => `- ${L(id)}`),
    "",
    "## Hikâye",
    ...scenes.map((s) => `- ${link(sceneNote.get(s.id)!)} · ${s.years}`),
    "",
    "## Diğer",
    `- ${link("Zaman Çizelgesi")}`,
    `- ${link("Açık Sorular")}`,
    `- ![[Soy Ağacı.canvas]]`,
    "",
    "## Güven dereceleri",
    ...(Object.keys(CONFIDENCE_META) as (keyof typeof CONFIDENCE_META)[]).map((k) => `- \`${CONFIDENCE_META[k].label}\` — ${CONFIDENCE_META[k].meaning} (${dossier.findings.filter((f) => f.confidence === k).length} bulgu)`),
  ];
  add(
    "",
    "00 Ana Sayfa",
    frontmatter({ tur: "harita", aile: tree.title, kurgusal: tree.fictional, kisi_sayisi: tree.people.length, bulgu_sayisi: dossier.findings.length, tags: ["aile-goc"] }) + moc.join("\n") + "\n",
  );

  files.push({ path: `${root}/Soy Ağacı.canvas`, content: JSON.stringify(familyCanvas(tree, root, personNote), null, 2) });
  return files.sort((a, b) => a.path.localeCompare(b.path, "tr"));
}

export interface CanvasData {
  nodes: { id: string; type: "file"; file: string; x: number; y: number; width: number; height: number; color?: string }[];
  edges: { id: string; fromNode: string; fromSide: "top" | "bottom"; toNode: string; toSide: "top" | "bottom" }[];
}

/** JSON Canvas 1.0: ancestors fan out upwards from the subject, one row per generation. */
export function familyCanvas(tree: FamilyTree, root: string, personNote: Map<string, string>): CanvasData {
  const paths = ancestorPaths(tree);
  const maxGen = Math.max(0, ...[...paths.values()].map((p) => p.length));
  const W = 2 ** maxGen * 260;
  const nodes: CanvasData["nodes"] = [];
  for (const [id, path] of paths) {
    const slot = [...path].reduce((n, c) => n * 2 + (c === "M" ? 1 : 0), 0);
    const cols = 2 ** path.length;
    const x = Math.round((slot + 0.5) * (W / cols) - W / 2 - 110);
    nodes.push({ id, type: "file", file: `${root}/Kişiler/${personNote.get(id)}.md`, x, y: -path.length * 220, width: 220, height: 120, color: path === "" ? "6" : path[0] === "F" ? "1" : "5" });
  }
  const edges: CanvasData["edges"] = [];
  for (const p of tree.people) {
    if (!paths.has(p.id)) continue;
    for (const parent of [p.father, p.mother]) if (parent && paths.has(parent)) edges.push({ id: `${parent}-${p.id}`, fromNode: parent, fromSide: "bottom", toNode: p.id, toSide: "top" });
  }
  return { nodes, edges };
}
