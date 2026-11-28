import type { ReactNode } from "react";
import { CONFIDENCE_META } from "../core/confidence.ts";
import type { Confidence, SourceKind, Topic } from "../core/types.ts";

export function Badge({ level, small }: { level: Confidence; small?: boolean }) {
  const meta = CONFIDENCE_META[level];
  return (
    <span className={`badge badge-${level}${small ? " badge-sm" : ""}`} title={meta.meaning} style={{ ["--c" as string]: meta.color }}>
      {meta.label}
    </span>
  );
}

export const ARCHIVE_LABEL: Record<SourceKind, string> = {
  salname: "Salname",
  wikidata: "Wikidata",
  dergipark: "DergiPark",
  "internet-archive": "Internet Archive",
  nufus: "Nüfus sayımı",
  gazete: "Basın",
  aile: "Aile",
  ansiklopedi: "Ansiklopedi",
};

export function Section({ title, kicker, children, actions }: { title: string; kicker?: string; children: ReactNode; actions?: ReactNode }) {
  return (
    <section className="section">
      <header className="section-head">
        <div>
          {kicker && <div className="kicker">{kicker}</div>}
          <h2>{title}</h2>
        </div>
        {actions && <div className="section-actions">{actions}</div>}
      </header>
      {children}
    </section>
  );
}

export function downloadBlob(name: string, data: BlobPart, type: string) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const TOPIC_LABEL: Record<Topic, string> = {
  nufus: "nüfus",
  ekonomi: "ekonomi",
  savas: "savaş",
  sinir: "sınır",
  goc: "göç",
  kanun: "kanun",
  afet: "afet",
  ayna: "aynanın öbür yüzü",
  gundelik: "gündelik hayat",
};
