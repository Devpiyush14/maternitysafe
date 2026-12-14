import { useEffect, useState } from "preact/hooks";
import type { Classification } from "../types";
import { ScanPill } from "../components/ScanPill";
import { VerdictCard } from "../components/VerdictCard";
import { BrandMark } from "../components/BrandMark";

type Phase = "scanning" | "open" | "mini";

export function Widget(props: {
  result: Classification | null;
  product: string;
  crawlMs: number;
  found?: boolean;
  productImg?: HTMLImageElement | null;
  onRescan?: () => void;
}) {
  const { result, product, crawlMs, found = true, productImg, onRescan } = props;
  const [phase, setPhase] = useState<Phase>("scanning");

  useEffect(() => {
    const t = setTimeout(() => setPhase("open"), 1100);
    return () => clearTimeout(t);
  }, []);

  // product page with no readable ingredient list → gentle feedback instead of silence
  if (!found || !result) {
    return (
      <div class="ns-root ns-open ns-notfound">
        <div class="ns-card">
          <div class="ns-head">
            <div class="ns-brand"><BrandMark size={18} /><span>NurtureSafe</span></div>
            <div class="ns-head-btns">
              <button class="ns-iconbtn" title="Close" aria-label="Close" onClick={() => document.getElementById("nurturesafe-root")?.remove()}>✕</button>
            </div>
          </div>
          <div class="ns-notfound-body">
            <p>No ingredient list found on this page yet.</p>
            <p class="ns-notfound-hint">Open the product’s <strong>Ingredients</strong> tab, then re-scan.</p>
            <button class="ns-act" onClick={() => onRescan?.()}>↻ Re-scan</button>
          </div>
          <div class="ns-disclaimer">Decision-support, not medical advice.</div>
        </div>
      </div>
    );
  }

  if (phase === "scanning") {
    return <div class="ns-root ns-scanning"><ScanPill /></div>;
  }

  if (phase === "mini") {
    return (
      <div class="ns-root ns-mini">
        <button class="ns-pill ns-pill-mini" title="Open NurtureSafe" onClick={() => setPhase("open")}>
          <BrandMark size={16} />
          <span class="ns-pill-text">{result.verdict === "no" ? "Not maternity safe" : result.verdict === "caution" ? "Safe with care" : "Maternity safe"}</span>
        </button>
      </div>
    );
  }

  return (
    <div class={"ns-root ns-open ns-" + result.verdict}>
      {result.verdict === "yes" && <Sparkles />}
      <VerdictCard
        result={result}
        product={product}
        productImg={productImg}
        crawlMs={crawlMs}
        onClose={() => {
          const host = document.getElementById("nurturesafe-root");
          host?.remove();
        }}
        onMinimize={() => setPhase("mini")}
      />
    </div>
  );
}

function Sparkles() {
  const dots = Array.from({ length: 8 });
  return (
    <div class="ns-sparkles" aria-hidden="true">
      {dots.map((_, i) => (
        <i key={i} class="ns-spark" style={{ left: 10 + Math.random() * 80 + "%", animationDelay: Math.random() * 0.4 + "s" }} />
      ))}
    </div>
  );
}
