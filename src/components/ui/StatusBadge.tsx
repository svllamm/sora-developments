import type { UnitStatus } from "@/data/types";

interface StatusBadgeProps {
  status: UnitStatus;
  compact?: boolean;
}

/**
 * Pure monochrome unit status indicator differentiated WITHOUT color.
 * Matches the 3D unit materials one-to-one:
 * - Available: solid crisp white fill + strong black border
 * - Reserved: bold diagonal hatching + black border
 * - Sold: translucent / hollow faint outline + thin diagonal mark
 */
export function StatusSwatch({ status }: { status: UnitStatus }) {
  if (status === "Available") {
    return (
      <span
        aria-hidden="true"
        className="inline-block h-3.5 w-3.5 shrink-0 border-2 border-ink bg-white"
      />
    );
  }

  if (status === "Reserved") {
    return (
      <span
        aria-hidden="true"
        className="status-hatch inline-block h-3.5 w-3.5 shrink-0 border-2 border-ink"
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className="inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center border border-[#32212F]/45 bg-[#EBDDD0]/60"
    >
      <svg viewBox="0 0 10 10" className="h-full w-full" fill="none">
        <line x1="0" y1="10" x2="10" y2="0" stroke="#32212F" strokeOpacity="0.55" />
      </svg>
    </span>
  );
}

export function StatusBadge({ status, compact = false }: StatusBadgeProps) {
  const pad = compact ? "px-2 py-0.5" : "px-2.5 py-1";

  if (status === "Available") {
    return (
      <span
        className={`inline-flex items-center gap-1.5 border-2 border-ink bg-white ${pad} text-[14px] font-semibold leading-none text-ink`}
      >
        <StatusSwatch status="Available" />
        <span>Available</span>
      </span>
    );
  }

  if (status === "Reserved") {
    return (
      <span
        className={`inline-flex items-center gap-1.5 border-2 border-ink bg-white ${pad} text-[14px] font-semibold leading-none text-ink`}
      >
        <StatusSwatch status="Reserved" />
        <span>Reserved</span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 border border-ink/55 bg-paper/70 ${pad} text-[14px] font-medium leading-none text-ink`}
    >
      <StatusSwatch status="Sold" />
      <span>Sold</span>
    </span>
  );
}
