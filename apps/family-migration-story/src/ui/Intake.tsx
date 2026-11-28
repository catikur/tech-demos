import { useState } from "react";
import { ancestorPaths, fullName, kinship, placeName, type TreeIssue } from "../core/tree.ts";
import type { FamilyStory, FamilyTree, Person } from "../core/types.ts";
import { EXAMPLE_FAMILY } from "../data/example-family.ts";
import { GAZETTEER, getPlace, resolvePlace } from "../data/gazetteer.ts";
import { Section } from "./common.tsx";

interface Props {
  tree: FamilyTree;
  setTree: (t: FamilyTree) => void;
  issues: TreeIssue[];
  onNext: () => void;
}

function nextId(prefix: string, ids: string[]): string {
  let i = ids.length + 1;
  while (ids.includes(`${prefix}${i}`)) i++;
  return `${prefix}${i}`;
}

function PlaceInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [text, setText] = useState(getPlace(value)?.name ?? value);
  const known = !!getPlace(value);
  return (
    <input
      className={known ? "" : "warn"}
      list="gazetteer"
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => {
        const p = resolvePlace(text);
        onChange(p ? p.id : text.trim());
        if (p) setText(p.name);
      }}
      placeholder="ör. Üsküp"
    />
  );
}

export function Intake({ tree, setTree, issues, onNext }: Props) {
  const paths = ancestorPaths(tree);
  const update = (id: string, patch: Partial<Person>) => setTree({ ...tree, people: tree.people.map((p) => (p.id === id ? { ...p, ...patch } : p)) });
  const updateStory = (id: string, patch: Partial<FamilyStory>) => setTree({ ...tree, stories: tree.stories.map((s) => (s.id === id ? { ...s, ...patch } : s)) });
  const blocking = issues.filter((i) => i.level === "hata");
  const men = tree.people.filter((p) => p.sex === "E");
  const women = tree.people.filter((p) => p.sex === "K");
  const sorted = [...tree.people].sort((a, b) => (paths.get(a.id)?.length ?? 99) - (paths.get(b.id)?.length ?? 99) || a.birth.year - b.birth.year);

  const addPerson = () => {
    const id = nextId("k", tree.people.map((p) => p.id));
    setTree({ ...tree, people: [...tree.people, { id, given: "", surname: tree.people[0]?.surname ?? "", sex: "E", birth: { year: 1950, place: "" } }] });
  };
  const removePerson = (id: string) =>
    setTree({
      ...tree,
      people: tree.people.filter((p) => p.id !== id).map((p) => ({ ...p, father: p.father === id ? null : p.father, mother: p.mother === id ? null : p.mother })),
      stories: tree.stories.map((s) => ({ ...s, personIds: s.personIds.filter((x) => x !== id) })).filter((s) => s.personIds.length),
    });

  return (
    <div className="stack">
      <div className="hero">
        <div>
          <div className="kicker">Aşama 1 · Kayıt</div>
          <h2>Soy ağacını tek bir biçime getirelim</h2>
          <p>
            Gerçek kullanımda girdi e-Devlet “Alt-Üst Soy Bilgisi” belgesi ya da bir GEDCOM dosyası olurdu. Bu demo yalnızca kurgusal <strong>Örnek ailesi</strong> ile ya da
            elle girilen bir ağaçla çalışır; gerçek kişilere ait veri işlenmez.
          </p>
        </div>
        <div className="hero-actions">
          <button className="btn primary" onClick={() => setTree(structuredClone(EXAMPLE_FAMILY))}>
            Örnek ailesini yükle
          </button>
          <button
            className="btn"
            onClick={() =>
              setTree({
                title: "Yeni aile",
                subject: "k1",
                fictional: true,
                people: [{ id: "k1", given: "", surname: "", sex: "K", birth: { year: 1995, place: "" } }],
                stories: [],
              })
            }
          >
            Boş ağaçla başla
          </button>
        </div>
      </div>

      <div className="grid-2">
        <Section title="Aile" kicker={`${tree.people.length} kişi`} actions={<button className="btn small" onClick={addPerson}>+ Kişi ekle</button>}>
          <label className="field inline">
            <span>Aile adı</span>
            <input value={tree.title} onChange={(e) => setTree({ ...tree, title: e.target.value })} />
          </label>
          <label className="field inline">
            <span>Hikâyenin öznesi</span>
            <select value={tree.subject} onChange={(e) => setTree({ ...tree, subject: e.target.value })}>
              {tree.people.map((p) => (
                <option key={p.id} value={p.id}>
                  {fullName(p) || p.id}
                </option>
              ))}
            </select>
          </label>
          <div className="table-wrap">
            <table className="people">
              <thead>
                <tr>
                  <th>Yakınlık</th>
                  <th>Ad</th>
                  <th>Soyad</th>
                  <th>C.</th>
                  <th>Doğum</th>
                  <th>Doğum yeri</th>
                  <th>Ölüm</th>
                  <th>Baba</th>
                  <th>Anne</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {sorted.map((p) => {
                  const path = paths.get(p.id);
                  return (
                    <tr key={p.id}>
                      <td className="muted">{path !== undefined ? kinship(path, p.sex) : "bağlı değil"}</td>
                      <td>
                        <input value={p.given} onChange={(e) => update(p.id, { given: e.target.value })} placeholder="Ad" />
                      </td>
                      <td>
                        <input value={p.surname} onChange={(e) => update(p.id, { surname: e.target.value })} placeholder="Soyad" />
                      </td>
                      <td>
                        <select value={p.sex} onChange={(e) => update(p.id, { sex: e.target.value as Person["sex"] })}>
                          <option value="E">E</option>
                          <option value="K">K</option>
                        </select>
                      </td>
                      <td>
                        <input className="num" type="number" value={p.birth.year} onChange={(e) => update(p.id, { birth: { ...p.birth, year: Number(e.target.value) } })} />
                      </td>
                      <td>
                        <PlaceInput key={`${p.id}-${p.birth.place}`} value={p.birth.place} onChange={(place) => update(p.id, { birth: { ...p.birth, place } })} />
                      </td>
                      <td>
                        <input
                          className="num"
                          type="number"
                          value={p.death?.year ?? ""}
                          placeholder="—"
                          onChange={(e) => update(p.id, { death: e.target.value ? { year: Number(e.target.value) } : null })}
                        />
                      </td>
                      <td>
                        <select value={p.father ?? ""} onChange={(e) => update(p.id, { father: e.target.value || null })}>
                          <option value="">—</option>
                          {men.filter((m) => m.id !== p.id).map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.given || m.id}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <select value={p.mother ?? ""} onChange={(e) => update(p.id, { mother: e.target.value || null })}>
                          <option value="">—</option>
                          {women.filter((m) => m.id !== p.id).map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.given || m.id}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <button className="icon-btn" title="Kişiyi sil" onClick={() => removePerson(p.id)} disabled={p.id === tree.subject}>
                          ×
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <datalist id="gazetteer">
            {GAZETTEER.map((p) => (
              <option key={p.id} value={p.name}>
                {p.now}
              </option>
            ))}
          </datalist>
          <p className="muted small">Yer sözlüğünde {GAZETTEER.length} yer var (Üsküp, Selanik, Kandiye, Kars, Bursa…). Sözlükte olmayan yerler araştırmada “açık soru” olur.</p>
        </Section>

        <div className="stack">
          <Section title="Ailede anlatılanlar" kicker="aile anlatısı" actions={
            <button
              className="btn small"
              onClick={() => setTree({ ...tree, stories: [...tree.stories, { id: nextId("st", tree.stories.map((s) => s.id)), personIds: [tree.subject], text: "" }] })}
            >
              + Anlatı ekle
            </button>
          }>
            <p className="muted small">Bir vapur, bir sandık, neden göçüldüğü… Belgeyle doğrulanana kadar “aile anlatısı” derecesiyle yazılır. Nereden/nereye seçilirse göçün yılı buradan alınır.</p>
            <div className="stories">
              {tree.stories.map((s) => (
                <div className="story-card" key={s.id}>
                  <textarea value={s.text} rows={2} onChange={(e) => updateStory(s.id, { text: e.target.value })} placeholder="Ailede anlatılan…" />
                  <div className="story-meta">
                    <select
                      value={s.personIds[0] ?? ""}
                      onChange={(e) => updateStory(s.id, { personIds: [e.target.value, ...s.personIds.slice(1).filter((x) => x !== e.target.value)] })}
                    >
                      {tree.people.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.given || p.id}
                        </option>
                      ))}
                    </select>
                    {s.personIds.length > 1 && <span className="muted small">+{s.personIds.slice(1).map((id) => tree.people.find((p) => p.id === id)?.given).join(", ")}</span>}
                    <input className="num" type="number" placeholder="yıl" value={s.year ?? ""} onChange={(e) => updateStory(s.id, { year: e.target.value ? Number(e.target.value) : undefined })} />
                    <select value={s.from ?? ""} onChange={(e) => updateStory(s.id, { from: e.target.value || undefined })}>
                      <option value="">nereden</option>
                      {GAZETTEER.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                    <select value={s.to ?? ""} onChange={(e) => updateStory(s.id, { to: e.target.value || undefined })}>
                      <option value="">nereye</option>
                      {GAZETTEER.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                    <button className="icon-btn" title="Anlatıyı sil" onClick={() => setTree({ ...tree, stories: tree.stories.filter((x) => x.id !== s.id) })}>
                      ×
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </Section>

          <Section title="Doğrulama" kicker={blocking.length ? `${blocking.length} hata` : "hazır"}>
            {issues.length === 0 ? (
              <p className="ok">Ağaç tutarlı: {tree.people.length} kişi, {Math.max(...[...paths.values()].map((x) => x.length), 0) + 1} kuşak, {new Set(tree.people.map((p) => p.birth.place)).size} doğum yeri.</p>
            ) : (
              <ul className="issues">
                {issues.map((i, n) => (
                  <li key={n} className={i.level}>
                    <strong>{i.level === "hata" ? "Hata" : "Uyarı"}:</strong> {i.message}
                  </li>
                ))}
              </ul>
            )}
            <MiniTree tree={tree} />
            <button className="btn primary wide" disabled={blocking.length > 0} onClick={onNext}>
              Araştırmaya geç →
            </button>
          </Section>
        </div>
      </div>
    </div>
  );
}

function MiniTree({ tree }: { tree: FamilyTree }) {
  const paths = ancestorPaths(tree);
  const gens = Math.max(0, ...[...paths.values()].map((p) => p.length));
  const rows = Array.from({ length: gens + 1 }, (_, g) => tree.people.filter((p) => paths.get(p.id)?.length === g).sort((a, b) => paths.get(a.id)!.localeCompare(paths.get(b.id)!)));
  return (
    <div className="minitree">
      {rows.reverse().map((row, i) => (
        <div className="minitree-row" key={i}>
          {row.map((p) => (
            <div key={p.id} className={`mt-node ${p.sex === "E" ? "m" : "f"}`} title={`${fullName(p)} · ${placeName(p.birth.place)}`}>
              <b>{p.given || "?"}</b>
              <span>
                {p.birth.year} · {placeName(p.birth.place) || "?"}
              </span>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
