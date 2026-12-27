export type UnitStatus = "Available" | "Reserved" | "Sold";

export type BuildingArchetype = "tower" | "cantilever" | "courtyard";

export interface LightingMood {
  /** Pure monochrome scene background hex */
  background: string;
  /** Subtle fog hex matching horizon */
  fog: string;
  fogNear: number;
  fogFar: number;
  keyIntensity: number;
  keyPosition: [number, number, number];
  fillIntensity: number;
  fillPosition: [number, number, number];
  ambientIntensity: number;
  /** Base monochrome albedo values */
  plinthColor: string;
  massColor: string;
  coreColor: string;
  edgeColor: string;
}

export interface UnitPlanBox {
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
}

export interface Unit {
  id: string;
  code: string;
  type: string;
  areaSqm: number;
  bedrooms: number;
  bathrooms: number;
  exposure: "North" | "South" | "East" | "West" | "Corner" | "Panoramic";
  priceEgp: number;
  status: UnitStatus;
  /** Normalized 0..1 footprint slot inside the floor plate for 3D highlight */
  slot: {
    x: number;
    z: number;
    w: number;
    d: number;
  };
  /** Simple architectural room layout rects for the SVG mini-floorplan */
  planRooms: UnitPlanBox[];
}

export interface FloorMassing {
  /** Width along X in world units */
  width: number;
  /** Depth along Z in world units */
  depth: number;
  /** Floor slab + volume height in world units */
  height: number;
  /** Optional offset for setbacks / cantilevers */
  offsetX?: number;
  offsetZ?: number;
  isPodium?: boolean;
  isCrown?: boolean;
}

export interface Floor {
  index: number;
  levelLabel: string;
  name: string;
  massing: FloorMassing;
  units: Unit[];
}

export interface ContextMass {
  position: [number, number, number];
  size: [number, number, number];
}

export interface Project {
  slug: string;
  code: string;
  name: string;
  location: string;
  year: string;
  status: string;
  archetype: BuildingArchetype;
  tagline: string;
  summary: string;
  totalAreaSqm: string;
  heightMeters: number;
  lighting: LightingMood;
  floors: Floor[];
  contextMasses: ContextMass[];
}
