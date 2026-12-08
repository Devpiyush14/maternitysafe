/** Inline SVG icon set (replaces lucide-react — zero runtime dependency). 1.75px strokes. */
import type { JSX } from "preact";

type P = JSX.SVGAttributes<SVGSVGElement> & { size?: number };
const base = (size: number): P => ({
  width: size, height: size, viewBox: "0 0 24 24", fill: "none",
  stroke: "currentColor", "stroke-width": 1.75, "stroke-linecap": "round", "stroke-linejoin": "round",
});

export const CheckCircle = ({ size = 22, ...r }: P) => (
  <svg {...base(size)} {...r}><path d="M22 11.1V12a10 10 0 1 1-5.9-9.1" /><path d="m9 11 3 3L22 4" /></svg>
);
export const ShieldAlert = ({ size = 22, ...r }: P) => (
  <svg {...base(size)} {...r}><path d="M20 13c0 5-3.5 7.4-7.7 8.9a1 1 0 0 1-.6 0C7.5 20.4 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.2-2.7a1 1 0 0 1 1.3 0C14.5 3.8 17 5 19 5a1 1 0 0 1 1 1z" /><path d="M12 8v4" /><path d="M12 16h.01" /></svg>
);
export const AlertTriangle = ({ size = 22, ...r }: P) => (
  <svg {...base(size)} {...r}><path d="m21.7 18-8-14a2 2 0 0 0-3.4 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.7-3Z" /><path d="M12 9v4" /><path d="M12 17h.01" /></svg>
);
export const ExternalLink = ({ size = 13, ...r }: P) => (
  <svg {...base(size)} {...r}><path d="M15 3h6v6" /><path d="M10 14 21 3" /><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" /></svg>
);
export const Sparkles = ({ size = 14, ...r }: P) => (
  <svg {...base(size)} {...r}><path d="M12 3l1.9 4.6L18.5 9.5 13.9 11.4 12 16l-1.9-4.6L5.5 9.5l4.6-1.9z" /><path d="M19 15l.8 2 .8-2 2-.8-2-.8z" /></svg>
);
export const Leaf = ({ size = 14, ...r }: P) => (
  <svg {...base(size)} {...r}><path d="M11 20A7 7 0 0 1 4 13c0-5 4-9 9-11 1 5-1 9-4 11" /><path d="M4 21c2-3 5-5 9-6" /></svg>
);
export const Search = ({ size = 13, ...r }: P) => (
  <svg {...base(size)} {...r}><circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" /></svg>
);
export const Heart = ({ size = 13, ...r }: P) => (
  <svg {...base(size)} {...r}><path d="M19 14c1.5-1.5 3-3.3 3-5.5A3.5 3.5 0 0 0 12 6 3.5 3.5 0 0 0 2 8.5c0 2.2 1.5 4 3 5.5l7 7z" /></svg>
);
export const FileDown = ({ size = 13, ...r }: P) => (
  <svg {...base(size)} {...r}><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7z" /><path d="M14 2v5h5" /><path d="M12 11v6" /><path d="m9 15 3 3 3-3" /></svg>
);
export const X = ({ size = 13, ...r }: P) => (
  <svg {...base(size)} {...r}><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg>
);
export const Minus = ({ size = 13, ...r }: P) => (
  <svg {...base(size)} {...r}><path d="M5 12h14" /></svg>
);
