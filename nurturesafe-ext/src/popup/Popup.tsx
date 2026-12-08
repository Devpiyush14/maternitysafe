import { useEffect, useState } from "preact/hooks";
import { BrandMark } from "../components/BrandMark";
import { getCached, getChecks } from "../lib/cache";
import type { Classification, ScannedIngredient } from "../types";

const VERDICT_WORD: Record<Classification["verdict"], string> = {
  no: "Not maternity safe", caution: "Safe with care", yes: "Maternity safe",
};
const STATUS_LABEL: Record<ScannedIngredient["status"], string> = {
  A: "Avoid", B: "Monitor dose", C: "Safe & clean", none: "No known concern",
};

export function Popup() {
  const [checks, setChecks] = useState(0);
  const [result, setResult] = useState<Classification | null>(null);
  const [product, setProduct] = useState("");

  useEffect(() => {
    getChecks().then(setChecks);
    (async () => {
      try {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (tab?.url) {
          const hit = await getCached(tab.url);
          if (hit) { setResult(hit.result); setProduct(hit.product); }
        }
      } catch { /* ignore */ }
    })();
  }, []);

  const recheck = async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab?.id) chrome.tabs.reload(tab.id);
    window.close();
  };

  const steps = [
    "Open any product page — skincare, wellness, food.",
    "We quietly read the ingredient list.",
    "A soft card appears top-right with your verdict.",
  ];

  return (
    <div class="pp">
      <header class="pp-head">
        <BrandMark size={22} />
        <b>NurtureSafe</b>
      </header>

      {result ? (
        <Breakdown result={result} product={product} />
      ) : (
        <>
          <p class="pp-lede">Gentle pregnancy &amp; nursing safety checks — right on the product page.</p>
          <ol class="pp-steps">
            {steps.map((s, i) => (
              <li><span class="pp-n">{i + 1}</span><span>{s}</span></li>
            ))}
          </ol>
        </>
      )}

      <button class="pp-cta" onClick={recheck}>{result ? "Re-scan this page" : "Check this page now"}</button>
      {checks > 0 && <div class="pp-stat">💛 {checks} products checked so far</div>}
      <div class="pp-foot">Decision-support, not medical advice. Confirm with your clinician.</div>
    </div>
  );
}

function Breakdown({ result, product }: { result: Classification; product: string }) {
  const { counts, verdict } = result;
  const ingredients = result.ingredients || [];
  const group = (s: ScannedIngredient["status"]) => ingredients.filter((x) => x.status === s);
  const sections: Array<{ key: ScannedIngredient["status"]; title: string }> = [
    { key: "A", title: "Contraindicated" },
    { key: "B", title: "Monitor / dose-dependent" },
    { key: "C", title: "Safe & clean" },
    { key: "none", title: "No known concern" },
  ];
  return (
    <div class="pp-result">
      {product && <div class="pp-prod" title={product}>{product}</div>}
      <div class={"pp-verdict pp-" + verdict}>{VERDICT_WORD[verdict]}</div>

      <div class="pp-counts">
        <span class="pp-count pp-count-a">{counts.A} A</span>
        <span class="pp-count pp-count-b">{counts.B} B</span>
        <span class="pp-count pp-count-c">{counts.C} C</span>
        <span class="pp-count pp-count-n">{counts.none ?? 0} —</span>
      </div>
      <div class="pp-total">{ingredients.length} ingredients captured</div>

      {sections.map(({ key, title }) => {
        const items = group(key);
        if (!items.length) return null;
        return (
          <div class={"pp-sec pp-sec-" + key}>
            <div class="pp-sec-head">
              <span class={"pp-dot pp-dot-" + key} />{title} · {items.length}
              <span class="pp-sec-sub">{STATUS_LABEL[key]}</span>
            </div>
            <ul class="pp-ings">
              {items.map((it) => (
                <li>{it.raw}{it.name && it.status !== "none" && it.name.toLowerCase() !== it.raw.toLowerCase()
                  ? <span class="pp-match"> · {it.name}</span> : null}</li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}
