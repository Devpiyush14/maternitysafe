export type Category = "A" | "B" | "C";
export type Verdict = "no" | "caution" | "yes";

/** What kind of product the page is selling (detected from title + ingredient block). */
export type Domain = "cosmetic" | "food" | "supplement" | "household";
/** Product format, detected from the title. */
export type Format = "spray" | "loose-powder" | "pressed-powder" | "rinse-off" | "leave-on";
/** Optional user profile. Undefined = generic pregnancy & nursing view. */
export type Profile = "pregnant" | "nursing";
/** How strong the evidence behind the rating is (drives UI wording). */
export type Evidence = "harm" | "precaution" | "reassurance";

export interface Source {
  title: string;
  url: string;
}

/** Gate for a single alias: it only counts when the page context matches. */
export interface AliasGate {
  domains?: Domain[];     // page must be one of these domains
  notDomains?: Domain[];  // page must not be any of these domains
  product?: string;       // regex source tested against the product title
}

/** Context override. First matching rule replaces category/severity. */
export interface ContextRule {
  when: {
    domains?: Domain[];
    formats?: Format[];
    notFormats?: Format[];
    profile?: Profile;
    pku?: boolean;
    product?: string;       // regex source tested against product title
    text?: string;          // regex source tested against the scanned text
    anyAlias?: string[];    // rule applies if any of these aliases matched
    onlyAliases?: string[]; // rule applies if every matched alias is in this list
  };
  category: Category;
  severity: number;
  note?: string;
}

/** Product-level trigger for hazards that never appear in an ingredient list. */
export interface ProductTrigger {
  product: string; // regex source tested against product title
  text?: string;   // optional regex source that must also match title + scanned text
}

export interface Ingredient {
  name: string;
  category: Category;
  severity: number;
  klass: string;
  aliases: string[];
  rationale: string;
  trimester: string;
  swap?: string;
  sources: Source[];
  /** Whole-token-only aliases: never used by the fuzzy pass (short acronyms, common words). */
  strict?: string[];
  /** Raw regex sources matched against the text (e.g. "perfluoro\\w*"). */
  patterns?: string[];
  /** Exclude this entry's aliases from the fuzzy pass. */
  noFuzzy?: boolean;
  /** Entry only applies on pages of these domains. */
  domains?: Domain[];
  /** Per-alias context gates. */
  aliasGates?: Record<string, AliasGate>;
  /** Phrases removed from the text before this entry is matched (e.g. "iron oxides"). */
  excludes?: string[];
  productTriggers?: ProductTrigger[];
  rules?: ContextRule[];
  /** Preparation / usage guidance shown with the verdict (e.g. "heat until steaming hot"). */
  note?: string;
  evidence?: Evidence;
  /** Filled in by the classifier: which aliases or triggers matched. */
  matched?: string[];
}

export interface ClassifyOptions {
  product?: string;
  /** Extracted ingredient block (used for domain detection). */
  block?: string;
  profile?: Profile;
  pku?: boolean;
}

export interface PageContext {
  domains: Domain[];
  formats: Format[];
  profile?: Profile;
  pku: boolean;
}

/** One ingredient as it was read off the page, with the category we assigned it.
 *  `status: "none"` = parsed from the list but not in our risk index (no known concern). */
export interface ScannedIngredient {
  raw: string;                 // text exactly as it appears on the page
  status: Category | "none";
  name?: string;               // matched index entry name (when status is A/B/C)
  severity?: number;
}

export interface Classification {
  verdict: Verdict;
  culprit: Ingredient | null;
  byCat: Record<Category, Ingredient[]>;
  /** Every ingredient parsed from the page, in list order, each tagged A/B/C or "none". */
  ingredients: ScannedIngredient[];
  counts: { A: number; B: number; C: number; none: number; total: number };
  confidence: number;
  ingredientCount: number;
  context?: PageContext;
}
