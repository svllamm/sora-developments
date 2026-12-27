"use client";

/**
 * Pure monochrome architectural fallback poster.
 * Shown ONLY when WebGL is unavailable, context is lost, or device tier is genuinely "low".
 */
export function StaticFallback({ reason }: { reason: string }) {
  return (
    <div
      className="fixed inset-0 z-0 flex items-center justify-center bg-paper p-8"
      role="img"
      aria-label={`Architectural monochrome elevation fallback for Sora One (${reason})`}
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
          stroke="#0A0A0A"
          strokeOpacity="0.08"
        />
        <path
          d="M120 60V420M220 60V420M320 60V420M420 60V420M520 60V420"
          stroke="#0A0A0A"
          strokeOpacity="0.08"
        />
        {/* Plinth base */}
        <rect x="110" y="392" width="420" height="16" fill="#EAEAE6" stroke="#0A0A0A" />
        {/* Podium */}
        <rect x="190" y="360" width="260" height="32" fill="#DADAD4" stroke="#0A0A0A" />
        {/* Lower shaft */}
        <rect x="230" y="255" width="180" height="105" fill="#E2E2DE" stroke="#0A0A0A" />
        <path d="M230 276H410M230 297H410M230 318H410M230 339H410" stroke="#0A0A0A" strokeOpacity="0.45" />
        {/* Mid setback */}
        <rect x="246" y="170" width="160" height="85" fill="#E2E2DE" stroke="#0A0A0A" />
        <path d="M246 191H406M246 212H406M246 233H406" stroke="#0A0A0A" strokeOpacity="0.45" />
        {/* Upper setback */}
        <rect x="262" y="108" width="136" height="62" fill="#E2E2DE" stroke="#0A0A0A" />
        <path d="M262 128H398M262 148H398" stroke="#0A0A0A" strokeOpacity="0.45" />
        {/* Penthouse crown */}
        <rect x="278" y="76" width="104" height="32" fill="#F1F1EE" stroke="#0A0A0A" />
        {/* Structural core silhouette */}
        <line x1="320" y1="62" x2="320" y2="418" stroke="#0A0A0A" strokeDasharray="4 4" strokeOpacity="0.35" />
      </svg>
    </div>
  );
}
