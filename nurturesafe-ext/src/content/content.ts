/* Content-script entry: crawl the PDP, classify, render the widget in an isolated Shadow DOM.
 * Re-runs on SPA navigation (pushState/popstate/hash) so single-page stores work too. */
import { h, render } from "preact";
import widgetCss from "./widget.css?inline";
import { Widget } from "./Widget";
import { waitForContent, looksLikePdp } from "../lib/crawler";
import { classify } from "../lib/engine";
import { getCached, putCached } from "../lib/cache";

const ROOT_ID = "nurturesafe-root";
let running = false;
let lastUrl = "";

function removeWidget() {
  document.getElementById(ROOT_ID)?.remove();
}

async function run() {
  if (running) return;
  running = true;
  try {
    removeWidget();
    const t0 = performance.now();
    const crawl = await waitForContent();
    if (crawl.isListing) return; // never on listing/search grids

    // nothing to read: show a gentle fallback only on pages that look like a product page
    const found = crawl.hasSignal;
    if (!found && !looksLikePdp()) return;

    const cached = found ? await getCached(location.href) : undefined;
    const result = found ? (cached?.result ?? classify(crawl.scanText, { product: crawl.product, block: crawl.blockText })) : null;
    const crawlMs = Math.max(260, Math.round(performance.now() - t0) + 160);
    const product = cached?.product ?? crawl.product;

    // isolated host — Shadow DOM so the store's CSS can't leak in
    const host = document.createElement("div");
    host.id = ROOT_ID;
    const shadow = host.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = widgetCss;
    const mount = document.createElement("div");
    shadow.append(style, mount);
    document.documentElement.appendChild(host);

    const rescan = () => { lastUrl = ""; running = false; removeWidget(); void run(); };
    render(h(Widget, { result, product, crawlMs, found, onRescan: rescan }), mount);

    if (found && result && !cached) await putCached(location.href, result, product);
  } catch {
    /* fail quiet on hostile pages */
  } finally {
    running = false;
  }
}

function schedule() {
  if (location.href === lastUrl) return;
  lastUrl = location.href;
  removeWidget();
  // let the SPA render the new route first
  setTimeout(() => void run(), 400);
}

// initial
lastUrl = location.href;
void run();

// SPA route changes
const wrap = (type: "pushState" | "replaceState") => {
  const orig = history[type];
  history[type] = function (this: History, ...args: Parameters<History["pushState"]>) {
    const ret = orig.apply(this, args);
    schedule();
    return ret;
  };
};
wrap("pushState");
wrap("replaceState");
window.addEventListener("popstate", schedule);
window.addEventListener("hashchange", schedule);
