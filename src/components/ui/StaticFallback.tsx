"use client";

/**
 * Architectural elevation fallback poster in the brand Plum / Cream / Apricot palette.
 * Shown ONLY when WebGL is unavailable, context is lost, or device tier is genuinely "low".
 */
export function StaticFallback({ reason }: { reason: string }) {
  return (
    <div
      className="fixed inset-0 z-0 flex items-center justify-center bg-paper p-8"
      role="img"
      aria-label={`Architectural elevation fallback for Sora One (${reason})`}
    >
      <svg
        viewBox="0 0 640 480"
        className="h-auto w-full max-w-2xl"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Drafting grid */}
        <path
          d="M40 420H600M40 360H600M40 300H600M40 240H600M40 180H600M40 120H600"
          stroke="#32212F"
          strokeOpacity="0.1"
        />
        <path
          d="M120 60V420M220 60V420M320 60V420M420 60V420M520 60V420"
          stroke="#32212F"
          strokeOpacity="0.1"
        />
        {/* Warm horizon wash */}
        <rect x="40" y="280" width="560" height="128" fill="#F0A875" fillOpacity="0.16" />
        {/* Plinth base */}
        <rect x="110" y="392" width="420" height="16" fill="#C7B09E" stroke="#32212F" />
        {/* Podium */}
        <rect x="190" y="360" width="260" height="32" fill="#E3D2C3" stroke="#32212F" />
        {/* Lower shaft */}
        <rect x="230" y="255" width="180" height="105" fill="#F3E9DE" stroke="#32212F" />
        <path d="M230 276H410M230 297H410M230 318H410M230 339H410" stroke="#32212F" strokeOpacity="0.4" />
        {/* Mid setback */}
        <rect x="246" y="170" width="160" height="85" fill="#F3E9DE" stroke="#32212F" />
        <path d="M246 191H406M246 212H406M246 233H406" stroke="#32212F" strokeOpacity="0.4" />
        {/* Upper setback */}
        <rect x="262" y="108" width="136" height="62" fill="#F3E9DE" stroke="#32212F" />
        <path d="M262 128H398M262 148H398" stroke="#32212F" strokeOpacity="0.4" />
        {/* Penthouse crown */}
        <rect x="278" y="76" width="104" height="32" fill="#F5EBE1" stroke="#32212F" />
        {/* Structural core silhouette */}
        <line x1="320" y1="62" x2="320" y2="418" stroke="#32212F" strokeDasharray="4 4" strokeOpacity="0.35" />
      </svg>
    </div>
  );
}
