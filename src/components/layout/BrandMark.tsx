import { useId } from 'react';

export function BrandMark({ size = 38 }: { size?: number }) {
  const gradientId = useId();
  const glowId = useId();
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="brand-mark"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradientId} x1="4" y1="4" x2="44" y2="44" gradientUnits="userSpaceOnUse">
          <stop stopColor="#22d3ee" />
          <stop offset="0.55" stopColor="#818cf8" />
          <stop offset="1" stopColor="#c084fc" />
        </linearGradient>
        <radialGradient id={glowId} cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(24 24) rotate(90) scale(24)">
          <stop stopColor="#22d3ee" stopOpacity="0.35" />
          <stop offset="1" stopColor="#22d3ee" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect x="2" y="2" width="44" height="44" rx="14" fill={`url(#${glowId})`} />
      <rect x="3" y="3" width="42" height="42" rx="13" fill="#0b1324" fillOpacity="0.92" stroke={`url(#${gradientId})`} strokeWidth="1.6" />
      <path d="M15 33V15l18 18V15" stroke={`url(#${gradientId})`} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="15" cy="15" r="3.2" fill="#22d3ee" />
      <circle cx="33" cy="33" r="3.2" fill="#c084fc" />
      <circle cx="33" cy="15" r="2.4" fill="#e0f2fe" />
      <circle cx="15" cy="33" r="2.4" fill="#e0f2fe" />
    </svg>
  );
}
