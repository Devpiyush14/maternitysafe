import { BrandMark } from "./BrandMark";

export function ScanPill() {
  return (
    <div class="ns-pill" role="status">
      <span class="ns-ring" />
      <BrandMark size={18} />
      <span class="ns-pill-text">Checking ingredients…</span>
    </div>
  );
}
