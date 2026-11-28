import { useState } from "react";
import type { PipelineResult } from "../core/pipeline.ts";
import type { TimelineKind } from "../core/timeline.ts";
import { ancestorPaths, computeBranches, formalRelation, fullName, kinship, origins, placeName } from "../core/tree.ts";
import { formatDate, shareWords, withCase } from "../core/turkish.ts";
import type { FamilyTree } from "../core/types.ts";
import { getPlace } from "../data/gazetteer.ts";
import { ARCHIVE_LABEL, Badge, Section } from "./common.tsx";

const ORIGIN_COLORS = ["#c0552f", "#2a7f8f", "#7a5aa6", "#a08a1f", "#4f7d3a", "#9e3d5c", "#5b6b7a"];

const KIND_LABEL: Record<TimelineKind, string> = {
  dogum: "doğum",
  olum: "ölüm",
  goc: "göç",
  yer: "yer",
  dunya: "dünya",
  turkiye: "Türkiye",
};

export function ReportView({ tree, result, onNext }: { tree: FamilyTree; result: PipelineResult; onNext: () => void }) {
  const [showWorld, setShowWorld] = useState(true);
  const { dossier, timeline } = result;
  const shares = origins(tree);
  const paths = ancestorPaths(tree);
  const { branches, personBranch } = computeBranches(tree);
  const branchColor = new Map(branches.map((b) => [b.id, b.color]));
  const maxGen = Math.max(0, ...[...paths.values()].map((p) => p.length));
  const subject = tree.people.find((p) => p.id === tree.subject);
  const sentence = shares.map((o) => `${shareWords(o.share)} ${withCase(placeName(o.place), "abl")}`).join(", ");

  return (
    <div className="stack report">
      <div className="hero">
        <div>
          <div className="kicker">Aşama 3 · Rapor</div>
          <h2>{tree.title}</h2>
          <p>
            {subject ? `${fullName(subject)} için ${tree.people.length} kişi, ${maxGen + 1} kuşak, ${dossier.places.length} yer ve ${dossier.findings.length} bulgu.` : ""} Eksik ya da yanlış bir şey varsa
            Kayıt aşamasına dönüp düzeltin; rapor anında yeniden üretilir.
          </p>
        </div>
        <div className="hero-actions">
          <button className="btn" onClick={() => print()}>
            Yazdır / PDF
          </button>
          <button className="btn primary" onClick={onNext}>
            Hikâye sahnelerine geç →
          </button>
        </div>
      </div>

      <Section title="Köken dağılımı" kicker="her kişi yarı babası, yarı annesidir">
        <div className="origin-bar">
          {shares.map((o, i) => (
            <div key={o.place} style={{ flex: o.share, background: ORIGIN_COLORS[i % ORIGIN_COLORS.length] }} title={`${placeName(o.place)} %${Math.round(o.share * 100)}`}>
              <span>
                {placeName(o.place)} · %{Math.round(o.share * 100)}
              </span>
            </div>
          ))}
        </div>
        <p className="lead">{subject ? `${subject.given}, köklerinin ${sentence} geliyor.` : ""}</p>
      </Section>

      <Section title="Kuşaklar" kicker={`${maxGen + 1} kuşak`}>
        <div className="generations">
          {Array.from({ length: maxGen + 1 }, (_, g) => maxGen - g).map((g) => (
            <div className="gen-col" key={g}>
              <div className="gen-title">{g === 0 ? "Kendisi" : `${g}. kuşak`}</div>
              {tree.people
                .filter((p) => paths.get(p.id)?.length === g)
                .sort((a, b) => paths.get(a.id)!.localeCompare(paths.get(b.id)!))
                .map((p) => (
                  <div className="person-card" key={p.id} style={{ borderLeftColor: branchColor.get(personBranch.get(p.id) ?? "") }}>
                    <b>{fullName(p)}</b>
                    <span>
                      {p.birth.year}
                      {p.death ? `–${p.death.year}` : ""} · {placeName(p.birth.place)}
                    </span>
                    <span className="muted small">
                      {formalRelation(paths.get(p.id)!)} · {kinship(paths.get(p.id)!, p.sex)}
                    </span>
                  </div>
                ))}
            </div>
          ))}
        </div>
      </Section>

      <Section title="Yerler: o zaman ve bugün" kicker={`${dossier.places.length} yer`}>
        <div className="places-grid">
          {dossier.places.map((w) => {
            const p = getPlace(w.place);
            return (
              <div className="place-card" key={w.place}>
                <h3>{placeName(w.place)}</h3>
                <div className="years-pill">
                  {w.from}–{w.to >= 2026 ? "bugün" : w.to}
                </div>
                <dl>
                  <dt>O zaman</dt>
                  <dd>{p?.then ?? "bilinmiyor"}</dd>
                  <dt>Bugün</dt>
                  <dd>{p?.now ?? "bilinmiyor"}</dd>
                </dl>
                {p?.summary && <p className="small">{p.summary}</p>}
                <div className="people-chips">
                  {w.people.map((id) => (
                    <span key={id} className="person-chip">
                      {tree.people.find((x) => x.id === id)?.given}
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </Section>

      <Section
        title="Zaman çizelgesi"
        kicker="aile olayları ve dünya olayları tek çizgide"
        actions={
          <label className="toggle">
            <input type="checkbox" checked={showWorld} onChange={(e) => setShowWorld(e.target.checked)} /> Dünya ve Türkiye olayları
          </label>
        }
      >
        <ol className="timeline">
          {timeline
            .filter((e) => showWorld || (e.kind !== "dunya" && e.kind !== "turkiye"))
            .map((e, i) => (
              <li key={i} className={`tl tl-${e.kind}`}>
                <span className="tl-when">{e.date ? formatDate(e.date) : e.year}</span>
                <span className={`tl-kind k-${e.kind}`}>{KIND_LABEL[e.kind]}</span>
                <span className="tl-text">
                  {e.text}
                  {e.place && e.kind === "yer" ? <span className="muted"> · {placeName(e.place)}</span> : null}
                </span>
                {e.confidence && e.kind !== "dogum" && e.kind !== "olum" && <Badge level={e.confidence} small />}
              </li>
            ))}
        </ol>
      </Section>

      <div className="grid-2">
        <Section title="Açık sorular" kicker={`${dossier.questions.length} soru`}>
          <ul className="questions">
            {dossier.questions.map((q, i) => (
              <li key={i}>{q}</li>
            ))}
          </ul>
        </Section>
        <Section title="Kaynakça" kicker="temsilî künyeler (mock)">
          <ol className="biblio">
            {dossier.sources.map((s) => (
              <li key={s.id}>
                <b>{ARCHIVE_LABEL[s.kind]}</b> · {s.title}
                <div className="muted small">
                  {s.note} · {dossier.findings.filter((f) => f.sources.includes(s.id)).length} bulgu
                </div>
              </li>
            ))}
          </ol>
        </Section>
      </div>
    </div>
  );
}
