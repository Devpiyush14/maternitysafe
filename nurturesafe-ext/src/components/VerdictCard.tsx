import type { Classification, Verdict } from "../types";
import { BrandMark } from "./BrandMark";
import { CheckCircle, ShieldAlert, AlertTriangle, ExternalLink, Heart, FileDown, X, Minus } from "./icons";
import { useState } from "preact/hooks";

const HERO: Record<Verdict, { word: string; sub: string }> = {
  no: { word: "Not maternity safe", sub: "We’d skip this one for now — but gentler options exist." },
  caution: { word: "Safe with care", sub: "Fine in moderation — just mind the dose and trimester." },
  yes: { word: "Maternity safe", sub: "Looks lovely for pregnancy & nursing. Enjoy, mama 💛" },
};

function HeroIcon({ v }: { v: Verdict }) {
  if (v === "no") return <ShieldAlert size={26} />;
  if (v === "caution") return <AlertTriangle size={24} />;
  return <CheckCircle size={26} />;
}

export function VerdictCard(props: {
  result: Classification;
  product: string;
  crawlMs: number;
  onClose: () => void;
  onMinimize: () => void;
}) {
  const { result, crawlMs, onClose, onMinimize } = props;
  const { verdict, culprit, counts } = result;
  const hero = HERO[verdict];
  const [saved, setSaved] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const flash = (m: string) => { setToast(m); setTimeout(() => setToast(null), 2200); };

  return (
    <div class={"ns-card ns-" + verdict}>
      <div class="ns-head">
        <div class="ns-brand"><BrandMark size={18} /><span>NurtureSafe</span></div>
        <div class="ns-head-btns">
          <button class="ns-iconbtn" title="Minimize" aria-label="Minimize" onClick={onMinimize}><Minus /></button>
          <button class="ns-iconbtn" title="Close" aria-label="Close" onClick={onClose}><X /></button>
        </div>
      </div>

      <div class="ns-crawl">
        🔎 Page crawled · <strong>{result.ingredientCount} ingredients</strong> verified in {(crawlMs / 1000).toFixed(1)}s
      </div>

      <div class="ns-hero">
        <div class="ns-badge"><HeroIcon v={verdict} /></div>
        <div class="ns-hero-text">
          <div class="ns-hero-word">{hero.word}</div>
          <div class="ns-hero-sub">{hero.sub}</div>
          <div class="ns-conf">{result.confidence}% clinical agreement</div>
        </div>
      </div>

      <div class="ns-chips">
        <span class="ns-chip ns-chip-a">{counts.A} contraindicated</span>
        <span class="ns-chip ns-chip-b">{counts.B} monitor dose</span>
        <span class="ns-chip ns-chip-c">{counts.C} safe &amp; clean</span>
      </div>

      {culprit && verdict !== "yes" ? (
        <div class="ns-culprit">
          <div class="ns-culprit-top">
            <span class="ns-tag">{verdict === "no" ? "Most concerning" : "Keep an eye on"}</span>
            <strong>{culprit.name}</strong>
          </div>
          <p class="ns-rationale">{culprit.rationale}</p>
          <p class="ns-tri">🗓️ {culprit.trimester}</p>
          {culprit.note && <p class="ns-tri">📝 {culprit.note}</p>}
          {culprit.evidence === "precaution" && (
            <p class="ns-tri">⚖️ Precautionary rating — limited human pregnancy data.</p>
          )}
          <div class="ns-sources">
            {culprit.sources.slice(0, 3).map((s) => (
              <a href={s.url} target="_blank" rel="noopener noreferrer">{s.title} <ExternalLink /></a>
            ))}
          </div>
          {culprit.swap && <div class="ns-swap">💚 Gentle swap: <strong>{culprit.swap}</strong></div>}
        </div>
      ) : (
        <div class="ns-culprit ns-culprit-good">
          <p class="ns-rationale">No contraindicated ingredients found — we cross-checked every one against our OB-GYN–aligned toxicology index.</p>
          {result.byCat.C.length > 0 && (
            <p class="ns-tri">✨ Nourishing picks: {result.byCat.C.slice(0, 3).map((x) => x.name).join(", ")}</p>
          )}
        </div>
      )}

      <div class="ns-actions">
        <button class={"ns-act" + (saved ? " ns-done" : "")} onClick={() => setSaved(true)}>
          <Heart /> {saved ? "Saved" : "Save to routine"}
        </button>
        <button class="ns-act" onClick={() => flash("Printable OB-GYN report is a Q2 feature ✨")}><FileDown /> Share</button>
      </div>
      <div class="ns-disclaimer">Decision-support, not medical advice. Confirm with your clinician.</div>

      {toast && <div class="ns-toast ns-toast-in">{toast}</div>}
    </div>
  );
}
