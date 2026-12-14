/* Share-A: render the current verdict as a branded 1080x1350 PNG, drawn on a canvas from the
 * Classification (no DOM screenshot). Built synchronously so it stays inside the click gesture
 * that navigator.share() requires. */
import type { Classification, Verdict } from "../types";

const W = 1080;
const FOOTER_H = 212;
const MIN_H = 820;

// Palette mirrors the in-widget tokens (src/content/widget.css).
const C = {
  ink: "#273b32",
  brand: "#3e6b56",
  brandD: "#2e5242",
  muted: "#6d7f76",
  line: "#e4efe4",
  surface: "#f5fbf2",
  safe: "#3e6b56", safeBg: "#eaf6ee",
  warn: "#b7791f", warnBg: "#fdf3e0",
  danger: "#b91c1c", dangerBg: "#fee2e2",
};

const SANS = 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const SERIF = 'Georgia, "Times New Roman", serif';

const VERDICT: Record<Verdict, { word: string; sub: string; fg: string; bg: string }> = {
  no: { word: "Not maternity safe", sub: "We'd skip this one for now.", fg: C.danger, bg: C.dangerBg },
  caution: { word: "Safe with care", sub: "Fine in moderation \u2014 mind the dose & trimester.", fg: C.warn, bg: C.warnBg },
  yes: { word: "Maternity safe", sub: "Looks lovely for pregnancy & nursing.", fg: C.safe, bg: C.safeBg },
};

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Break a string with no spaces (a URL) into lines that each fit `max`, at most `maxLines`. */
function wrapChars(ctx: CanvasRenderingContext2D, s: string, max: number, maxLines: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const ch of s) {
    if (ctx.measureText(line + ch).width > max && line) {
      lines.push(line); line = ch;
      if (lines.length === maxLines) break;
    } else line += ch;
  }
  if (lines.length < maxLines && line) lines.push(line);
  if (lines.length === maxLines) {
    const used = lines.join("").length;
    if (used < s.length) lines[maxLines - 1] = truncate(ctx, lines[maxLines - 1], max);
  }
  return lines;
}

function truncate(ctx: CanvasRenderingContext2D, s: string, max: number): string {
  if (ctx.measureText(s).width <= max) return s;
  let t = s;
  while (t.length > 1 && ctx.measureText(t + "\u2026").width > max) t = t.slice(0, -1);
  return t + "\u2026";
}

/** Draw wrapped text, return the y just below the last line. */
function wrap(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, max: number, lh: number, maxLines = 2): number {
  const words = s.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const test = line ? line + " " + w : w;
    if (ctx.measureText(test).width > max && line) { lines.push(line); line = w; }
    else line = test;
    if (lines.length === maxLines - 1 && ctx.measureText(line).width > max) break;
  }
  if (line) lines.push(line);
  const shown = lines.slice(0, maxLines);
  if (lines.length > maxLines) shown[maxLines - 1] = truncate(ctx, shown[maxLines - 1], max);
  shown.forEach((ln, i) => ctx.fillText(ln, x, y + i * lh));
  return y + shown.length * lh;
}

function shield(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number) {
  // rounded shield silhouette + sprout
  ctx.save();
  ctx.fillStyle = C.brand;
  ctx.beginPath();
  const top = cy - s, bot = cy + s * 1.15, half = s * 0.82;
  ctx.moveTo(cx, top);
  ctx.quadraticCurveTo(cx + half, top + s * 0.1, cx + half, cy - s * 0.1);
  ctx.quadraticCurveTo(cx + half, cy + s * 0.55, cx, bot);
  ctx.quadraticCurveTo(cx - half, cy + s * 0.55, cx - half, cy - s * 0.1);
  ctx.quadraticCurveTo(cx - half, top + s * 0.1, cx, top);
  ctx.closePath();
  ctx.fill();
  // sprout: stem + two leaves
  ctx.strokeStyle = "#a3e635";
  ctx.lineWidth = s * 0.14;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx, cy + s * 0.5);
  ctx.lineTo(cx, cy - s * 0.15);
  ctx.stroke();
  ctx.fillStyle = "#4ade80";
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(cx + dir * s * 0.28, cy - s * 0.05, s * 0.3, s * 0.17, dir * -0.7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function chip(ctx: CanvasRenderingContext2D, x: number, y: number, label: string, fg: string, bg: string): number {
  ctx.font = `700 26px ${SANS}`;
  const padX = 22, h = 54;
  const w = ctx.measureText(label).width + padX * 2;
  ctx.fillStyle = bg;
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.fillStyle = fg;
  ctx.textBaseline = "middle";
  ctx.fillText(label, x + padX, y + h / 2 + 1);
  ctx.textBaseline = "alphabetic";
  return x + w + 14;
}

/** Draw everything above the footer; return the y at the bottom of the body content.
 *  Independent of canvas height, so a measure pass can size the canvas before the real draw. */
function drawBody(ctx: CanvasRenderingContext2D, result: Classification, product: string, img?: HTMLImageElement | null): number {
  const v = VERDICT[result.verdict];
  const PAD = 72;
  let y = 96;

  // brand lockup
  shield(ctx, PAD + 26, y + 6, 34);
  ctx.fillStyle = C.brandD;
  ctx.font = `800 46px ${SANS}`;
  ctx.fillText("NurtureSafe", PAD + 78, y + 22);
  ctx.fillStyle = C.muted;
  ctx.font = `600 24px ${SANS}`;
  ctx.textAlign = "right";
  ctx.fillText(`${result.ingredientCount} ingredients checked`, W - PAD, y + 18);
  ctx.textAlign = "left";
  y += 70;
  ctx.strokeStyle = C.line;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(PAD, y); ctx.lineTo(W - PAD, y); ctx.stroke();
  y += 60;

  // product name (left) + thumbnail floated right, so the photo never stacks over the verdict tick
  const name = product || "This product";
  if (img && img.naturalWidth > 0) {
    const TH = 150;
    const tx = W - PAD - TH;
    ctx.save();
    roundRect(ctx, tx, y, TH, TH, 18);
    ctx.strokeStyle = C.line; ctx.lineWidth = 2; ctx.stroke();
    ctx.clip();
    ctx.fillStyle = "#ffffff"; ctx.fillRect(tx, y, TH, TH);
    const s = Math.max(TH / img.naturalWidth, TH / img.naturalHeight); // cover-fit
    const dw = img.naturalWidth * s, dh = img.naturalHeight * s;
    ctx.drawImage(img, tx + (TH - dw) / 2, y + (TH - dh) / 2, dw, dh);
    ctx.restore();
    ctx.fillStyle = C.ink; ctx.font = `600 40px ${SANS}`;
    const nameBottom = wrap(ctx, name, PAD, y + 40, W - PAD * 2 - TH - 32, 50, 3);
    y = Math.max(y + TH, nameBottom) + 44;
  } else {
    ctx.fillStyle = C.ink;
    ctx.font = `600 40px ${SANS}`;
    y = wrap(ctx, name, PAD, y, W - PAD * 2, 50, 2) + 44;
  }

  // verdict badge + hero
  const bx = PAD + 70, by = y + 10;
  ctx.fillStyle = v.fg;
  ctx.beginPath(); ctx.arc(bx, by, 70, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 10; ctx.lineCap = "round"; ctx.lineJoin = "round";
  ctx.beginPath();
  if (result.verdict === "yes") { ctx.moveTo(bx - 28, by + 2); ctx.lineTo(bx - 8, by + 24); ctx.lineTo(bx + 32, by - 22); }
  else { ctx.moveTo(bx, by - 34); ctx.lineTo(bx + 32, by + 26); ctx.lineTo(bx - 32, by + 26); ctx.closePath(); ctx.moveTo(bx, by - 6); ctx.lineTo(bx, by + 6); }
  ctx.stroke();
  if (result.verdict !== "yes") { ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(bx, by + 16, 5, 0, Math.PI * 2); ctx.fill(); }

  const hx = PAD + 170;
  ctx.fillStyle = v.fg;
  ctx.font = `700 56px ${SERIF}`;
  ctx.fillText(truncate(ctx, v.word, W - hx - PAD), hx, by - 14);
  ctx.fillStyle = C.muted;
  ctx.font = `400 28px ${SANS}`;
  wrap(ctx, v.sub, hx, by + 28, W - hx - PAD, 34, 2);
  ctx.fillStyle = C.brand;
  ctx.font = `700 24px ${SANS}`;
  ctx.fillText(`${result.confidence}% clinical agreement`, hx, by + 74);
  y = by + 130;

  // count chips
  let cx = PAD;
  cx = chip(ctx, cx, y, `${result.counts.A} contraindicated`, C.danger, C.dangerBg);
  cx = chip(ctx, cx, y, `${result.counts.B} monitor dose`, C.warn, C.warnBg);
  chip(ctx, cx, y, `${result.counts.C} safe & clean`, C.safe, C.safeBg);
  y += 54 + 48;

  // flagged list or reassurance
  const flagged = [...result.byCat.A, ...result.byCat.B];
  if (flagged.length) {
    ctx.fillStyle = C.brandD;
    ctx.font = `800 30px ${SANS}`;
    ctx.fillText(flagged.length === 1 ? "Keep an eye on" : `${flagged.length} ingredients to watch`, PAD, y);
    y += 44;
    const rows = flagged.slice(0, 6);
    for (const ing of rows) {
      const fg = ing.category === "A" ? C.danger : C.warn;
      const bg = ing.category === "A" ? C.dangerBg : C.warnBg;
      ctx.fillStyle = fg;
      ctx.beginPath(); ctx.arc(PAD + 9, y - 10, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = C.ink;
      ctx.font = `600 30px ${SANS}`;
      const tag = ing.category === "A" ? "A · Avoid" : "B · Monitor";
      ctx.font = `700 22px ${SANS}`;
      const tagW = ctx.measureText(tag).width + 36;
      ctx.font = `600 30px ${SANS}`;
      ctx.fillText(truncate(ctx, ing.name, W - PAD * 2 - tagW - 44), PAD + 34, y);
      // tag at right
      ctx.font = `700 22px ${SANS}`;
      roundRect(ctx, W - PAD - tagW, y - 30, tagW, 40, 10);
      ctx.fillStyle = bg; ctx.fill();
      ctx.fillStyle = fg; ctx.textBaseline = "middle";
      ctx.fillText(tag, W - PAD - tagW + 18, y - 9);
      ctx.textBaseline = "alphabetic";
      y += 54;
    }
    if (flagged.length > rows.length) {
      ctx.fillStyle = C.muted; ctx.font = `600 26px ${SANS}`;
      ctx.fillText(`+ ${flagged.length - rows.length} more in the app`, PAD + 34, y);
      y += 44;
    }
  } else {
    ctx.fillStyle = C.surface;
    roundRect(ctx, PAD, y - 20, W - PAD * 2, 150, 18); ctx.fill();
    ctx.fillStyle = C.ink; ctx.font = `600 30px ${SANS}`;
    wrap(ctx, "No contraindicated ingredients found \u2014 every one cross-checked against our OB-GYN\u2013aligned toxicology index.", PAD + 28, y + 24, W - PAD * 2 - 56, 40, 3);
    y += 150;
  }
  return y;
}

function drawFooter(ctx: CanvasRenderingContext2D, url: string, H: number) {
  const PAD = 72;
  const fy = H - FOOTER_H;
  ctx.fillStyle = C.surface;
  ctx.fillRect(0, fy, W, FOOTER_H);
  // brand line
  shield(ctx, PAD + 20, fy + 52, 26);
  ctx.fillStyle = C.brandD; ctx.font = `800 30px ${SANS}`;
  ctx.fillText("Checked with NurtureSafe", PAD + 62, fy + 46);
  // product URL, wrapped cleanly across up to 2 full-width lines
  let shown = "";
  try { const u = new URL(url); shown = u.hostname.replace(/^www\./, "") + u.pathname; } catch { shown = url; }
  shown = shown.replace(/\/$/, "");
  ctx.fillStyle = C.muted; ctx.font = `400 24px ${SANS}`;
  wrapChars(ctx, shown, W - PAD * 2, 2).forEach((ln, i) => ctx.fillText(ln, PAD, fy + 92 + i * 32));
  // disclaimer on its own line
  ctx.fillStyle = "#a7b3ac"; ctx.font = `400 21px ${SANS}`;
  ctx.fillText("Not medical advice · confirm with your clinician", PAD, fy + FOOTER_H - 24);
}

/** Build the share card. Returns a PNG Blob synchronously (no await) to preserve the user gesture.
 *  `img` is an already-decoded, non-tainting product image (loaded by the content script). */
export function buildShareCard(result: Classification, product: string, url: string, img?: HTMLImageElement | null): Blob {
  const v = VERDICT[result.verdict];
  // Measure pass: draw the body onto a scratch canvas to learn its height, then size for real.
  const scratch = document.createElement("canvas");
  scratch.width = W; scratch.height = 2200;
  const bodyBottom = drawBody(scratch.getContext("2d")!, result, product, img);
  const H = Math.max(MIN_H, Math.round(bodyBottom + 40 + FOOTER_H));

  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = v.bg; ctx.fillRect(0, 0, W, 10);
  drawBody(ctx, result, product, img);
  drawFooter(ctx, url, H);

  // sync dataURL -> Blob (no await, keeps the gesture alive for navigator.share)
  const dataUrl = canvas.toDataURL("image/png");
  const b64 = dataUrl.split(",")[1];
  const bin = atob(b64);
  const u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return new Blob([u8], { type: "image/png" });
}

const slug = (s: string) => (s || "nurturesafe").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "nurturesafe";

/* The extension runs only on desktop Chrome/Edge (no extensions on Chrome for Android/iOS), so
 * sharing targets desktop-reachable channels: copy the image to the clipboard (paste into
 * WhatsApp Web / email), open a web intent, or download. navigator.share is not used - on desktop
 * it only yields the OS sheet (AirDrop/Mail), never WhatsApp/X. */

// Where new people land when they tap the shared link. TODO: replace with the Chrome Web Store
// listing URL once the extension is published.
const EXTENSION_URL = "https://nurturesafe.app";
const VERDICT_EMOJI: Record<Verdict, string> = { no: "\u{1F6AB}", caution: "⚠️", yes: "\u{1F49A}" };

export function captionFor(result: Classification, product: string): string {
  return `${VERDICT_EMOJI[result.verdict]} ${product} — ${VERDICT[result.verdict].word} · Checked with NurtureSafe`;
}

/** Rich WhatsApp message: verdict outcome with emojis, flagged ingredients highlighted, product
 *  URL, and an extension CTA so new readers can come back and check their own products. */
export function whatsappMessage(result: Classification, product: string, url: string): string {
  const { A, B, C } = result.counts;
  const lines = [
    "\u{1F930} *NurtureSafe check*",
    product,
    `${VERDICT_EMOJI[result.verdict]} *${VERDICT[result.verdict].word}* — ${result.confidence}% clinical agreement`,
    `\u{1F534} ${A} avoid · \u{1F7E1} ${B} monitor · \u{1F7E2} ${C} safe`,
  ];
  if (result.byCat.A.length) lines.push(`⚠️ Avoid: ${result.byCat.A.slice(0, 5).map((i) => i.name).join(", ")}`);
  else if (result.byCat.B.length) lines.push(`\u{1F7E1} Keep an eye on: ${result.byCat.B.slice(0, 5).map((i) => i.name).join(", ")}`);
  lines.push(`\u{1F517} Product: ${url}`);
  lines.push(`✅ Check your own products with NurtureSafe: ${EXTENSION_URL}`);
  return lines.join("\n");
}

export function whatsappShareUrl(result: Classification, product: string, url: string): string {
  return "https://wa.me/?text=" + encodeURIComponent(whatsappMessage(result, product, url));
}

export function xShareUrl(result: Classification, product: string, url: string): string {
  const text = `${VERDICT_EMOJI[result.verdict]} ${product} — ${VERDICT[result.verdict].word} · Checked with NurtureSafe. Check yours: ${EXTENSION_URL}`;
  return "https://twitter.com/intent/tweet?text=" + encodeURIComponent(text) + "&url=" + encodeURIComponent(url);
}

/** Copy the verdict card PNG to the clipboard so the user can paste it into a WhatsApp Web chat,
 *  an email, etc. Falls back to download + caption-copy where image-clipboard is unavailable. */
export async function copyCardImage(result: Classification, product: string, url: string, img?: HTMLImageElement | null): Promise<string> {
  const blob = buildShareCard(result, product, url, img);
  const g = globalThis as unknown as { ClipboardItem?: typeof ClipboardItem };
  try {
    if (g.ClipboardItem && navigator.clipboard?.write) {
      await navigator.clipboard.write([new g.ClipboardItem({ [blob.type]: blob })]);
      return "Card copied \u2014 paste it into your chat";
    }
  } catch { /* fall through */ }
  downloadCard(result, product, url, blob);
  try { await navigator.clipboard.writeText(captionFor(result, product) + "\n" + url); } catch { /* ignore */ }
  return "Card saved to downloads";
}

/** Download the verdict card as a PNG. Reuses a prebuilt blob when given one. */
export function downloadCard(result: Classification, product: string, url: string, prebuilt?: Blob, img?: HTMLImageElement | null): string {
  const blob = prebuilt ?? buildShareCard(result, product, url, img);
  const name = `nurturesafe-${slug(product)}.png`;
  const href = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = href; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 4000);
  return name;
}
