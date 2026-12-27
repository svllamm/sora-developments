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
        <rect x="1.5" y="1.5" width="97" height="97" stroke="#32212F" strokeWidth="1.2" fill="#F5EBE1" />
        {rooms.map((room, idx) => (
          <g key={`${unitCode}-${room.label}-${idx}`}>
            <rect
              x={room.x}
              y={room.y}
              width={room.w}
              height={room.h}
              stroke="#32212F"
              strokeWidth="0.7"
              fill={room.label.includes("TERRACE") || room.label === "LOGGIA" ? "#EBDDD0" : "#F5EBE1"}
            />
            <text
              x={room.x + room.w / 2}
              y={room.y + room.h / 2}
              textAnchor="middle"
              dominantBaseline="central"
              fill="#32212F"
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
