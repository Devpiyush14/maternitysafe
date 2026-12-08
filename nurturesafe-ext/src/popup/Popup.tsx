import { useEffect, useState } from "preact/hooks";
import { BrandMark } from "../components/BrandMark";
import { getChecks } from "../lib/cache";

export function Popup() {
  const [checks, setChecks] = useState(0);
  useEffect(() => { getChecks().then(setChecks); }, []);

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
      <p class="pp-lede">Gentle pregnancy &amp; nursing safety checks — right on the product page.</p>
      <ol class="pp-steps">
        {steps.map((s, i) => (
          <li><span class="pp-n">{i + 1}</span><span>{s}</span></li>
        ))}
      </ol>
      <button class="pp-cta" onClick={recheck}>Check this page now</button>
      {checks > 0 && <div class="pp-stat">💛 {checks} products checked so far</div>}
      <div class="pp-foot">Decision-support, not medical advice. Confirm with your clinician.</div>
    </div>
  );
}
