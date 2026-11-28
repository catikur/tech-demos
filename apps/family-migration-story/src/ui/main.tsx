import { StrictMode, useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { runPipeline } from "../core/pipeline.ts";
import type { FamilyTree } from "../core/types.ts";
import { EXAMPLE_FAMILY } from "../data/example-family.ts";
import { DossierView } from "./DossierView.tsx";
import { Intake } from "./Intake.tsx";
import { ReportView } from "./ReportView.tsx";
import { StoryPlayer } from "./StoryPlayer.tsx";
import { VaultView } from "./VaultView.tsx";

const STEPS = [
  { id: "kayit", n: 1, label: "Kayıt", hint: "Soy ağacı ve aile anlatıları" },
  { id: "arastirma", n: 2, label: "Araştırma dosyası", hint: "Yer yer, yıl yıl bulgular" },
  { id: "rapor", n: 3, label: "Rapor", hint: "Kökenler, kuşaklar, zaman çizelgesi" },
  { id: "hikaye", n: 4, label: "Hikâye sahneleri", hint: "Göç haritası ve anlatım" },
  { id: "vault", n: 5, label: "Vault", hint: "Obsidian notları" },
] as const;

type StepId = (typeof STEPS)[number]["id"];

const STORAGE_KEY = "aile-goc-hikayesi:tree:v1";

function loadTree(): FamilyTree {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as FamilyTree;
  } catch {
    // fall through to the bundled example
  }
  return structuredClone(EXAMPLE_FAMILY);
}

function stepFromHash(): StepId {
  const h = location.hash.replace("#", "");
  return (STEPS.find((s) => s.id === h)?.id ?? "kayit") as StepId;
}

function App() {
  const [tree, setTree] = useState<FamilyTree>(loadTree);
  const [step, setStep] = useState<StepId>(stepFromHash);
  const [researchedKey, setResearchedKey] = useState<string | null>(null);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tree));
  }, [tree]);
  useEffect(() => {
    const onHash = () => setStep(stepFromHash());
    addEventListener("hashchange", onHash);
    return () => removeEventListener("hashchange", onHash);
  }, []);

  const treeKey = useMemo(() => JSON.stringify(tree), [tree]);
  const result = useMemo(() => runPipeline(tree), [tree]);
  const blocking = result.issues.filter((i) => i.level === "hata");
  const researched = researchedKey === treeKey;

  const go = (id: StepId) => {
    location.hash = id;
    setStep(id);
    scrollTo({ top: 0 });
  };

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden>
            <circle cx="7" cy="23" r="4" fill="#c0552f" />
            <circle cx="25" cy="9" r="4" fill="#2a7f8f" />
            <path d="M7 23 Q9 7 25 9" stroke="#3d3d3d" strokeWidth="2" fill="none" strokeDasharray="3 2" />
          </svg>
          <div>
            <h1>Aile Göç Hikâyesi</h1>
            <p>Soy ağacından kaynaklı bir göç hikâyesi · çevrimdışı demo</p>
          </div>
        </div>
        <nav className="stepper" aria-label="Aşamalar">
          {STEPS.map((s) => {
            const locked = s.id !== "kayit" && (blocking.length > 0 || (s.id !== "arastirma" && !researched));
            return (
              <button key={s.id} className={`step${step === s.id ? " active" : ""}${locked ? " locked" : ""}`} disabled={locked} onClick={() => go(s.id)} title={s.hint}>
                <span className="step-n">{s.n}</span>
                <span className="step-label">{s.label}</span>
              </button>
            );
          })}
        </nav>
      </header>
      <div className="mockbar">
        Bütün veriler kurgusaldır ve tarayıcıda üretilir: gerçek e-Devlet belgesi okunmaz, ağ isteği yapılmaz, kaynak künyeleri temsilîdir.
      </div>
      <main className="main">
        {step === "kayit" && <Intake tree={tree} setTree={setTree} issues={result.issues} onNext={() => go("arastirma")} />}
        {step === "arastirma" && (
          <DossierView tree={tree} dossier={result.dossier} researched={researched} onResearched={() => setResearchedKey(treeKey)} onNext={() => go("rapor")} />
        )}
        {step === "rapor" && researched && <ReportView tree={tree} result={result} onNext={() => go("hikaye")} />}
        {step === "hikaye" && researched && <StoryPlayer tree={tree} result={result} onNext={() => go("vault")} />}
        {step === "vault" && researched && <VaultView tree={tree} files={result.vault} />}
        {step !== "kayit" && step !== "arastirma" && !researched && (
          <div className="empty">
            Önce araştırmayı çalıştırın. <button className="btn" onClick={() => go("arastirma")}>Araştırma dosyasına git</button>
          </div>
        )}
      </main>
      <footer className="foot">
        Esin kaynakları: <a href="https://github.com/f/family-migration-story">f/family-migration-story</a> (aşamalar, güven dereceleri, anlatım kuralları) ·
        Obsidian ajan bağlayıcıları (vault çıktısı) · Harita: Natural Earth (kamu malı), uygulamaya gömülü.
      </footer>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
