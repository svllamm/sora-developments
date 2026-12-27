import type { UnitStatus } from "@/data/types";

interface StatusBadgeProps {
  status: UnitStatus;
}

/**
 * Pure monochrome unit status indicator differentiated WITHOUT color:
 * - Available: solid black fill + white text + filled square
 * - Reserved: diagonal hatching + black border + black text + half-filled square
 * - Sold: hollow crisp outline + black text + crossed hollow square
 */
export function StatusBadge({ status }: StatusBadgeProps) {
  if (status === "Available") {
    return (
      <span className="inline-flex items-center gap-1.5 border border-ink bg-ink px-2.5 py-1 text-[14px] font-medium leading-none text-white">
        <span aria-hidden="true" className="h-2.5 w-2.5 bg-white" />
        <span>Available</span>
      </span>
    );
  }

  if (status === "Reserved") {
    return (
      <span className="status-hatch inline-flex items-center gap-1.5 border border-ink bg-white px-2.5 py-1 text-[14px] font-medium leading-none text-ink">
        <span aria-hidden="true" className="h-2.5 w-2.5 border border-ink bg-white" />
        <span>Reserved</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 border border-ink bg-white px-2.5 py-1 text-[14px] font-medium leading-none text-ink">
      <svg
        aria-hidden="true"
        viewBox="0 0 10 10"
        className="h-2.5 w-2.5 shrink-0"
        fill="none"
      >
        <rect x="0.5" y="0.5" width="9" height="9" stroke="#0A0A0A" />
        <line x1="1" y1="1" x2="9" y2="9" stroke="#0A0A0A" />
      </svg>
      <span>Sold</span>
    </span>
  );
}
