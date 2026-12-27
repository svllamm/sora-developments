import type { UnitPlanBox } from "@/data/types";

interface UnitPlanSvgProps {
  rooms: UnitPlanBox[];
  unitCode: string;
}

/**
 * Simple architectural monochrome SVG mini-floorplan per unit.
 */
export function UnitPlanSvg({ rooms, unitCode }: UnitPlanSvgProps) {
  return (
    <div className="border border-hairline-strong bg-paper p-2">
      <svg
        viewBox="0 0 100 100"
        className="h-auto w-full"
        role="img"
        aria-label={`Floorplan diagram for unit ${unitCode}`}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Outer apartment boundary */}
        <rect x="1.5" y="1.5" width="97" height="97" stroke="#0A0A0A" strokeWidth="1.2" fill="#FFFFFF" />
        {rooms.map((room, idx) => (
          <g key={`${unitCode}-${room.label}-${idx}`}>
            <rect
              x={room.x}
              y={room.y}
              width={room.w}
              height={room.h}
              stroke="#0A0A0A"
              strokeWidth="0.7"
              fill={room.label.includes("TERRACE") || room.label === "LOGGIA" ? "#F4F4F2" : "#FFFFFF"}
            />
            <text
              x={room.x + room.w / 2}
              y={room.y + room.h / 2}
              textAnchor="middle"
              dominantBaseline="central"
              fill="#0A0A0A"
              fontSize={room.w < 28 ? "4.6" : "5.4"}
              fontWeight="600"
              fontFamily="var(--font-instrument-sans), Arial, sans-serif"
            >
              {room.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}
