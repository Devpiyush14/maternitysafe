/* Per-URL verdict cache + check counter via chrome.storage.local.
 * (chrome.storage is extension-scoped and shared across content script, popup and SW —
 *  unlike IndexedDB in a content script, which is the host page's origin.) */
import type { Classification } from "../types";
import { INDEX_VERSION } from "./toxicology";

/** Bump whenever crawler/engine logic changes a result without the toxicology index changing,
 *  so stale cached verdicts from an older build are invalidated. */
const LOGIC_VERSION = "2";
const CACHE_VERSION = INDEX_VERSION + "/" + LOGIC_VERSION;

interface CachedVerdict { v: string; at: number; result: Classification; product: string }

const keyFor = (url: string) => "verdict:" + url.split("#")[0].split("?")[0];

export async function getCached(url: string): Promise<CachedVerdict | undefined> {
  try {
    const key = keyFor(url);
    const store = await chrome.storage.local.get(key);
    const hit = store[key] as CachedVerdict | undefined;
    if (hit && hit.v === CACHE_VERSION && Date.now() - hit.at < 7 * 864e5) return hit;
  } catch { /* storage unavailable — ignore */ }
  return undefined;
}

export async function putCached(url: string, result: Classification, product: string): Promise<void> {
  try {
    await chrome.storage.local.set({ [keyFor(url)]: { v: CACHE_VERSION, at: Date.now(), result, product } });
    const { checks = 0 } = await chrome.storage.local.get("checks");
    await chrome.storage.local.set({ checks: (checks as number) + 1 });
  } catch { /* ignore */ }
}

export async function getChecks(): Promise<number> {
  try { const { checks = 0 } = await chrome.storage.local.get("checks"); return checks as number; }
  catch { return 0; }
}
