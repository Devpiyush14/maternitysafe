/* PDP crawler: extract the ingredient block, detect listing pages, wait for SPA hydration. */

const LABEL = /\b(ingredients?|full ingredient|ingredient list|inci|drug facts|what'?s in it|composition|formulation)\b/i;
const TRIGGER = /^\s*(ingredients?|full ingredients?|inci|drug facts|composition)\b/i;

/** Gently reveal collapsed ingredient sections (details + ingredient-labelled tabs/accordions),
 *  so lazy-rendered lists come into the DOM. Only clicks controls whose own label is an
 *  ingredient heading, to avoid triggering navigation. */
export function expandSections(): void {
  document.querySelectorAll<HTMLDetailsElement>("details:not([open])").forEach((d) => {
    try { d.open = true; } catch { /* ignore */ }
  });
  const toggles = document.querySelectorAll<HTMLElement>(
    '[aria-expanded="false"], [role="tab"], [role="button"], button, summary, .accordion-title, [class*="accordion"] [class*="title"], [class*="tab"]'
  );
  toggles.forEach((el) => {
    if (el.tagName === "A" && (el as HTMLAnchorElement).href) return; // never follow links
    const t = (el.textContent || "").trim();
    if (t.length <= 40 && TRIGGER.test(t)) { try { el.click(); } catch { /* ignore */ } }
  });
}

export interface CrawlResult {
  blockText: string;
  scanText: string;
  product: string;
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
  const pageText = document.body ? document.body.innerText || "" : "";
  const scanText = (blockText + "\n" + pageText).slice(0, 200000);
  const hasSignal = LABEL.test(blockText) || LABEL.test(pageText);
  return { blockText, scanText, product: productName(), hasSignal, isListing: looksLikeListing() };
}

/** Resolve once the PDP looks hydrated (ingredient signal present) or after a timeout.
 *  Expands collapsed ingredient sections on each pass. */
export function waitForContent(timeoutMs = 6000): Promise<CrawlResult> {
  return new Promise((resolve) => {
    expandSections();
    const first = crawl();
    if (first.hasSignal) return resolve(first);

    let done = false;
    const finish = (r: CrawlResult) => { if (done) return; done = true; obs.disconnect(); clearTimeout(timer); resolve(r); };

    const obs = new MutationObserver(() => {
      const r = crawl();
      if (r.hasSignal) { expandSections(); finish(crawl()); }
    });
    obs.observe(document.documentElement, { childList: true, subtree: true, characterData: true });
    const timer = setTimeout(() => { expandSections(); finish(crawl()); }, timeoutMs);
  });
}
