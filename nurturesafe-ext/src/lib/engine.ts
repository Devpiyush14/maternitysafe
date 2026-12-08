/* Classifier: context detection, then exact alias match, then fuse.js fuzzy pass for variants/typos.
 * Context (domain / format / profile) gates entries and aliases and picks per-context severity,
 * so the same string can mean different things on a moisturiser, a drink or a supplement. */
import Fuse from "fuse.js";
import { INDEX } from "./toxicology";
import type {
  Category, Classification, ClassifyOptions, ContextRule, Domain, Format, Ingredient, PageContext,
  ScannedIngredient,
} from "../types";

function norm(s: string): string {
  return (s || "").toLowerCase().replace(/[‐-―]/g, "-").replace(/\s+/g, " ");
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const reCache = new Map<string, RegExp>();
function aliasRegex(alias: string): RegExp {
  let re = reCache.get(alias);
  if (!re) {
    re = new RegExp("(^|[^a-z0-9])" + escapeRe(norm(alias)) + "([^a-z0-9]|$)", "i");
    reCache.set(alias, re);
  }
  return re;
}
const rx = (src: string) => new RegExp(src, "i");

/* ---------------------------------- context ---------------------------------- */

const DOMAIN_SIGNALS: Array<[Domain, RegExp]> = [
  ["supplement", /supplement facts|dietary supplement|food supplement|herbal supplement|\b(softgels?|capsules?|caplets?|gummies|lozenges?|tablets?)\b|prenatal vitamin|multivitamin|\btincture\b|\bherbal tea\b/],
  ["food", /nutrition facts|nutrition(al)? information|per 100 ?(g|ml)|serving size|\bcalories\b|\bkcal\b|allergy advice|\bbest before\b|\buse by\b|\bkeep refrigerated\b|\b\d+(\.\d+)? ?% ?(abv|vol)\b|\b(beverage|drink|snack|sauce|cheese|meat|fish|seafood|wine|beer|liqueur|juice|soda)\b/],
  ["household", /insect repellent|\brepels?\b|mosquito|\bticks?\b|\blice\b|\bnits\b|epa reg|pesticide|insecticide|\bscabies\b/],
  ["cosmetic", /\b(aqua|parfum|fragrance|inci)\b|\bci \d{5}\b|\b(serum|cream|lotion|shampoo|conditioner|moisturi[sz]er|cleanser|toner|sunscreen|spf|makeup|foundation|concealer|mascara|lipstick|nail polish|nail|polish|deodorant|antiperspirant|toothpaste|mouthwash|hair|skin|tanning|tan|bronzer|powder|balm|ointment)\b/],
];

const FORMAT_SIGNALS: Array<[Format, RegExp]> = [
  ["spray", /\b(spray|aerosol|mist|airbrush|spray tan|tanning booth)\b/],
  ["loose-powder", /\b(loose powder|setting powder|baby powder|talcum|dusting powder|body powder)\b/],
  ["pressed-powder", /\b(pressed powder|compact|eyeshadow|blush|bronzer)\b/],
  ["rinse-off", /\b(shampoo|conditioner|cleanser|face wash|body wash|wash|soap|scrub|mask)\b/],
];

export function detectContext(text: string, opts: ClassifyOptions = {}): PageContext {
  const title = norm(opts.product || "");
  // Domain from title + ingredient block; fall back to the top of the page text.
  const sample = norm(title + " \n " + (opts.block || "") + " \n " + (opts.block ? "" : text.slice(0, 20000)));
  const domains: Domain[] = [];
  for (const [d, re] of DOMAIN_SIGNALS) if (re.test(sample)) domains.push(d);
  const formats: Format[] = [];
  for (const [f, re] of FORMAT_SIGNALS) if (re.test(title)) formats.push(f);
  if (!formats.includes("rinse-off")) formats.push("leave-on");
  return { domains, formats, profile: opts.profile, pku: !!opts.pku };
}

const inDomains = (ctx: PageContext, ds?: Domain[]) => !ds || ds.some((d) => ctx.domains.includes(d));

/* ---------------------------------- negation ---------------------------------- */

/** Remove "talc-free", "free of parabens, sulfates and phthalates", "no alcohol" style claims,
 *  so a marketing claim never counts as the ingredient being present. */
function stripNegations(hay: string): string {
  return hay
    .replace(/\bfree (of|from)\s+[a-z0-9 ,&/-]{0,80}?(?=[.;:!\n]|$)/g, " ")
    .replace(/\b(no added|no|without|0%)\s+[a-z0-9-]+( [a-z0-9-]+){0,2}/g, " ")
    .replace(/\b[a-z0-9]+(-[a-z0-9]+)*[- ]free\b/g, " ");
}

/* ---------------------------------- matching ---------------------------------- */

interface AliasRow { alias: string; ingredient: Ingredient }

// Fuzzy rows: only long, ungated, non-strict aliases (short acronyms cause noise at 0.28).
const aliasRows: AliasRow[] = INDEX.filter((ing) => !ing.noFuzzy).flatMap((ing) =>
  ing.aliases
    .filter((a) => a.length >= 6 && !ing.aliasGates?.[a])
    .map((alias) => ({ alias, ingredient: ing }))
);

const fuse = new Fuse(aliasRows, {
  keys: ["alias"],
  includeScore: true,
  threshold: 0.28, // tolerant of minor variants/typos, strict enough to avoid noise
  ignoreLocation: true,
  minMatchCharLength: 6,
});

/** Split an ingredient blob into candidate tokens for the fuzzy pass. */
function tokens(text: string): string[] {
  return norm(text)
    .split(/[,;•|\n()\[\]]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 6 && t.length <= 60);
}

function withoutExcludes(hay: string, ing: Ingredient): string {
  if (!ing.excludes) return hay;
  let out = hay;
  for (const ex of ing.excludes) out = out.split(norm(ex)).join(" ");
  return out;
}

function gateOk(ing: Ingredient, alias: string, ctx: PageContext, title: string): boolean {
  const g = ing.aliasGates?.[alias];
  if (!g) return true;
  if (g.domains && !g.domains.some((d) => ctx.domains.includes(d))) return false;
  if (g.notDomains && g.notDomains.some((d) => ctx.domains.includes(d))) return false;
  if (g.product && !rx(g.product).test(title)) return false;
  return true;
}

function exactHits(ing: Ingredient, hay: string, ctx: PageContext, title: string): string[] {
  const h = withoutExcludes(hay, ing);
  const hits: string[] = [];
  for (const a of [...ing.aliases, ...(ing.strict || [])]) {
    if (gateOk(ing, a, ctx, title) && aliasRegex(a).test(h)) hits.push(a);
  }
  for (const p of ing.patterns || []) if (rx(p).test(h)) hits.push("pattern:" + p);
  for (const t of ing.productTriggers || []) {
    if (rx(t.product).test(title) && (!t.text || rx(t.text).test(title + " " + h))) hits.push("product:" + t.product);
  }
  return hits;
}

function ruleApplies(r: ContextRule, ctx: PageContext, matched: string[], title: string, hay: string): boolean {
  const w = r.when;
  if (w.domains && !w.domains.some((d) => ctx.domains.includes(d))) return false;
  if (w.formats && !w.formats.some((f) => ctx.formats.includes(f))) return false;
  if (w.notFormats && w.notFormats.some((f) => ctx.formats.includes(f))) return false;
  if (w.profile && ctx.profile !== w.profile) return false;
  if (w.pku && !ctx.pku) return false;
  if (w.product && !rx(w.product).test(title)) return false;
  if (w.text && !rx(w.text).test(hay)) return false;
  if (w.anyAlias && !w.anyAlias.some((a) => matched.includes(a))) return false;
  if (w.onlyAliases && !(matched.length > 0 && matched.every((a) => w.onlyAliases!.includes(a)))) return false;
  return true;
}

/** Apply the first matching context rule and record what matched. */
function effective(ing: Ingredient, matched: string[], ctx: PageContext, title: string, hay: string): Ingredient {
  const rule = (ing.rules || []).find((r) => ruleApplies(r, ctx, matched, title, hay));
  const out: Ingredient = { ...ing, matched };
  if (rule) {
    out.category = rule.category;
    out.severity = rule.severity;
    if (rule.note) out.note = rule.note;
  }
  return out;
}

/* ---------------------------- full ingredient-list parsing ---------------------------- */

// Section headings / marketing words that mark the END of an ingredient list.
const STOP_RE = /\b(how to use|directions|benefits?|about this|description|key ingredients?|why we love|hero ingredients?|reviews?|rating|shipping|returns?|disclaimer|warnings?|caution|storage|manufactured|marketed by|imported by|country of origin|net (wt|weight|quantity|vol)|best before|use by|mrp|highlights?|suitable for|skin type|how it works|faq|q&a|customers? also)\b/i;
const INGREDIENTS_LABEL = /(full ingredient list|full list of ingredients|ingredients?|inci|composition|drug facts)\s*[:\-–—]?/i;

/** Turn embedded-HTML (Nykaa stores the list as "<p><b>Full Ingredient List:</b>Water, …</p>")
 *  into plain text: tags become separators and a few entities are decoded, so no tag fragment
 *  ("b>", "</p") survives into an ingredient. */
function htmlToText(s: string): string {
  return s
    .replace(/<\s*\/?\s*(li|p|br|ul|ol|div|tr)\b[^>]*>/gi, ", ")  // block tags → separators
    .replace(/<[^>]*>/g, " ")                                      // remaining inline tags
    .replace(/&amp;/g, "&").replace(/&nbsp;/g, " ").replace(/&lt;/g, " ").replace(/&gt;/g, " ")
    .replace(/&#?\w{1,8};/g, " ");
}

/** Clean one raw list item into a display/match string, or "" to drop it. */
function cleanItem(s: string): string {
  let t = s.replace(/\([^)]*\)/g, " ")           // drop parentheticals (common-name notes, "(and)")
    .replace(/["'`{}\[\]\\]/g, " ")              // strip JSON/markup punctuation (embedded data)
    .replace(/<[^>]*>/g, " ")                    // strip stray HTML tags
    .replace(/\b\d+(\.\d+)? ?%/g, " ")           // strip percentages
    .replace(/^\s*[:\-–—]+\s*/, " ")             // leading colon/dash from a "key: value" split
    .replace(/^\s*(and|or|may contain|contains|ingredients?|inci|composition)\b[:\s]*/i, " ")
    .replace(/\*+/g, " ")
    .replace(/[.,;:·•|]+$/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (t.length < 2 || t.length > 50) return "";
  if (!/[a-z]/i.test(t)) return "";              // must contain a letter
  if (/[:{}]/.test(t)) return "";                // leftover JSON key:value junk
  if (t.split(/\s+/).length > 6) return "";      // a phrase/sentence, not an ingredient
  if (STOP_RE.test(t)) return "";
  return t;
}

/** Split one ingredient-list segment into cleaned items. */
function splitSegment(seg: string): string[] {
  // cut at the next JSON key boundary (e.g. ...tocopherol","howtouse":...) or stop-word heading
  let body = seg;
  const jsonEnd = body.search(/["'`]?\s*[,}]\s*["'`][a-z0-9_ ]+["'`]?\s*:/i);
  if (jsonEnd > 20) body = body.slice(0, jsonEnd);
  const stop = body.search(STOP_RE);
  if (stop > 40) body = body.slice(0, stop);
  return body.split(/[,;•·|\n\/]+/).map(cleanItem).filter(Boolean);
}

/** Parse the real ingredient list from the page: try the extracted block first,
 *  then every "Ingredients…" occurrence in the full text, and keep the best list. */
export function parseIngredients(text: string, block = ""): string[] {
  const candidates: string[] = [];
  const pushFrom = (src: string) => {
    const n = norm(htmlToText(src));
    let m: RegExpExecArray | null;
    const re = new RegExp(INGREDIENTS_LABEL.source, "gi");
    while ((m = re.exec(n)) !== null) candidates.push(n.slice(m.index + m[0].length, m.index + m[0].length + 4000));
  };
  if (block) { pushFrom(block); candidates.push(norm(htmlToText(block))); }
  pushFrom(text);

  let best: string[] = [];
  for (const seg of candidates) {
    const items = dedupe(splitSegment(seg));
    if (items.length > best.length) best = items;
  }
  return best.slice(0, 120);
}

function dedupe(items: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const it of items) {
    const k = norm(it);
    if (!seen.has(k)) { seen.add(k); out.push(it); }
  }
  return out;
}

export function countIngredients(text: string, block = ""): number {
  return parseIngredients(text, block).length;
}

/* ---------------------------- per-ingredient classification ---------------------------- */

const CAT_RANK: Record<Category, number> = { A: 3, B: 2, C: 1 };

/** Classify a single ingredient string against the index. Returns the worst (A>B>C,
 *  then highest severity) effective match, or null when it is not in our index. */
function classifyToken(tok: string, ctx: PageContext, title: string): Ingredient | null {
  const hay = " " + norm(tok) + " ";
  let best: Ingredient | null = null;
  for (const ing of INDEX) {
    if (!inDomains(ctx, ing.domains)) continue;
    const m = exactHits(ing, hay, ctx, title);
    if (!m.length) continue;
    const eff = effective(ing, m, ctx, title, hay);
    if (!best || CAT_RANK[eff.category] > CAT_RANK[best.category] ||
      (CAT_RANK[eff.category] === CAT_RANK[best.category] && eff.severity > best.severity)) best = eff;
  }
  if (best) return best;
  // fuzzy fallback for spelling variants
  const hit = fuse.search(tok, { limit: 1 })[0];
  if (hit && (hit.score ?? 1) <= 0.28) {
    const al = hit.item.alias.length;
    if (Math.abs(tok.length - al) <= Math.max(2, Math.round(al * 0.2))) {
      const ing = hit.item.ingredient;
      if (inDomains(ctx, ing.domains) && !ing.excludes?.some((ex) => norm(tok).includes(norm(ex)))) {
        return effective(ing, [hit.item.alias], ctx, title, hay);
      }
    }
  }
  return null;
}

export function classify(text: string, opts: ClassifyOptions = {}): Classification {
  const ctx = detectContext(text, opts);
  const title = norm(opts.product || "");
  const hay = stripNegations(" " + norm(text) + " " + title + " ");
  const hits = new Map<string, string[]>();

  // 1) exact alias / pattern / product-trigger match across the page (reliable;
  //    also catches hazards that never appear as a list item, e.g. aerosol benzene)
  for (const ing of INDEX) {
    if (!inDomains(ctx, ing.domains)) continue;
    const m = exactHits(ing, hay, ctx, title);
    if (m.length) hits.set(ing.name, m);
  }

  // 2) fuzzy pass on remaining tokens (catches "retinol palmitate" vs "retinyl palmitate" etc.)
  for (const tok of tokens(stripNegations(norm(text)))) {
    const hit = fuse.search(tok, { limit: 1 })[0];
    if (!hit || (hit.score ?? 1) > 0.28) continue;
    const al = hit.item.alias.length;
    if (Math.abs(tok.length - al) > Math.max(2, Math.round(al * 0.2))) continue;
    const ing = hit.item.ingredient;
    if (hits.has(ing.name) || !inDomains(ctx, ing.domains)) continue;
    if (ing.excludes?.some((ex) => tok.includes(norm(ex)))) continue;
    hits.set(ing.name, ["fuzzy:" + hit.item.alias]);
  }

  // 3) parse the actual ingredient list and classify each item, so EVERY ingredient
  //    gets a verdict — A/B/C when it is in our index, otherwise "none" (no known concern).
  const parsed = parseIngredients(text, opts.block || "");
  const ingredients: ScannedIngredient[] = [];
  const named = new Set<string>();
  for (const raw of parsed) {
    const ing = classifyToken(raw, ctx, title);
    if (ing) { ingredients.push({ raw, status: ing.category, name: ing.name, severity: ing.severity }); named.add(ing.name); }
    else ingredients.push({ raw, status: "none" });
  }

  // Build curated byCat from every index entry matched at page level (for rationale/sources),
  // and append page-level hazards that never showed up as a parsed list item.
  const byCat: Record<Category, Ingredient[]> = { A: [], B: [], C: [] };
  for (const ing of INDEX) {
    const m = hits.get(ing.name);
    if (!m) continue;
    const eff = effective(ing, m.map((x) => x.replace(/^fuzzy:/, "")), ctx, title, hay);
    byCat[eff.category].push(eff);
    if (!named.has(eff.name)) {
      ingredients.push({ raw: eff.name, status: eff.category, name: eff.name, severity: eff.severity });
      named.add(eff.name);
    }
  }

  const counts = {
    A: ingredients.filter((x) => x.status === "A").length,
    B: ingredients.filter((x) => x.status === "B").length,
    C: ingredients.filter((x) => x.status === "C").length,
    none: ingredients.filter((x) => x.status === "none").length,
    total: byCat.A.length + byCat.B.length + byCat.C.length,
  };

  let verdict: Classification["verdict"];
  let culprit: Ingredient | null = null;
  if (counts.A) { verdict = "no"; culprit = [...byCat.A].sort((a, b) => b.severity - a.severity)[0] || null; }
  else if (counts.B) { verdict = "caution"; culprit = [...byCat.B].sort((a, b) => b.severity - a.severity)[0] || null; }
  else verdict = "yes";

  let confidence: number;
  if (verdict === "no") confidence = Math.min(99.4, 95 + Math.min(counts.A, 4) * 1.1);
  else if (verdict === "caution") confidence = Math.min(97, 90 + counts.total * 0.6);
  else confidence = Math.min(99.2, 93 + counts.total * 0.8);
  confidence = Math.round(confidence * 10) / 10;

  return {
    verdict, culprit, byCat, ingredients, counts, confidence,
    ingredientCount: ingredients.length || countIngredients(text, opts.block || ""),
    context: ctx,
  };
}
