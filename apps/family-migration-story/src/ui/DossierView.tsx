import { useEffect, useMemo, useRef, useState } from "react";
import { CONFIDENCE_META, CONFIDENCE_ORDER } from "../core/confidence.ts";
import { ARCHIVES } from "../core/research.ts";
import { indexPeople, placeName } from "../core/tree.ts";
import { formatDate } from "../core/turkish.ts";
import type { Confidence, Dossier, FamilyTree } from "../core/types.ts";
import { getPlace } from "../data/gazetteer.ts";
import { ARCHIVE_LABEL, Badge, Section, TOPIC_LABEL } from "./common.tsx";

interface Props {
  tree: FamilyTree;
  dossier: Dossier;
  researched: boolean;
  onResearched: () => void;
  onNext: () => void;
}

const STEP_MS = 70;

export function DossierView({ tree, dossier, researched, onResearched, onNext }: Props) {
  const [shown, setShown] = useState(researched ? dossier.log.length : 0);
  const [running, setRunning] = useState(false);
  const [levels, setLevels] = useState<Set<Confidence>>(new Set(CONFIDENCE_ORDER));
  const [place, setPlace] = useState<string>("");
  const logRef = useRef<HTMLDivElement>(null);
  const people = indexPeople(tree);

  useEffect(() => {
    if (!running) return;
    if (shown >= dossier.log.length) {
      setRunning(false);
      onResearched();
      return;
    }
    const t = setTimeout(() => setShown((n) => n + 1), STEP_MS);
    return () => clearTimeout(t);
  }, [running, shown, dossier.log.length, onResearched]);

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight });
  }, [shown]);

  const visiblePlaces = useMemo(() => new Set(dossier.log.slice(0, shown).map((l) => l.place)), [dossier.log, shown]);
  const done = researched && !running;
  const findings = dossier.findings.filter((f) => levels.has(f.confidence) && (!place || f.place === place) && (done || visiblePlaces.has(f.place)));
  const counts = Object.fromEntries(CONFIDENCE_ORDER.map((c) => [c, dossier.findings.filter((f) => f.confidence === c).length])) as Record<Confidence, number>;
  const sourceById = new Map(dossier.sources.map((s) => [s.id, s]));
  const placeOrder = [...dossier.places.map((w) => w.place), ...dossier.moves.flatMap((m) => m.via)].filter((p, i, a) => a.indexOf(p) === i);
  const groupPlaces = [...placeOrder, "*"].filter((p) => findings.some((f) => f.place === p));

  return (
    <div className="stack">
      <div className="hero">
        <div>
          <div className="kicker">Aşama 2 · Araştırma dosyası</div>
          <h2>Her yer, ailenin orada yaşadığı yıllar için</h2>
          <p>
            Sorgular yalnızca yer adı ve yıl aralığı içerir; kişi adları hiçbir arşive gönderilmez. Bu demoda arşivler uygulamaya gömülü bir <strong>mock bilgi tabanıdır</strong>; her
            bulgu kaynağıyla ve güven derecesiyle yazılır.
          </p>
        </div>
        <div className="hero-actions">
          {!done && (
            <button className="btn primary" disabled={running} onClick={() => { setShown(0); setRunning(true); }}>
              {running ? "Araştırılıyor…" : "Araştırmayı başlat"}
            </button>
          )}
          {running && (
            <button className="btn" onClick={() => setShown(dossier.log.length)}>
              Sona atla
            </button>
          )}
          {done && (
            <button className="btn primary" onClick={onNext}>
              Rapora geç →
            </button>
          )}
        </div>
      </div>

      <div className="grid-dossier">
        <Section title="Araştırma günlüğü" kicker={`${shown}/${dossier.log.length} sorgu`}>
          <div className="progress">
            <div style={{ width: `${(shown / Math.max(1, dossier.log.length)) * 100}%` }} />
          </div>
          <div className="log" ref={logRef}>
            {dossier.log.slice(0, shown).map((l, i) => (
              <div key={i} className={`log-line${l.hits ? " hit" : ""}`}>
                <span className="log-archive">{ARCHIVES.find((a) => a.kind === l.archive)?.label}</span>
                <code>{l.query}</code>
                <span className="log-hits">{l.hits ? `${l.hits} bulgu` : "—"}</span>
              </div>
            ))}
            {shown === 0 && <div className="muted">Henüz sorgu yok. “Araştırmayı başlat”a basın.</div>}
          </div>
          {done && (
            <p className="muted small">
              {dossier.skipped} kayıt, ailenin o yerde bulunmadığı yıllara ait olduğu için elendi (ör. aile ayrıldıktan sonraki olaylar).
            </p>
          )}
        </Section>

        <div className="stack">
          <div className="legend">
            {CONFIDENCE_ORDER.map((c) => (
              <button
                key={c}
                className={`legend-item${levels.has(c) ? "" : " off"}`}
                onClick={() => {
                  const next = new Set(levels);
                  if (next.has(c)) next.delete(c);
                  else next.add(c);
                  setLevels(next);
                }}
              >
                <Badge level={c} />
                <span className="legend-count">{counts[c]}</span>
                <span className="legend-meaning">{CONFIDENCE_META[c].meaning}</span>
              </button>
            ))}
            <select value={place} onChange={(e) => setPlace(e.target.value)}>
              <option value="">Bütün yerler</option>
              {placeOrder.map((p) => (
                <option key={p} value={p}>
                  {placeName(p)}
                </option>
              ))}
            </select>
          </div>

          {groupPlaces.map((p) => {
            const w = dossier.places.find((x) => x.place === p);
            const gp = getPlace(p);
            return (
              <div className="place-group" key={p}>
                <div className="place-head">
                  <h3>{p === "*" ? "Bütün aile" : placeName(p)}</h3>
                  {gp && (
                    <span className="muted small">
                      {gp.then} → <em>{gp.now}</em>
                    </span>
                  )}
                  {w && <span className="years-pill">aile burada {w.from}–{w.to >= 2026 ? "bugün" : w.to}</span>}
                  {!w && p !== "*" && <span className="years-pill">geçiş noktası</span>}
                </div>
                {findings
                  .filter((f) => f.place === p)
                  .map((f) => (
                    <article key={f.id} className={`finding finding-${f.confidence}`}>
                      <div className="finding-top">
                        <Badge level={f.confidence} />
                        <span className="finding-date">{f.date ? formatDate(f.date) : f.year}</span>
                        <span className="finding-topic">{f.origin === "aile" ? "aile anlatısı" : f.origin === "cikarim" ? "soy ağacından çıkarım" : TOPIC_LABEL[f.topic]}</span>
                      </div>
                      <p>{f.text}</p>
                      <div className="finding-foot">
                        {f.sources.map((sid) => {
                          const s = sourceById.get(sid);
                          return s ? (
                            <span key={sid} className="src-chip" title={`${s.note} (mock kaynak)`}>
                              <b>{ARCHIVE_LABEL[s.kind]}</b> {s.title}
                            </span>
                          ) : null;
                        })}
                        {!f.sources.length && <span className="src-chip ghost">kaynak yok · çıkarım</span>}
                        <span className="people-chips">
                          {f.people.slice(0, 4).map((id) => (
                            <span key={id} className="person-chip">
                              {people.get(id)?.given}
                            </span>
                          ))}
                          {f.people.length > 4 && <span className="person-chip">+{f.people.length - 4}</span>}
                        </span>
                      </div>
                    </article>
                  ))}
              </div>
            );
          })}
          {!groupPlaces.length && <div className="empty">Bulgular araştırma ilerledikçe burada belirecek.</div>}
        </div>
      </div>
    </div>
  );
}
