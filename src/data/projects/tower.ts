import type { Floor, Project, Unit, UnitPlanBox, UnitStatus } from "../types";

const STANDARD_PLAN_1BR: UnitPlanBox[] = [
  { x: 4, y: 4, w: 54, h: 42, label: "LIVING" },
  { x: 60, y: 4, w: 36, h: 42, label: "BED" },
  { x: 4, y: 48, w: 36, h: 24, label: "KITCHEN" },
  { x: 42, y: 48, w: 24, h: 24, label: "BATH" },
  { x: 68, y: 48, w: 28, h: 24, label: "DRESS" },
  { x: 4, y: 74, w: 92, h: 22, label: "LOGGIA" },
];

const STANDARD_PLAN_2BR: UnitPlanBox[] = [
  { x: 4, y: 4, w: 56, h: 40, label: "LIVING" },
  { x: 62, y: 4, w: 34, h: 28, label: "MASTER" },
  { x: 62, y: 34, w: 34, h: 26, label: "BED 02" },
  { x: 4, y: 46, w: 32, h: 28, label: "DINING" },
  { x: 38, y: 46, w: 22, h: 28, label: "BATH" },
  { x: 62, y: 62, w: 34, h: 12, label: "ENSUITE" },
  { x: 4, y: 76, w: 92, h: 20, label: "TERRACE" },
];

const STANDARD_PLAN_PENTHOUSE: UnitPlanBox[] = [
  { x: 4, y: 4, w: 62, h: 38, label: "SALON" },
  { x: 68, y: 4, w: 28, h: 38, label: "STUDY" },
  { x: 4, y: 44, w: 30, h: 30, label: "MASTER" },
  { x: 36, y: 44, w: 28, h: 30, label: "SUITE 02" },
  { x: 66, y: 44, w: 30, h: 30, label: "SUITE 03" },
  { x: 4, y: 76, w: 92, h: 20, label: "SKY TERRACE" },
];

const STATUS_CYCLE: UnitStatus[] = ["Available", "Reserved", "Sold", "Available"];

function makeResidentialUnits(floorNumber: number, width: number, depth: number): Unit[] {
  const halfW = width / 2;
  const halfD = depth / 2;
  const gap = 0.08;
  // Realistic New Cairo luxury residence pricing in EGP
  const basePrice = 16_500_000 + floorNumber * 1_150_000;

  const configs: Array<{
    suffix: string;
    type: string;
    area: number;
    beds: number;
    baths: number;
    exposure: Unit["exposure"];
    mult: number;
    slot: Unit["slot"];
    plan: UnitPlanBox[];
    statusOffset: number;
  }> = [
    {
      suffix: "A",
      type: "2BR Corner Residence",
      area: 138,
      beds: 2,
      baths: 2,
      exposure: "Corner",
      mult: 1.24,
      slot: { x: -halfW / 2 - gap / 2, z: -halfD / 2 - gap / 2, w: halfW - gap, d: halfD - gap },
      plan: STANDARD_PLAN_2BR,
      statusOffset: 0,
    },
    {
      suffix: "B",
      type: "1BR Gallery Suite",
      area: 86,
      beds: 1,
      baths: 1,
      exposure: "North",
      mult: 0.92,
      slot: { x: halfW / 2 + gap / 2, z: -halfD / 2 - gap / 2, w: halfW - gap, d: halfD - gap },
      plan: STANDARD_PLAN_1BR,
      statusOffset: 1,
    },
    {
      suffix: "C",
      type: "1BR Courtyard Suite",
      area: 92,
      beds: 1,
      baths: 1,
      exposure: "East",
      mult: 0.96,
      slot: { x: -halfW / 2 - gap / 2, z: halfD / 2 + gap / 2, w: halfW - gap, d: halfD - gap },
      plan: STANDARD_PLAN_1BR,
      statusOffset: 2,
    },
    {
      suffix: "D",
      type: "2BR Horizon Residence",
      area: 146,
      beds: 2,
      baths: 2,
      exposure: "South",
      mult: 1.32,
      slot: { x: halfW / 2 + gap / 2, z: halfD / 2 + gap / 2, w: halfW - gap, d: halfD - gap },
      plan: STANDARD_PLAN_2BR,
      statusOffset: 3,
    },
  ];

  return configs.map((cfg) => ({
    id: `sora-one-l${floorNumber}-${cfg.suffix.toLowerCase()}`,
    code: `${floorNumber}${cfg.suffix}`,
    type: cfg.type,
    areaSqm: cfg.area,
    bedrooms: cfg.beds,
    bathrooms: cfg.baths,
    exposure: cfg.exposure,
    priceEgp: Math.round((basePrice * cfg.mult) / 250_000) * 250_000,
    status: STATUS_CYCLE[(floorNumber + cfg.statusOffset) % STATUS_CYCLE.length],
    slot: cfg.slot,
    planRooms: cfg.plan,
  }));
}

function buildTowerFloors(): Floor[] {
  const floors: Floor[] = [
    {
      index: 0,
      levelLabel: "L1",
      name: "Ground Podium & Lobby",
      massing: { width: 4.4, depth: 3.6, height: 0.52, isPodium: true },
      units: [
        {
          id: "sora-one-l1-a",
          code: "G1",
          type: "Gallery Retail Pavilion",
          areaSqm: 260,
          bedrooms: 0,
          bathrooms: 2,
          exposure: "West",
          priceEgp: 48_000_000,
          status: "Reserved",
          slot: { x: -1.1, z: 0, w: 2.0, d: 3.2 },
          planRooms: [
            { x: 4, y: 4, w: 92, h: 56, label: "GALLERY" },
            { x: 4, y: 62, w: 44, h: 34, label: "ATRIUM" },
            { x: 50, y: 62, w: 46, h: 34, label: "BACK OF HOUSE" },
          ],
        },
        {
          id: "sora-one-l1-b",
          code: "G2",
          type: "Residents Lobby & Concierge",
          areaSqm: 210,
          bedrooms: 0,
          bathrooms: 2,
          exposure: "East",
          priceEgp: 0,
          status: "Sold",
          slot: { x: 1.1, z: 0, w: 2.0, d: 3.2 },
          planRooms: [
            { x: 4, y: 4, w: 92, h: 48, label: "RECEPTION" },
            { x: 4, y: 54, w: 92, h: 42, label: "LOUNGE" },
          ],
        },
      ],
    },
  ];

  // Lower residential shaft (L2–L6)
  for (let i = 1; i <= 5; i++) {
    const level = i + 1;
    floors.push({
      index: i,
      levelLabel: `L${level}`,
      name: `Podium Residences ${level}`,
      massing: { width: 3.1, depth: 2.6, height: 0.42 },
      units: makeResidentialUnits(level, 3.1, 2.6),
    });
  }

  // Mid tower setback (L7–L10)
  for (let i = 6; i <= 9; i++) {
    const level = i + 1;
    floors.push({
      index: i,
      levelLabel: `L${level}`,
      name: `Mid-Rise Residences ${level}`,
      massing: { width: 2.8, depth: 2.35, height: 0.42, offsetX: 0.1 },
      units: makeResidentialUnits(level, 2.8, 2.35),
    });
  }

  // Upper tower setback (L11–L13)
  for (let i = 10; i <= 12; i++) {
    const level = i + 1;
    floors.push({
      index: i,
      levelLabel: `L${level}`,
      name: `Upper Sky Residences ${level}`,
      massing: { width: 2.45, depth: 2.1, height: 0.44, offsetX: 0.15, offsetZ: -0.05 },
      units: makeResidentialUnits(level, 2.45, 2.1),
    });
  }

  // Crown penthouse (L14)
  floors.push({
    index: 13,
    levelLabel: "L14",
    name: "Penthouse Crown",
    massing: { width: 2.05, depth: 1.75, height: 0.54, offsetX: 0.15, offsetZ: -0.05, isCrown: true },
    units: [
      {
        id: "sora-one-l14-ph",
        code: "PH1",
        type: "Full-Floor Penthouse",
        areaSqm: 342,
        bedrooms: 3,
        bathrooms: 4,
        exposure: "Panoramic",
        priceEgp: 112_000_000,
        status: "Available",
        slot: { x: 0, z: 0, w: 1.9, d: 1.6 },
        planRooms: STANDARD_PLAN_PENTHOUSE,
      },
    ],
  });

  return floors;
}

export const towerProject: Project = {
  slug: "sora-one",
  code: "01",
  name: "Sora One",
  location: "New Cairo, East Axis",
  year: "2027",
  status: "Pre-Launch",
  archetype: "tower",
  tagline: "Precision stacked living distilled to plane, shadow, and proportion.",
  summary:
    "Fourteen residential levels rise from a grounded limestone podium with calibrated setbacks that frame daylight and cross-breeze across every floor plate.",
  totalAreaSqm: "14,800 m²",
  heightMeters: 54,
  lighting: {
    // Sky sits slightly darker than the bright limestone tower so white slabs pop cleanly
    background: "#E2E2DD",
    fog: "#E2E2DD",
    fogNear: 17,
    fogFar: 42,
    keyIntensity: 2.95,
    keyPosition: [10, 14, 7.5],
    fillIntensity: 0.52,
    fillPosition: [-9, 7, -6],
    ambientIntensity: 0.22,
    plinthColor: "#D8D8D2",
    massColor: "#F2F2EE",
    coreColor: "#4E4E4A",
    edgeColor: "#141414",
  },
  floors: buildTowerFloors(),
  contextMasses: [
    { position: [-9.2, 0.72, -5.6], size: [3.2, 1.44, 2.4] },
    { position: [-9.6, 1.05, -1.6], size: [2.4, 2.1, 2.2] },
    { position: [8.8, 0.85, -5.8], size: [2.8, 1.7, 2.6] },
    { position: [9.4, 0.55, -1.4], size: [3.0, 1.1, 2.0] },
    { position: [0.2, 0.58, -9.2], size: [5.4, 1.16, 2.0] },
    { position: [-4.4, 0.42, 11.4], size: [3.6, 0.84, 1.9] },
  ],
};
