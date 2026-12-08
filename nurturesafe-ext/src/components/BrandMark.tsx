/** NurtureSafe emblem: clinical green shield cradling a sprout (maternal embrace). */
export function BrandMark({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" class="ns-brandmark">
      {/* shield */}
      <path d="M12 2.2 20 5.2V11c0 4.8-3.4 8.6-8 10.6C7.4 19.6 4 15.8 4 11V5.2z" fill="#3e6b56" />
      <path d="M12 2.2 20 5.2V11c0 4.8-3.4 8.6-8 10.6C7.4 19.6 4 15.8 4 11V5.2z" stroke="#2e5242" stroke-width="0.6" />
      {/* maternal embrace arc */}
      <path d="M8.1 15.2a4 4 0 0 0 7.8 0" stroke="#a7d8bf" stroke-width="1.1" stroke-linecap="round" fill="none" />
      {/* stem */}
      <path d="M12 16.4V9.6" stroke="#4ade80" stroke-width="1.5" stroke-linecap="round" />
      {/* leaves */}
      <path d="M12 10.4C10.7 8.9 8.8 8.6 7.2 9c-.2 1.7.5 3.4 2 4.2 1.4.6 2.6-.1 2.8-1.6z" fill="#4ade80" />
      <path d="M12 10.4c1.3-1.5 3.2-1.8 4.8-1.4.2 1.7-.5 3.4-2 4.2-1.4.6-2.6-.1-2.8-1.6z" fill="#a3e635" />
      {/* bud */}
      <circle cx="12" cy="9.3" r="1.05" fill="#f5fbf2" />
    </svg>
  );
}
