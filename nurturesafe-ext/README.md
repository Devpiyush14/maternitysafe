# NurtureSafe — v2 (Preact + Vite + MV3)

The same gentle pregnancy-safety UX as the vanilla build, re-architected on a modern,
**light** extension stack. Fully offline — no API key, no data leaves the device.

## Tech stack
| Layer | Choice | Why |
|-------|--------|-----|
| UI | **Preact 10 + TypeScript** | ~4kB runtime → popup renders <100ms, well under Chrome's memory budget |
| Build | **Vite 5 + `@crxjs/vite-plugin`** | MV3-native bundling + HMR for popup, content script & service worker |
| Isolation | **Shadow DOM** (`attachShadow`) | host store CSS (Sephora/Amazon/Ulta) cannot leak into the widget |
| Hydration | **MutationObserver** | waits for SPA PDPs to render the ingredient node |
| Matching | **Fuse.js 7** | fuzzy pass catches variants/typos (e.g. *retinol palmitate* → *retinyl palmitate*) |
| Cache | **`chrome.storage.local`** | extension-scoped verdict cache + counter, shared across popup/content/SW |
| Motion | **CSS `@keyframes`** | breathing pill, spring card-in, sparkle — no animation library |
| Icons | **Inline SVG** | zero icon-font/runtime weight |
| Type | Literata (headings) / Inter (body) with Georgia/system fallbacks | editorial authority, no bundled font bytes by default |

### Deliberate deviations from the proposed stack (kept it *light*)
- **Framer Motion → CSS keyframes**, **lucide-react / Tailwind runtime → inline SVG + scoped CSS**: identical pixels, ~50kB+ saved, no fight with the <100ms / <35MB targets.
- **idb-keyval dropped**: IndexedDB in a content script is the *host page's* origin (per-site, unshared). `chrome.storage.local` is the correct extension-scoped store. The toxicology index is compiled in, so no client DB is needed for the MVP.
- Add `@fontsource/literata` + `@fontsource/inter` if you want the exact typefaces bundled.

## Project layout
```
manifest.config.ts     @crxjs defineManifest (MV3)
vite.config.ts         preact + crx plugins
index.html             popup entry
public/icons/          brand emblem (shield + sprout) 16/32/48/128
src/
  background.ts        service worker (lifecycle)
  content/
    content.ts         crawl → classify → render widget in Shadow DOM
    Widget.tsx         scanning → verdict → minimized state machine
    widget.css         scoped widget styles (?inline into shadow)
  popup/               Popup.tsx + popup.css + main.tsx
  components/          BrandMark, icons, ScanPill, VerdictCard
  lib/
    toxicology.ts      clinical index (~54 ingredients, A/B/C) + sources
    engine.ts          classify() — exact regex + Fuse.js fuzzy fallback
    crawler.ts         DOM extraction + MutationObserver
    cache.ts           chrome.storage verdict cache
  types.ts
```

## Develop & build
```bash
npm install
npm run dev     # HMR dev build → load the printed dist/ as unpacked
npm run build   # tsc type-check + production bundle to dist/
npm run zip     # dist/ → nurturesafe.zip for the Chrome Web Store
```
Load `dist/` via `chrome://extensions` → Developer mode → **Load unpacked**. Open any
skincare/wellness PDP; the verdict card animates in top-right.

> Decision-support, **not** medical advice. Always confirm with your clinician.
