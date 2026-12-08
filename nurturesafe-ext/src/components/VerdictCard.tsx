import type { Category, Classification, Ingredient, ScannedIngredient, Verdict } from "../types";
import { BrandMark } from "./BrandMark";
import { CheckCircle, ShieldAlert, AlertTriangle, ExternalLink, Heart, FileDown, X, Minus } from "./icons";
import { useState } from "preact/hooks";

const STATUS_LABEL: Record<ScannedIngredient["status"], string> = {
  A: "Avoid", B: "Monitor", C: "Safe", none: "No known concern",
};

/** The full captured ingredient list, worst category first, each tagged A/B/C or neutral. */
function IngredientList({ items = [] }: { items?: ScannedIngredient[] }) {
  const [open, setOpen] = useState(false);
  if (!items.length) return null;
  const rank: Record<ScannedIngredient["status"], number> = { A: 0, B: 1, none: 2, C: 3 };
  const sorted = [...items].sort((a, b) => rank[a.status] - rank[b.status]);
  return (
    <div class="ns-inglist">
      <button class="ns-inglist-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span>{open ? "▾" : "▸"} All {items.length} ingredients captured</span>
      </button>
      {open && (
        <ul class="ns-ings">
          {sorted.map((it) => (
            <li class={"ns-ing ns-ing-" + it.status}>
              <span class="ns-ing-name">{it.raw}</span>
              <span class={"ns-ing-tag ns-ing-tag-" + it.status}>
                {it.status === "none" ? "—" : it.status} · {STATUS_LABEL[it.status]}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const CAT_LABEL: Record<Category, string> = { A: "Avoid", B: "Monitor", C: "Safe" };

/** Every flagged ingredient (A + B), worst first, each with its own rationale and studies. Scrolls. */
function FlaggedList({ byCat }: { byCat: Record<Category, Ingredient[]> }) {
  const flagged = [...byCat.A, ...byCat.B];
  if (!flagged.length) return null;
  return (
    <div class="ns-flagged">
      <div class="ns-flagged-head">{flagged.length === 1 ? "Keep an eye on" : flagged.length + " ingredients to watch"}</div>
      <ul class="ns-flaglist">
        {flagged.map((ing) => (
          <li class={"ns-flag ns-flag-" + ing.category}>
            <div class="ns-flag-top">
              <span class={"ns-flag-dot ns-flag-dot-" + ing.category} />
              <strong>{ing.name}</strong>
              <span class={"ns-flag-tag ns-flag-tag-" + ing.category}>{ing.category} · {CAT_LABEL[ing.category]}</span>
            </div>
            <p class="ns-flag-why">{ing.rationale}</p>
            {ing.trimester && <p class="ns-flag-tri">🗓️ {ing.trimester}</p>}
            {ing.note && <p class="ns-flag-tri">📝 {ing.note}</p>}
            {ing.evidence === "precaution" && (
              <p class="ns-flag-tri">⚖️ Precautionary rating — limited human pregnancy data.</p>
            )}
            {ing.sources?.length > 0 && (
              <div class="ns-flag-sources">
                {ing.sources.slice(0, 3).map((s) => (
                  <a href={s.url} target="_blank" rel="noopener noreferrer">{s.title} <ExternalLink /></a>
                ))}
              </div>
            )}
            {ing.swap && <p class="ns-flag-swap">💚 Swap: {ing.swap}</p>}
          </li>
        ))}
      </ul>
    </div>
  );
}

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
  const { verdict, counts } = result;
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
        <span class="ns-chip ns-chip-n">{counts.none ?? 0} no known concern</span>
      </div>

      <IngredientList items={result.ingredients} />

      {verdict === "yes" ? (
        <div class="ns-culprit ns-culprit-good">
          <p class="ns-rationale">No contraindicated ingredients found — we cross-checked every one against our OB-GYN–aligned toxicology index.</p>
          {result.byCat.C.length > 0 && (
            <p class="ns-tri">✨ Nourishing picks: {result.byCat.C.slice(0, 3).map((x) => x.name).join(", ")}</p>
          )}
        </div>
      ) : (
        <FlaggedList byCat={result.byCat} />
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
