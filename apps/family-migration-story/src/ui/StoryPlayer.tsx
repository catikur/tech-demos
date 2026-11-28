import { useEffect, useMemo, useRef, useState } from "react";
import { MAP_HEIGHT, MAP_WIDTH, fitView, lerpView, project, ringPath, routePath, type LonLat, type ViewBox } from "../core/geo.ts";
import type { PipelineResult } from "../core/pipeline.ts";
import { moveStops } from "../core/story.ts";
import type { Branch, FamilyTree, Move, Scene } from "../core/types.ts";
import basemap from "../data/basemap.json";
import { getPlace } from "../data/gazetteer.ts";
import { Badge } from "./common.tsx";

const ASPECT = 16 / 9;
const CAMERA_MS = 1400;
const ROUTE_MS = 3600;

/** Places whose label would collide with a close neighbour on its right. */
const LABEL_LEFT = new Set(["mudanya", "kadikoy", "midilli", "selanik"]);
const TRANSIT = new Set(["mudanya", "selanik", "midilli"]);

const COUNTRY_PATHS = (basemap as unknown as { countries: { name: string; rings: LonLat[][] }[] }).countries.map((c) => ({
  name: c.name,
  d: c.rings.map(ringPath).join(""),
}));

function useSpeech() {
  const supported = typeof window !== "undefined" && "speechSynthesis" in window;
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  useEffect(() => {
    if (!supported) return;
    const load = () => setVoices(speechSynthesis.getVoices());
    load();
    speechSynthesis.addEventListener("voiceschanged", load);
    return () => speechSynthesis.removeEventListener("voiceschanged", load);
  }, [supported]);
  const tr = voices.find((v) => v.lang?.toLowerCase().replace("_", "-").startsWith("tr")) ?? null;
  const status = !supported
    ? "Bu tarayıcıda konuşma motoru yok · altyazı modu"
    : voices.length === 0
      ? "Ses bulunamadı · altyazı modu"
      : tr
        ? `Ses: ${tr.name} (tr-TR)`
        : "tr-TR sesi yok · varsayılan sesle tr-TR";
  return { canSpeak: supported && voices.length > 0, voice: tr, status };
}

function sceneView(scene: Scene, moves: Map<string, Move>): ViewBox {
  const pts: LonLat[] = scene.focus.map((id) => getPlace(id)?.c).filter((c): c is LonLat => !!c);
  for (const r of scene.routes) {
    const m = moves.get(r.move);
    if (m) pts.push(...moveStops(m));
  }
  if (pts.length) {
    const lats = pts.map((p) => p[1]);
    const lons = pts.map((p) => p[0]);
    const span = Math.max(...lats) - Math.min(...lats);
    const cx = (Math.max(...lons) + Math.min(...lons)) / 2;
    pts.push([cx, Math.max(...lats) + Math.max(1.2, span * 0.35)], [cx, Math.min(...lats) - Math.max(0.8, span * 0.2)]);
  }
  return fitView(pts, ASPECT, scene.all ? 300 : 230, scene.all ? 0.08 : 0.3);
}

function RouteLine({ id, d, color, dotted, sea, active, drawn, scale }: { id: string; d: string; color: string; dotted: boolean; sea: boolean; active: boolean; drawn: boolean; scale: number }) {
  const ref = useRef<SVGPathElement>(null);
  const [t, setT] = useState(drawn ? 1 : 0);
  const [pt, setPt] = useState<{ x: number; y: number } | null>(null);
  useEffect(() => {
    if (!active) {
      setT(drawn ? 1 : 0);
      setPt(null);
      return;
    }
    let raf = 0;
    const start = performance.now() + 500;
    const tick = (now: number) => {
      const k = Math.min(1, Math.max(0, (now - start) / ROUTE_MS));
      const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
      setT(e);
      const el = ref.current;
      if (el) {
        const p = el.getPointAtLength(e * el.getTotalLength());
        setPt({ x: p.x, y: p.y });
      }
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [active, drawn, d]);
  const maskId = `mask-${id}`;
  return (
    <g className={`route${active ? " active" : ""}`} opacity={active || drawn ? 1 : 0}>
      <mask id={maskId} maskUnits="userSpaceOnUse" x={-MAP_WIDTH} y={-MAP_HEIGHT} width={MAP_WIDTH * 3} height={MAP_HEIGHT * 3}>
        <path d={d} stroke="white" fill="none" strokeWidth={scale * 14} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - t} />
      </mask>
      <path d={d} stroke="#fff" strokeOpacity={0.8} fill="none" strokeWidth={6} vectorEffect="non-scaling-stroke" strokeLinecap="round" mask={`url(#${maskId})`} />
      <path
        ref={ref}
        d={d}
        stroke={color}
        fill="none"
        strokeWidth={active ? 3.2 : 2.2}
        vectorEffect="non-scaling-stroke"
        strokeLinecap="round"
        strokeDasharray={dotted ? "2 7" : undefined}
        mask={`url(#${maskId})`}
      />
      {active && pt && t < 1 && (
        <g transform={`translate(${pt.x},${pt.y}) scale(${scale})`}>
          {sea ? (
            <>
              <path d="M-7,0 L7,0 L4.5,3.5 L-4.5,3.5 Z" fill={color} stroke="#fff" strokeWidth={0.8} />
              <path d="M0,-9 L0,-1 L6,-1 Z" fill="#fff" stroke={color} strokeWidth={0.8} />
            </>
          ) : (
            <circle r={4} fill={color} stroke="#fff" strokeWidth={1.5} />
          )}
        </g>
      )}
    </g>
  );
}

export function StoryPlayer({ result, onNext }: { tree: FamilyTree; result: PipelineResult; onNext: () => void }) {
  const { scenes, branches } = result.story;
  const moves = useMemo(() => new Map(result.dossier.moves.map((m) => [m.id, m])), [result.dossier.moves]);
  const branchById = useMemo(() => new Map<string, Branch>(branches.map((b) => [b.id, b])), [branches]);
  const [idx, setIdx] = useState(0);
  const [line, setLine] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [voiceOn, setVoiceOn] = useState(true);
  const [speed, setSpeed] = useState(1);
  const speech = useSpeech();
  const scene = scenes[Math.min(idx, scenes.length - 1)]!;

  const targetView = useMemo(() => sceneView(scene, moves), [scene, moves]);
  const [view, setView] = useState<ViewBox>(targetView);
  const viewRef = useRef(view);
  viewRef.current = view;
  useEffect(() => {
    const from = viewRef.current;
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const k = Math.min(1, (now - start) / CAMERA_MS);
      setView(lerpView(from, targetView, k));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [targetView]);

  useEffect(() => {
    if (!playing) return;
    let cancelled = false;
    let fired = false;
    const advance = () => {
      if (cancelled || fired) return;
      fired = true;
      if (line + 1 < scene.say.length) setLine(line + 1);
      else if (idx + 1 < scenes.length) {
        setIdx(idx + 1);
        setLine(-1);
      } else setPlaying(false);
    };
    let timer: ReturnType<typeof setTimeout>;
    if (line < 0) {
      timer = setTimeout(() => !cancelled && setLine(0), (scene.card ? 2400 : 1100) / speed);
    } else {
      const text = scene.say[line] ?? "";
      const readMs = Math.max(2000, text.length * 62) / speed;
      if (voiceOn && speech.canSpeak) {
        const u = new SpeechSynthesisUtterance(text);
        u.lang = "tr-TR";
        if (speech.voice) u.voice = speech.voice;
        u.rate = speed;
        u.onend = () => setTimeout(advance, 250);
        u.onerror = advance;
        speechSynthesis.cancel();
        speechSynthesis.speak(u);
        timer = setTimeout(advance, readMs * 2.5);
      } else {
        timer = setTimeout(advance, readMs);
      }
    }
    return () => {
      cancelled = true;
      clearTimeout(timer);
      if (speech.canSpeak) speechSynthesis.cancel();
    };
  }, [playing, idx, line, voiceOn, speed, speech.canSpeak, speech.voice, scene, scenes.length]);

  useEffect(() => () => {
    if ("speechSynthesis" in window) speechSynthesis.cancel();
  }, []);

  const jump = (i: number) => {
    const n = Math.max(0, Math.min(scenes.length - 1, i));
    setIdx(n);
    setLine(playing ? -1 : 0);
  };

  const branch = branchById.get(scene.branch);
  const showCard = line < 0 && !!scene.card && playing;
  const shownLine = Math.max(0, line);
  const factCount = !playing ? scene.facts.length : Math.min(scene.facts.length, 1 + Math.ceil(((shownLine + 1) * (scene.facts.length - 1)) / Math.max(1, scene.say.length)));
  const k = view.w / MAP_WIDTH;

  const allPlaces = useMemo(() => {
    const ids = new Set<string>([...result.dossier.places.map((w) => w.place), ...result.dossier.moves.flatMap((m) => [m.from, m.to, ...m.via])]);
    return [...ids].map((id) => getPlace(id)).filter((p) => !!p);
  }, [result.dossier]);
  const routeColor = useMemo(() => {
    const c = new Map<string, string>();
    for (const s of scenes) for (const r of s.routes) if (!s.all && !c.has(r.move)) c.set(r.move, branchById.get(s.branch)?.color ?? "#333");
    return c;
  }, [scenes, branchById]);
  const firstSceneOfMove = useMemo(() => {
    const c = new Map<string, number>();
    scenes.forEach((s, i) => s.routes.forEach((r) => !c.has(r.move) && c.set(r.move, i)));
    return c;
  }, [scenes]);
  const focus = new Set(scene.focus);
  const visited = new Set(scenes.slice(0, idx + 1).flatMap((s) => s.focus));

  return (
    <div className="player-layout">
      <aside className="outline">
        <div className="kicker">Aşama 4 · Hikâye sahneleri</div>
        <h2>{scenes.length} sahne</h2>
        <ol>
          {scenes.map((s, i) => (
            <li key={s.id}>
              {s.card && <div className="outline-card">{s.card.kick} · {s.card.title}</div>}
              <button className={`outline-item${i === idx ? " active" : ""}${i < idx ? " past" : ""}`} onClick={() => jump(i)}>
                <span className="dot" style={{ background: branchById.get(s.branch)?.color }} />
                <span className="outline-years">{s.years}</span>
                <span className="outline-title">{s.title}</span>
              </button>
            </li>
          ))}
        </ol>
        <button className="btn primary wide" onClick={onNext}>
          Vault'a aktar →
        </button>
      </aside>

      <div className="player">
        <div className="map-frame">
          <svg className="map" viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`} preserveAspectRatio="xMidYMid slice" role="img" aria-label="Göç haritası">
            <rect x={-MAP_WIDTH} y={-MAP_HEIGHT} width={MAP_WIDTH * 3} height={MAP_HEIGHT * 3} fill="#d9e6e8" />
            <g className="countries">
              {COUNTRY_PATHS.map((c) => (
                <path key={c.name} d={c.d} vectorEffect="non-scaling-stroke">
                  <title>{c.name}</title>
                </path>
              ))}
            </g>
            <g className="routes">
              {result.dossier.moves.map((m) => {
                const first = firstSceneOfMove.get(m.id) ?? 0;
                const isActive = !scene.all && scene.routes.some((r) => r.move === m.id);
                const drawn = scene.all || first < idx;
                return (
                  <RouteLine
                    key={`${m.id}-${isActive ? idx : "x"}`}
                    id={m.id}
                    d={routePath(moveStops(m))}
                    color={routeColor.get(m.id) ?? "#333"}
                    dotted={m.confidence !== "belgeli"}
                    sea={m.sea}
                    active={isActive}
                    drawn={drawn}
                    scale={k}
                  />
                );
              })}
            </g>
            <g className="places">
              {allPlaces.map((p) => {
                const [x, y] = project(p.c);
                const on = focus.has(p.id);
                const seen = visited.has(p.id);
                const r = (on ? 4.5 : 3) * k * (TRANSIT.has(p.id) ? 0.8 : 1);
                return (
                  <g key={p.id} className={`place${on ? " on" : ""}${seen ? " seen" : ""}`} transform={`translate(${x},${y})`}>
                    {on && (
                      <circle r={r} className="pulse" fill="none" stroke={branch?.color ?? "#333"} vectorEffect="non-scaling-stroke">
                        <animate attributeName="r" from={r} to={r * 4} dur="2s" repeatCount="indefinite" />
                        <animate attributeName="opacity" from="0.9" to="0" dur="2s" repeatCount="indefinite" />
                      </circle>
                    )}
                    <circle r={r} fill={on ? (branch?.color ?? "#333") : seen ? "#6b625a" : "#a89f94"} stroke="#fff" strokeWidth={1.2} vectorEffect="non-scaling-stroke" />
                    {(on || seen || scene.all) && (
                      <text
                        x={LABEL_LEFT.has(p.id) ? -r * 1.6 : r * 1.6}
                        y={LABEL_LEFT.has(p.id) ? -r * 1.4 : -r * 1.2}
                        textAnchor={LABEL_LEFT.has(p.id) ? "end" : "start"}
                        fontSize={(on ? 13 : 10) * k * (TRANSIT.has(p.id) ? 0.85 : 1)}
                        className="place-label"
                      >
                        {p.name}
                      </text>
                    )}
                  </g>
                );
              })}
            </g>
          </svg>

          <div className="ov-header">
            <div className="ov-years">{scene.years}</div>
            <div className="ov-title">{scene.title}</div>
            {branch && (
              <span className="ov-branch" style={{ background: branch.color }}>
                {branch.label}
              </span>
            )}
          </div>

          <div className="ov-facts">
            {scene.facts.slice(0, factCount).map((f, i) => (
              <div key={`${scene.id}-${i}`} className={`fact${f.text.startsWith("#") ? " fact-head" : ""}${f.world ? " fact-world" : ""}`}>
                <span>{f.text.replace(/^#/, "")}</span>
                {f.confidence && !f.text.startsWith("#") && f.confidence !== "belgeli" && <Badge level={f.confidence} small />}
              </div>
            ))}
          </div>

          {scene.transition && line === 0 && !showCard && <div className="ov-transition">{scene.transition}</div>}

          {!showCard && (
            <div className="ov-subtitle" key={`${scene.id}-${shownLine}`}>
              {scene.say[shownLine]}
            </div>
          )}

          {showCard && scene.card && (
            <div className="ov-card">
              <div className="ov-card-kick">{scene.card.kick}</div>
              <div className="ov-card-title">{scene.card.title}</div>
              <div className="ov-card-sub">{scene.card.sub}</div>
            </div>
          )}

          <div className="ov-legend">
            {branches.map((b) => (
              <span key={b.id}>
                <i style={{ background: b.color }} /> {b.label}
              </span>
            ))}
            <span>
              <i className="dash" /> temsilî güzergâh
            </span>
          </div>
        </div>

        <div className="controls">
          <button className="btn icon" onClick={() => jump(idx - 1)} disabled={idx === 0} title="Önceki sahne">
            ‹‹
          </button>
          <button
            className="btn primary play"
            onClick={() => {
              if (playing) setPlaying(false);
              else {
                if (idx === scenes.length - 1 && line >= scene.say.length - 1) {
                  setIdx(0);
                  setLine(-1);
                } else if (line === 0) setLine(-1);
                setPlaying(true);
              }
            }}
          >
            {playing ? "Duraklat" : "Oynat"}
          </button>
          <button className="btn icon" onClick={() => jump(idx + 1)} disabled={idx === scenes.length - 1} title="Sonraki sahne">
            ››
          </button>
          <div className="scene-progress">
            <span>
              Sahne {idx + 1}/{scenes.length} · cümle {shownLine + 1}/{scene.say.length}
            </span>
            <div className="progress">
              <div style={{ width: `${((idx + (shownLine + 1) / scene.say.length) / scenes.length) * 100}%` }} />
            </div>
          </div>
          <label className="toggle">
            <input type="checkbox" checked={voiceOn} onChange={(e) => setVoiceOn(e.target.checked)} /> Sesli anlatım
          </label>
          <select value={speed} onChange={(e) => setSpeed(Number(e.target.value))} title="Hız">
            <option value={0.85}>0.85×</option>
            <option value={1}>1×</option>
            <option value={1.5}>1.5×</option>
            <option value={2}>2×</option>
          </select>
        </div>
        <div className="voice-status muted small">
          {speech.status} · Anlatım tarayıcının Web Speech API'siyle (tr-TR) yapılır; video render edilmez. Kesik çizgiler belgelenmemiş, temsilî güzergâhlardır.
        </div>

        <div className="script">
          <h3>Bu sahnenin metni</h3>
          <ol>
            {scene.say.map((l, i) => (
              <li key={i} className={i === shownLine ? "current" : ""} onClick={() => setLine(i)}>
                {l}
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}
