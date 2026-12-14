/* PDP crawler: extract the ingredient block, detect listing pages, wait for SPA hydration. */

import { parseIngredients } from "./engine";

const LABEL = /\b(ingredients?|full ingredient|ingredient list|inci|drug facts|what'?s in it|composition|formulation)\b/i;
// Generic "reveal the rest of the list" controls (TataCliq/Myntra "SHOW MORE", "VIEW ALL").
const MORE = /\b(show|view|read|see)\s+(more|all|full)\b|\ball ingredients\b|\bfull ingredients?\b|\+\s*more\b/i;
// A control worth clicking to reveal ingredients: its label mentions ingredients/composition,
// or it is the generic "Description / Details / More info" tab these stores hide the list under.
const TRIGGER = /\b(ingredients?|full ingredients?|inci|drug facts|composition|key ingredients?|description|details|more info(rmation)?|product info|about this product)\b/i;

/** Gently reveal collapsed ingredient sections (details + ingredient/description tabs & accordions),
 *  so lazy-rendered lists come into the DOM. Only clicks controls whose own label matches TRIGGER
 *  and never follows links, to avoid navigation. */
export function expandSections(): void {
  document.querySelectorAll<HTMLDetailsElement>("details:not([open])").forEach((d) => {
    try { d.open = true; } catch { /* ignore */ }
  });
  const toggles = document.querySelectorAll<HTMLElement>(
    '[aria-expanded="false"], [role="tab"], [role="button"], button, summary, .accordion-title, [class*="accordion"] [class*="title"], [class*="tab"], [class*="readmore" i], [class*="read-more" i], [class*="viewmore" i]'
  );
  toggles.forEach((el) => {
    if (el.tagName === "A" && (el as HTMLAnchorElement).href) return; // never follow links
    const t = (el.textContent || "").trim();
    if (t.length <= 42 && TRIGGER.test(t)) { try { el.click(); } catch { /* ignore */ } }
  });
  // Reveal lists truncated behind a generic "SHOW MORE"/"VIEW ALL" control, but only when it
  // sits inside an ingredient-labelled container (so we never expand reviews, Q&A, etc.).
  document.querySelectorAll<HTMLElement>(
    'button, [role="button"], span, [class*="more" i], [class*="expand" i], [class*="toggle" i], [class*="viewall" i], [class*="showall" i]'
  ).forEach((el) => {
    if (el.tagName === "A" && (el as HTMLAnchorElement).href) return;
    const t = (el.textContent || "").trim();
    if (t.length > 24 || !MORE.test(t)) return;
    const scope = el.closest("section,details,li,div,article");
    if (scope && LABEL.test((scope.textContent || "").slice(0, 600))) {
      try { el.click(); } catch { /* ignore */ }
    }
  });
}

/** Nudge lazy-loading / intersection-observed sections into rendering. */
export function nudgeLazyLoad(): void {
  try {
    const y = window.scrollY;
    window.scrollTo(0, document.body.scrollHeight);
    window.scrollTo(0, Math.round(document.body.scrollHeight / 2));
    window.scrollTo(0, y);
  } catch { /* ignore */ }
}

/** Many SPA stores (Nykaa, Amazon, etc.) ship the ingredient list inside embedded JSON
 *  (__NEXT_DATA__, __PRELOADED_STATE__, JSON-LD) before the DOM renders it. Pull that text
 *  so the parser can read ingredients even when the tab was never opened. */
export function embeddedDataText(): string {
  const out: string[] = [];
  // Any inline script (no src) may carry it: JSON-LD, __NEXT_DATA__, or a bare
  // `window.__PRELOADED_STATE__ = {...}` assignment (Nykaa, many React stores) with no type/id.
  document.querySelectorAll<HTMLScriptElement>("script:not([src])").forEach((s) => {
    const txt = s.textContent || "";
    if (txt.length > 12 && txt.length < 3_000_000 && /ingredient|composition|\binci\b/i.test(txt)) out.push(txt);
  });
  return out.join("\n").slice(0, 400000);
}

export interface CrawlResult {
  blockText: string;
  scanText: string;
  product: string;
  image: string;
  hasSignal: boolean;
  isListing: boolean;
}

function ingredientBlockText(): string {
  const hits: string[] = [];
  const nodes = document.querySelectorAll<HTMLElement>(
    "h1,h2,h3,h4,h5,dt,summary,button,span,strong,b,div,p,legend,th,[data-at*='ingredient'],#ingredients"
  );
  nodes.forEach((n) => {
    const t = (n.textContent || "").trim();
    if (t.length > 2 && t.length < 60 && LABEL.test(t)) {
      const scope = (n.closest("section,details,li,div,dd,article") || n.parentElement) as HTMLElement | null;
      let block = scope ? scope.innerText || scope.textContent || "" : "";
      if (block.length < 80 && n.nextElementSibling) {
        block += " " + ((n.nextElementSibling as HTMLElement).innerText || "");
      }
      if (block) hits.push(block);
    }
  });
  return hits.join("\n");
}

function looksLikeListing(): boolean {
  const tiles = document.querySelectorAll(
    '[data-component-type="s-search-result"], .product-tile, .product-card, li.product, .grid-tile, [class*="ProductCard"], [class*="product-grid"] a'
  );
  const prices = document.querySelectorAll('[class*="price"], [data-price], .a-price');
  return tiles.length >= 8 && prices.length >= 8;
}

/** Best product image URL on the page: og:image / twitter:image, else the largest rendered <img>. */
export function productImage(): string {
  const metas = ['meta[property="og:image"]', 'meta[property="og:image:secure_url"]', 'meta[name="twitter:image"]'];
  for (const sel of metas) {
    const c = document.querySelector<HTMLMetaElement>(sel)?.content?.trim();
    if (c && /^https?:\/\//i.test(c)) return c;
  }
  let best = "", bestArea = 0;
  document.querySelectorAll<HTMLImageElement>("img").forEach((img) => {
    const src = img.currentSrc || img.src;
    if (!src || !/^https?:\/\//i.test(src) || /sprite|logo|icon|placeholder|\.svg($|\?)/i.test(src)) return;
    const area = img.naturalWidth * img.naturalHeight || img.clientWidth * img.clientHeight;
    if (area > bestArea && img.clientWidth >= 120 && img.clientHeight >= 120) { bestArea = area; best = src; }
  });
  return best;
}

export function productName(): string {
  const og = document.querySelector<HTMLMetaElement>('meta[property="og:title"]');
  if (og?.content) return og.content.trim();
  const h1 = document.querySelector("h1");
  return h1 ? (h1.textContent || "").trim().slice(0, 90) : document.title.slice(0, 90);
}

/** Looks like a single product page (not a listing): a product title + price signal. */
export function looksLikePdp(): boolean {
  const og = document.querySelector('meta[property="og:type"]')?.getAttribute("content") || "";
  if (/product/i.test(og)) return true;
  const h1 = document.querySelector("h1");
  const price = /\b(₹|\$|€|£|rs\.?|usd|eur|gbp|mrp|price)\b/i.test(document.body?.innerText?.slice(0, 20000) || "");
  const cart = !!document.querySelector('[class*="add-to" i],[id*="add-to" i],[data-add-to-cart],button[name*="add" i]');
  return !!h1 && price && (cart || !!document.querySelector('[class*="product" i]'));
}

export function crawl(): CrawlResult {
  const blockText = ingredientBlockText();
  const embedded = embeddedDataText();
  const pageText = document.body ? document.body.innerText || "" : "";
  const block = (blockText + "\n" + embedded).slice(0, 300000);
  const scanText = (blockText + "\n" + embedded + "\n" + pageText).slice(0, 400000);
  const hasSignal = LABEL.test(blockText) || LABEL.test(embedded) || LABEL.test(pageText);
  return { blockText: block, scanText, product: productName(), image: productImage(), hasSignal, isListing: looksLikeListing() };
}

/** How many ingredients the current page actually yields when parsed — the real signal that
 *  the list has rendered, as opposed to the mere word "ingredients" sitting in nav or JSON. */
function listCount(r: CrawlResult): number {
  try { return parseIngredients(r.scanText, r.blockText).length; } catch { return 0; }
}

// A parsed list this long is a real INCI list, so we can stop waiting.
const GOOD_LIST = 5;

/** Resolve once the PDP's ingredient list has actually rendered (enough parsed items), or
 *  after a timeout. Expands collapsed/truncated ingredient sections on each pass and keeps the
 *  richest capture seen, so a late-hydrating SPA list isn't missed and a stray mention never
 *  ends the wait with an empty list. */
export function waitForContent(timeoutMs = 9000): Promise<CrawlResult> {
  return new Promise((resolve) => {
    nudgeLazyLoad();
    expandSections();
    let best = crawl();
    let bestN = listCount(best);
    if (bestN >= GOOD_LIST) return resolve(best);

    let done = false;
    let settle = 0; // consecutive timed polls with no richer list
    const finish = (r: CrawlResult) => {
      if (done) return;
      done = true; obs.disconnect(); clearTimeout(timer); clearInterval(poke); clearTimeout(debounce); resolve(r);
    };
    const consider = (fromPoll: boolean) => {
      const r = crawl();
      const n = listCount(r);
      if (n > bestN) { best = r; bestN = n; settle = 0; }
      else if (fromPoll) settle++;
      if (bestN >= GOOD_LIST) return finish(best);
      // A short but genuine list (e.g. a 3-ingredient product): stop once it has settled.
      if (fromPoll && best.hasSignal && bestN >= 1 && settle >= 3) finish(best);
    };

    // Mutations only enrich `best` (never end early on a weak list); they're debounced since
    // SPA hydration fires many of them.
    let debounce: ReturnType<typeof setTimeout>;
    const obs = new MutationObserver(() => {
      clearTimeout(debounce);
      debounce = setTimeout(() => { expandSections(); consider(false); }, 300);
    });
    obs.observe(document.documentElement, { childList: true, subtree: true, characterData: true });
    // Timed polls drive the settle counter and keep re-revealing lazy/truncated sections.
    const poke = setInterval(() => { nudgeLazyLoad(); expandSections(); consider(true); }, 1200);
    const timer = setTimeout(() => { expandSections(); consider(false); finish(best); }, timeoutMs);
  });
}
