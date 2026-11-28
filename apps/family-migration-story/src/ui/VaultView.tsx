import { Fragment, useMemo, useState, type ReactNode } from "react";
import type { FamilyTree, VaultFile } from "../core/types.ts";
import { safeName } from "../core/vault.ts";
import { createZip } from "../core/zip.ts";
import { downloadBlob } from "./common.tsx";

const FOLDER_ORDER = ["", "Kişiler", "Yerler", "Bulgular", "Kaynaklar", "Hikâye"];

function basename(path: string) {
  return path.split("/").pop()!.replace(/\.md$/, "");
}

function renderLine(line: string, open: (name: string) => void, key: number): ReactNode {
  const parts: ReactNode[] = [];
  const re = /(!?\[\[([^\]|]+)(?:\|([^\]]+))?\]\])|(`[^`]+`)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(line))) {
    if (m.index > last) parts.push(line.slice(last, m.index));
    if (m[1]) {
      const target = m[2]!;
      parts.push(
        <a key={m.index} className="wikilink" onClick={() => open(target)}>
          {m[0]}
        </a>,
      );
    } else if (m[4]) {
      const level = m[4].slice(1, -1);
      parts.push(
        <code key={m.index} className={`inline-badge ib-${level.replace(/\s/g, "-")}`}>
          {m[4]}
        </code>,
      );
    }
    last = m.index + m[0].length;
  }
  if (last < line.length) parts.push(line.slice(last));
  const cls = line.startsWith("# ") ? "md-h1" : line.startsWith("## ") ? "md-h2" : line.startsWith(">") ? "md-quote" : line === "---" ? "md-rule" : "";
  return (
    <div key={key} className={`md-line ${cls}`}>
      {parts.length ? parts : "\u00a0"}
    </div>
  );
}

export function VaultView({ tree, files }: { tree: FamilyTree; files: VaultFile[] }) {
  const root = files[0]?.path.split("/")[0] ?? "vault";
  const [selected, setSelected] = useState(files.find((f) => f.path.endsWith("00 Ana Sayfa.md"))?.path ?? files[0]?.path ?? "");
  const [filter, setFilter] = useState("");
  const byName = useMemo(() => new Map(files.map((f) => [basename(f.path), f.path])), [files]);
  const file = files.find((f) => f.path === selected);
  const folders = useMemo(() => {
    const m = new Map<string, VaultFile[]>();
    for (const f of files) {
      const rel = f.path.slice(root.length + 1);
      const dir = rel.includes("/") ? rel.split("/")[0]! : "";
      if (filter && !rel.toLocaleLowerCase("tr").includes(filter.toLocaleLowerCase("tr"))) continue;
      m.set(dir, [...(m.get(dir) ?? []), f]);
    }
    return [...m].sort((a, b) => FOLDER_ORDER.indexOf(a[0]) - FOLDER_ORDER.indexOf(b[0]));
  }, [files, filter, root]);
  const links = file ? [...file.content.matchAll(/\[\[([^\]|]+)/g)].length : 0;
  const backlinks = file ? files.filter((f) => f.path !== file.path && f.content.includes(`[[${basename(file.path)}`)).length : 0;
  const open = (name: string) => {
    const p = byName.get(name) ?? byName.get(name.replace(/\.canvas$/, "")) ?? files.find((f) => f.path.endsWith(`/${name}`))?.path;
    if (p) setSelected(p);
  };

  const downloadZip = () => {
    const enc = new TextEncoder();
    const zip = createZip(files.map((f) => ({ path: f.path, data: enc.encode(f.content) })));
    downloadBlob(`${safeName(root).toLocaleLowerCase("tr").replace(/\s+/g, "-")}-vault.zip`, zip, "application/zip");
  };

  return (
    <div className="stack">
      <div className="hero">
        <div>
          <div className="kicker">Aşama 5 · Vault</div>
          <h2>Obsidian'a hazır notlar</h2>
          <p>
            Her kişi, yer, bulgu, kaynak ve sahne için frontmatter'lı bir not; aralarında <code>[[wikilink]]</code> bağlantıları, bir ana sayfa ve JSON Canvas soy ağacı. Zip'i açıp klasörü
            bir Obsidian vault'una sürükleyin.
          </p>
        </div>
        <div className="hero-actions">
          <button className="btn primary" onClick={downloadZip}>
            Zip olarak indir ({files.length} dosya)
          </button>
          {file && (
            <button className="btn" onClick={() => downloadBlob(file.path.split("/").pop()!, file.content, "text/markdown")}>
              Bu notu indir
            </button>
          )}
        </div>
      </div>

      <div className="vault">
        <aside className="vault-tree">
          <input placeholder="Notlarda ara…" value={filter} onChange={(e) => setFilter(e.target.value)} />
          <div className="vault-root">{root}/</div>
          {folders.map(([dir, list]) => (
            <Fragment key={dir}>
              {dir && (
                <div className="vault-folder">
                  {dir}/ <span className="muted">{list.length}</span>
                </div>
              )}
              {list.map((f) => (
                <button key={f.path} className={`vault-file${f.path === selected ? " active" : ""}${dir ? " nested" : ""}`} onClick={() => setSelected(f.path)}>
                  {f.path.split("/").pop()}
                </button>
              ))}
            </Fragment>
          ))}
        </aside>
        <div className="vault-preview">
          {file && (
            <>
              <div className="vault-path">
                <code>{file.path}</code>
                <span className="muted small">
                  {links} bağlantı · {backlinks} geri bağlantı
                </span>
              </div>
              <div className="md">{file.path.endsWith(".canvas") ? <pre>{file.content}</pre> : file.content.split("\n").map((l, i) => renderLine(l, open, i))}</div>
            </>
          )}
        </div>
      </div>
      <p className="muted small">Aile: {tree.title} · Tüm notlar tarayıcıda üretilir; hiçbir yere yüklenmez.</p>
    </div>
  );
}
