import type { Floor, Project, Unit, UnitPlanBox, UnitStatus } from "../types";

const BAR_PLAN_WEST: UnitPlanBox[] = [
  { x: 4, y: 4, w: 46, h: 52, label: "LIVING" },
  { x: 52, y: 4, w: 44, h: 30, label: "MASTER" },
  { x: 52, y: 36, w: 44, h: 20, label: "BED 02" },
  { x: 4, y: 58, w: 32, h: 18, label: "KITCHEN" },
  { x: 38, y: 58, w: 28, h: 18, label: "BATH" },
  { x: 68, y: 58, w: 28, h: 18, label: "DRESS" },
  { x: 4, y: 78, w: 92, h: 18, label: "CANTILEVER DECK" },
];

const BAR_PLAN_EAST: UnitPlanBox[] = [
  { x: 4, y: 4, w: 58, h: 42, label: "SALON" },
  { x: 64, y: 4, w: 32, h: 42, label: "STUDY" },
  { x: 4, y: 48, w: 32, h: 28, label: "MASTER" },
  { x: 38, y: 48, w: 28, h: 28, label: "BED 02" },
  { x: 68, y: 48, w: 28, h: 28, label: "BATH" },
  { x: 4, y: 78, w: 92, h: 18, label: "OVERHANG LOGGIA" },
];

const CROWN_PLAN: UnitPlanBox[] = [
  { x: 4, y: 4, w: 60, h: 44, label: "SKY SALON" },
  { x: 66, y: 4, w: 30, h: 44, label: "LIBRARY" },
  { x: 4, y: 50, w: 28, h: 26, label: "MASTER" },
  { x: 34, y: 50, w: 28, h: 26, label: "SUITE 02" },
  { x: 64, y: 50, w: 32, h: 26, label: "SUITE 03" },
  { x: 4, y: 78, w: 92, h: 18, label: "BRIDGE TERRACE" },
];

const STATUS_CYCLE: UnitStatus[] = ["Available", "Reserved", "Sold"];

function makeBarUnits(
  floorNumber: number,
  width: number,
  depth: number,
  count: 2 | 3,
  longAxis: "x" | "z" = "x"
): Unit[] {
  const basePrice = 22_500_000 + floorNumber * 2_400_000;
  const gap = 0.08;
  const units: Unit[] = [];

  for (let i = 0; i < count; i++) {
    const suffix = ["A", "B", "C"][i];
    const ratioStart = -0.5 + i / count;
    const ratioCenter = ratioStart + 1 / (count * 2);
    const spanW = longAxis === "x" ? width / count - gap : width - gap;
    const spanD = longAxis === "z" ? depth / count - gap : depth - gap;
    const slotX = longAxis === "x" ? ratioCenter * width : 0;
    const slotZ = longAxis === "z" ? ratioCenter * depth : 0;

    units.push({
      id: `sora-two-l${floorNumber}-${suffix.toLowerCase()}`,
      code: `${floorNumber}${suffix}`,
      type:
        i === 0
          ? "Cantilever Corner Loft"
          : count === 3 && i === 1
          ? "Gallery Residence"
          : "Sky Deck Residence",
      areaSqm: count === 2 ? 196 : i === 1 ? 128 : 164,
      bedrooms: count === 2 ? 3 : i === 1 ? 2 : 3,
      bathrooms: count === 2 ? 3 : 2,
      exposure: i === 0 ? "West" : i === count - 1 ? "East" : "Corner",
      priceEgp:
        Math.round((basePrice * (i === 0 ? 1.18 : i === 1 ? 0.94 : 1.1)) / 250_000) *
        250_000,
      status: STATUS_CYCLE[(floorNumber + i) % STATUS_CYCLE.length],
      slot: { x: slotX, z: slotZ, w: spanW, d: spanD },
      planRooms: i % 2 === 0 ? BAR_PLAN_WEST : BAR_PLAN_EAST,
    });
  }

  return units;
}

function buildCantileverFloors(): Floor[] {
  return [
    {
      index: 0,
      levelLabel: "L1",
      name: "Anchor Plinth & Lobby",
      massing: { width: 3.4, depth: 3.0, height: 0.62, offsetX: 0, offsetZ: 0, isPodium: true },
      units: [
        {
          id: "sora-two-l1-a",
          code: "G1",
          type: "Sculptural Entry Gallery",
          areaSqm: 240,
          bedrooms: 0,
          bathrooms: 2,
          exposure: "Panoramic",
          priceEgp: 0,
          status: "Sold",
          slot: { x: 0, z: 0, w: 3.1, d: 2.7 },
          planRooms: [
            { x: 4, y: 4, w: 58, h: 92, label: "GALLERY LOBBY" },
            { x: 64, y: 4, w: 32, h: 46, label: "CONCIERGE" },
            { x: 64, y: 52, w: 32, h: 44, label: "LOUNGE" },
          ],
        },
      ],
    },
    // West cantilevered bar (L2–L3)
    {
      index: 1,
      levelLabel: "L2",
      name: "West Cantilever Lower",
      massing: { width: 5.5, depth: 2.45, height: 0.56, offsetX: -1.15, offsetZ: 0.25 },
      units: makeBarUnits(2, 5.5, 2.45, 3, "x"),
    },
    {
      index: 2,
      levelLabel: "L3",
      name: "West Cantilever Upper",
      massing: { width: 5.5, depth: 2.45, height: 0.56, offsetX: -1.15, offsetZ: 0.25 },
      units: makeBarUnits(3, 5.5, 2.45, 3, "x"),
    },
    // East opposing cantilevered bar (L4–L5)
    {
      index: 3,
      levelLabel: "L4",
      name: "East Overhang Lower",
      massing: { width: 5.8, depth: 2.35, height: 0.56, offsetX: 1.25, offsetZ: -0.3 },
      units: makeBarUnits(4, 5.8, 2.35, 3, "x"),
    },
    {
      index: 4,
      levelLabel: "L5",
      name: "East Overhang Upper",
      massing: { width: 5.8, depth: 2.35, height: 0.56, offsetX: 1.25, offsetZ: -0.3 },
      units: makeBarUnits(5, 5.8, 2.35, 3, "x"),
    },
    // Cross-axis cantilevered bar (L6–L7) projecting deeply along +Z
    {
      index: 5,
      levelLabel: "L6",
      name: "North-South Cross Bar I",
      massing: { width: 2.75, depth: 5.2, height: 0.56, offsetX: -0.3, offsetZ: 0.8 },
      units: makeBarUnits(6, 2.75, 5.2, 2, "z"),
    },
    {
      index: 6,
      levelLabel: "L7",
      name: "North-South Cross Bar II",
      massing: { width: 2.75, depth: 5.2, height: 0.56, offsetX: -0.3, offsetZ: 0.8 },
      units: makeBarUnits(7, 2.75, 5.2, 2, "z"),
    },
    // Floating upper ridge bar (L8)
    {
      index: 7,
      levelLabel: "L8",
      name: "Ridge Sky Bar",
      massing: { width: 5.0, depth: 2.2, height: 0.58, offsetX: 0.85, offsetZ: -0.55 },
      units: makeBarUnits(8, 5.0, 2.2, 2, "x"),
    },
    // Penthouse bridge crown (L9)
    {
      index: 8,
      levelLabel: "L9",
      name: "Bridge Penthouse Crown",
      massing: {
        width: 3.6,
        depth: 2.1,
        height: 0.64,
        offsetX: 0.05,
        offsetZ: -0.35,
        isCrown: true,
      },
      units: [
        {
          id: "sora-two-l9-ph",
          code: "PH1",
          type: "Cantilever Bridge Penthouse",
          areaSqm: 386,
          bedrooms: 4,
          bathrooms: 4,
          exposure: "Panoramic",
          priceEgp: 94_000_000,
          status: "Available",
          slot: { x: 0, z: 0, w: 3.3, d: 1.8 },
          planRooms: CROWN_PLAN,
        },
      ],
    },
  ];
}

export const cantileverProject: Project = {
  slug: "sora-two",
  code: "02",
  name: "Cantilever",
  location: "Sheikh Zayed, West Ridge",
  year: "2028",
  status: "Private Preview",
  archetype: "cantilever",
  tagline: "Shifted horizontal bars casting deep ridge shadows in crisp daylight.",
  summary:
    "Four counter-balanced living bars project beyond a slender anchored plinth, creating shaded outdoor rooms and unobstructed cross-views across the West Ridge.",
  totalAreaSqm: "11,200 m²",
  heightMeters: 44,
  lighting: {
    // Low, sharp raking sun casting long, crisp, high-contrast shadows beneath every overhang
    background: "#D8D8D2",
    fog: "#D8D8D2",
    fogNear: 30,
    fogFar: 68,
    keyIntensity: 4.15,
    keyPosition: [16, 5.4, 7.2],
    fillIntensity: 0.24,
    fillPosition: [-11, 5.0, -7],
    ambientIntensity: 0.11,
    plinthColor: "#CFCFC9",
    massColor: "#F5F5F1",
    coreColor: "#3A3A37",
    edgeColor: "#0D0D0C",
  },
  floors: buildCantileverFloors(),
  contextMasses: [
    { position: [-7.2, 0.35, -3.4], size: [2.8, 0.7, 2.2] },
    { position: [7.4, 0.48, -3.8], size: [2.6, 0.96, 2.0] },
    { position: [6.8, 0.28, 3.6], size: [3.2, 0.56, 1.8] },
    { position: [-6.4, 0.3, 4.2], size: [2.6, 0.6, 1.6] },
  ],
};
