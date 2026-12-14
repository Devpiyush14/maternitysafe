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

/** Load the product image cross-origin and only keep it if it won't taint a canvas (so the share
 *  card can still be exported). Returns a decoded <img> for synchronous drawing, or null. */
function loadProductImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.referrerPolicy = "no-referrer";
    const done = (ok: boolean) => resolve(ok ? img : null);
    img.onload = () => {
      try {
        const c = document.createElement("canvas");
        c.width = c.height = 8;
        c.getContext("2d")!.drawImage(img, 0, 0, 8, 8);
        c.toDataURL(); // throws if the image tainted the canvas (CDN without CORS)
        done(true);
      } catch { done(false); }
    };
    img.onerror = () => done(false);
    setTimeout(() => done(false), 4000); // don't block the widget on a slow image
    img.src = src;
  });
}

async function run() {
  if (running) return;
  running = true;
  try {
    removeWidget();
    const t0 = performance.now();
    const crawl = await waitForContent();
    if (crawl.isListing) return; // never on listing/search grids

    const isPdp = crawl.hasSignal || looksLikePdp();
    if (!isPdp) return; // not a product page

    // Classify from whatever we read; "found" means we actually captured ingredients.
    // Ignore any stale cache entry from an older build that predates the per-ingredient list.
    const rawCached = await getCached(location.href);
    const cached = Array.isArray(rawCached?.result?.ingredients) ? rawCached : undefined;
    const classified = cached?.result ?? classify(crawl.scanText, { product: crawl.product, block: crawl.blockText });
    const found = (classified.ingredients?.length ?? 0) >= 1 || classified.counts.total >= 1;
    const result = found ? classified : null;
    const crawlMs = Math.max(260, Math.round(performance.now() - t0) + 160);
    const product = cached?.product ?? crawl.product;
    const productImg = found ? await loadProductImage(crawl.image) : null;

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
    render(h(Widget, { result, product, crawlMs, found, productImg, onRescan: rescan }), mount);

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

/* On WhatsApp Web the script is only a share helper: when the background says the user is sharing,
 * open WhatsApp's own "New chat" picker so they choose a chat, then paste the copied message. */
function openWhatsAppNewChat() {
  const sels = [
    'div[role="button"][aria-label="New chat"]', '[aria-label="New chat"]', '[title="New chat"]',
    '[aria-label*="new chat" i]', '[title*="new chat" i]',
    'span[data-icon="new-chat-outline"]', 'span[data-icon="new-chat"]', 'span[data-icon="chat"]',
  ];
  const tryClick = (): boolean => {
    for (const s of sels) {
      const el = document.querySelector<HTMLElement>(s);
      if (el) { (el.closest("div[role=button],button,[role=button]") as HTMLElement | null ?? el).click(); return true; }
    }
    return false;
  };
  if (tryClick()) return;
  let n = 0;
  const iv = setInterval(() => { if (tryClick() || ++n > 24) clearInterval(iv); }, 300); // up to ~7s for load
}

if (location.hostname === "web.whatsapp.com") {
  chrome.runtime.onMessage.addListener((msg) => { if (msg?.type === "waNewChat") openWhatsAppNewChat(); });
} else {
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
}
