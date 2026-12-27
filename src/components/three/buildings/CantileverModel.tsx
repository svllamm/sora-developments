"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { cantileverProject } from "@/data/projects/cantilever";
import {
  createAsphaltPbr,
  createContactShadowTexture,
  createLimestonePbr,
  createPaverPbr,
  createWarmGlowTexture,
} from "@/lib/proceduralTextures";
import { useSceneStore } from "@/store/useSceneStore";
import type { Floor, UnitStatus } from "@/data/types";

function hash01(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function createHatchTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = "#F5EBE1";
  ctx.fillRect(0, 0, 64, 64);

  ctx.strokeStyle = "#32212F";
  ctx.lineWidth = 6;
  for (let i = -64; i <= 128; i += 16) {
    ctx.beginPath();
    ctx.moveTo(i, 64);
    ctx.lineTo(i + 64, 0);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface FloorSpec {
  floor: Floor;
  index: number;
  baseY: number;
  height: number;
  width: number;
  depth: number;
  offsetX: number;
  offsetZ: number;
  isPodium: boolean;
  isCrown: boolean;
}

interface FloorRuntime {
  group: THREE.Group | null;
  meshMat: THREE.MeshStandardMaterial | null;
  edgeMat: THREE.LineBasicMaterial | null;
  lift: number;
  opacity: number;
}

interface InstanceMeta {
  floorIndex: number;
  lx: number;
  ly: number;
  lz: number;
  sx: number;
  sy: number;
  sz: number;
  hideOnSelected: boolean;
}

interface PointerDownMeta {
  x: number;
  y: number;
  t: number;
}

function isTapGesture(down: PointerDownMeta | null, e: ThreeEvent<PointerEvent>): boolean {
  if (!down) return false;
  return (
    Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6 &&
    e.timeStamp - down.t < 300
  );
}

function getUnitColor(status: UnitStatus): string {
  if (status === "Available") return "#F5EBE1";
  if (status === "Reserved") return "#F5EBE1";
  return "#CBB8AC";
}

const _obj = new THREE.Object3D();
const _zero = new THREE.Matrix4().makeScale(0, 0, 0);

const TREES = [
  { x: -5.4, z: 3.1, h: 0.9, r: 0.32, rot: 0.4 },
  { x: -5.2, z: -2.6, h: 0.82, r: 0.29, rot: 1.8 },
  { x: 5.2, z: 3.0, h: 0.86, r: 0.3, rot: 2.5 },
  { x: 5.6, z: -2.8, h: 0.96, r: 0.34, rot: 1.1 },
  { x: -2.2, z: -3.8, h: 0.78, r: 0.27, rot: 0.7 },
];

const PEOPLE = [
  { x: -0.65, z: 2.85, h: 0.2 },
  { x: -0.45, z: 2.95, h: 0.19 },
  { x: 0.72, z: 2.78, h: 0.21 },
  { x: 1.85, z: 3.2, h: 0.2 },
  { x: -2.55, z: 2.95, h: 0.2 },
];

const RIDGE_LAMPS = [
  { x: -6.2, z: 3.7, armDirZ: 1 },
  { x: -2.0, z: 3.7, armDirZ: 1 },
  { x: 2.2, z: 3.7, armDirZ: 1 },
  { x: 6.4, z: 3.7, armDirZ: 1 },
];

const RIDGE_CARS = [
  { x: -4.2, z: 5.0, dir: 1 as const, color: "#EBDDD0" },
  { x: 4.1, z: 6.3, dir: -1 as const, color: "#432F3F" },
];

/**
 * Sora Two — Cantilever in the unified Plum / Cream / Apricot twilight-ridge aesthetic:
 * - Procedural cream limestone bars with deep plum-charcoal cantilevered soffits
 * - Vertical stair/elevator structural core linking every shifted bar
 * - Subtle unevenly lit warm apricot windows & horizontal brise-soleil louvers
 * - Distinct ridge arrival boulevard with PBR asphalt, sidewalk, warm street lamps & cars
 * - Sharp long raking shadows across the warm-taupe full-bleed ground
 */
export function CantileverModel() {
  const { invalidate } = useThree();

  const routeMode = useSceneStore((s) => s.routeMode);
  const selectedFloorIndex = useSceneStore((s) => s.selectedFloorIndex);
  const hoveredFloorIndex = useSceneStore((s) => s.hoveredFloorIndex);
  const selectedUnitId = useSceneStore((s) => s.selectedUnitId);
  const hoveredUnitId = useSceneStore((s) => s.hoveredUnitId);
  const reducedMotion = useSceneStore((s) => s.reducedMotion);

  const selectFloor = useSceneStore((s) => s.selectFloor);
  const setHoveredFloor = useSceneStore((s) => s.setHoveredFloor);
  const selectUnit = useSceneStore((s) => s.selectUnit);
  const setHoveredUnit = useSceneStore((s) => s.setHoveredUnit);

  const floorRefs = useRef<FloorRuntime[]>([]);
  const coreGroupRef = useRef<THREE.Group | null>(null);
  const pointerDownRef = useRef<PointerDownMeta | null>(null);

  const glazingRef = useRef<THREE.InstancedMesh | null>(null);
  const litPaneRef = useRef<THREE.InstancedMesh | null>(null);
  const darkTrimRef = useRef<THREE.InstancedMesh | null>(null);
  const louverRef = useRef<THREE.InstancedMesh | null>(null);
  const railRef = useRef<THREE.InstancedMesh | null>(null);
  const treeTrunkRef = useRef<THREE.InstancedMesh | null>(null);
  const treeCrownRef = useRef<THREE.InstancedMesh | null>(null);
  const personBodyRef = useRef<THREE.InstancedMesh | null>(null);
  const personHeadRef = useRef<THREE.InstancedMesh | null>(null);
  const poleRef = useRef<THREE.InstancedMesh | null>(null);
  const lampHeadRef = useRef<THREE.InstancedMesh | null>(null);
  const glowRef = useRef<THREE.InstancedMesh | null>(null);
  const carBodyRef = useRef<THREE.InstancedMesh | null>(null);
  const carCabinRef = useRef<THREE.InstancedMesh | null>(null);
  const carHeadRef = useRef<THREE.InstancedMesh | null>(null);
  const carTailRef = useRef<THREE.InstancedMesh | null>(null);
  const markingRef = useRef<THREE.InstancedMesh | null>(null);
  const contactRef = useRef<THREE.InstancedMesh | null>(null);

  const { lighting, floors, contextMasses } = cantileverProject;
  const isDetail = routeMode === "project-detail";

  const {
    floorSpecs,
    unitBoxGeo,
    unitEdgeGeo,
    planeGeo,
    hatchTexture,
    limestone,
    asphalt,
    paver,
    warmGlow,
    contactTex,
    glazing,
    glazingColors,
    litPanes,
    darkTrims,
    louvers,
    rails,
    trunkGeo,
    crownGeo,
    bodyGeo,
    headGeo,
    ctxWindowGeo,
    markings,
    decals,
  } = useMemo(() => {
    const box = new THREE.BoxGeometry(1, 1, 1);
    const edges = new THREE.EdgesGeometry(box);
    const plane = new THREE.PlaneGeometry(1, 1);
    const trunk = new THREE.CylinderGeometry(0.022, 0.032, 1, 6);
    const crown = new THREE.IcosahedronGeometry(1, 0);
    const body = new THREE.CylinderGeometry(0.024, 0.028, 1, 6);
    const head = new THREE.SphereGeometry(0.024, 6, 5);

    const stone = createLimestonePbr(2, 1);
    const asp = createAsphaltPbr(54, 1.5);
    const pav = createPaverPbr(64, 2);
    const glow = createWarmGlowTexture();
    const contact = createContactShadowTexture();

    const specs: FloorSpec[] = [];
    let cursorY = 0;
    for (const f of floors) {
      specs.push({
        floor: f,
        index: f.index,
        baseY: cursorY,
        height: f.massing.height,
        width: f.massing.width,
        depth: f.massing.depth,
        offsetX: f.massing.offsetX ?? 0,
        offsetZ: f.massing.offsetZ ?? 0,
        isPodium: Boolean(f.massing.isPodium),
        isCrown: Boolean(f.massing.isCrown),
      });
      cursorY += f.massing.height;
    }

    const gList: InstanceMeta[] = [];
    const gCols: THREE.Color[] = [];
    const litList: InstanceMeta[] = [];
    const dList: InstanceMeta[] = [];
    const lList: InstanceMeta[] = [];
    const rList: InstanceMeta[] = [];
    const glassShades = ["#4A3A47", "#594654", "#3E2F3B", "#634E5D"];
    let seed = 0;

    for (const s of specs) {
      const { index, width, depth, height, isPodium, isCrown } = s;
      const gInset = isPodium ? 0.16 : 0.1;
      const gW = width - gInset * 2;
      const gD = depth - gInset * 2;
      // Solid floor-to-soffit glazing overlap so ZERO daylight slits ever appear between stacked bars
      const gH = height * 0.94;
      const bandD = 0.04;

      const bands: Array<[number, number, number, number]> = [
        [0, gD / 2 - bandD / 2, gW, bandD],
        [0, -gD / 2 + bandD / 2, gW, bandD],
        [gW / 2 - bandD / 2, 0, bandD, gD],
        [-gW / 2 + bandD / 2, 0, bandD, gD],
      ];
      for (const [lx, lz, sx, sz] of bands) {
        gList.push({ floorIndex: index, lx, ly: -height * 0.03, lz, sx, sy: gH, sz, hideOnSelected: true });
        gCols.push(new THREE.Color(glassShades[seed % glassShades.length]));
        seed += 1;
      }

      // Luminous unevenly lit warm apricot window bays matching Sora One clarity on ALL 4 sides
      const baysX = isPodium ? 4 : 6;
      const bayW = gW / baysX;
      const baysZ = Math.max(2, Math.floor(gD / 0.9));
      const bayD = gD / baysZ;
      const litProb = isPodium ? 0.68 : isCrown ? 0.62 : 0.44;
      for (let b = 0; b < baysX; b++) {
        const bx = -gW / 2 + bayW * (b + 0.5);
        for (const sz of [-1, 1]) {
          if (hash01(index * 23 + b * 11 + (sz > 0 ? 2 : 7)) < litProb) {
            litList.push({
              floorIndex: index,
              lx: bx,
              ly: -height * 0.03,
              lz: sz * (gD / 2 + 0.002),
              sx: bayW - 0.1,
              sy: gH - 0.08,
              sz: 0.015,
              hideOnSelected: true,
            });
          }
        }
      }
      for (let b = 0; b < baysZ; b++) {
        const bz = -gD / 2 + bayD * (b + 0.5);
        for (const sx of [-1, 1]) {
          if (hash01(index * 41 + b * 17 + (sx > 0 ? 3 : 9)) < litProb) {
            litList.push({
              floorIndex: index,
              lx: sx * (gW / 2 + 0.002),
              ly: -height * 0.03,
              lz: bz,
              sx: 0.015,
              sy: gH - 0.08,
              sz: bayD - 0.1,
              hideOnSelected: true,
            });
          }
        }
      }

      dList.push({
        floorIndex: index,
        lx: 0,
        ly: -height * 0.03,
        lz: 0,
        sx: gW - 0.06,
        sy: gH,
        sz: gD - 0.06,
        hideOnSelected: true,
      });

      if (!isPodium) {
        // Thick solid soffit plate capping the underside flush onto the bar below
        dList.push({
          floorIndex: index,
          lx: 0,
          ly: -height * 0.46,
          lz: 0,
          sx: width * 0.998,
          sy: 0.09,
          sz: depth * 0.998,
          hideOnSelected: true,
        });

        for (let r = 0; r < 2; r++) {
          const ly = -gH * 0.22 + r * (gH * 0.44);
          lList.push(
            { floorIndex: index, lx: 0, ly, lz: depth / 2 + 0.025, sx: width - 0.16, sy: 0.028, sz: 0.12, hideOnSelected: true },
            { floorIndex: index, lx: 0, ly, lz: -depth / 2 - 0.025, sx: width - 0.16, sy: 0.028, sz: 0.12, hideOnSelected: true },
            { floorIndex: index, lx: width / 2 + 0.025, ly, lz: 0, sx: 0.12, sy: 0.028, sz: depth - 0.16, hideOnSelected: true },
            { floorIndex: index, lx: -width / 2 - 0.025, ly, lz: 0, sx: 0.12, sy: 0.028, sz: depth - 0.16, hideOnSelected: true }
          );
        }

        rList.push({
          floorIndex: index,
          lx: 0,
          ly: height * 0.56,
          lz: depth / 2 - 0.02,
          sx: width - 0.12,
          sy: 0.12,
          sz: 0.02,
          hideOnSelected: true,
        });
      }

      if (isPodium) {
        dList.push({ floorIndex: index, lx: 0, ly: height * 0.34, lz: depth / 2 + 0.45, sx: 2.5, sy: 0.075, sz: 0.9, hideOnSelected: true });
        for (const cx of [-1.05, 1.05]) {
          dList.push({ floorIndex: index, lx: cx, ly: -0.05, lz: depth / 2 + 0.72, sx: 0.065, sy: height * 0.88, sz: 0.065, hideOnSelected: true });
        }
      }

      if (index === 1) {
        dList.push(
          { floorIndex: index, lx: -width / 2 + 0.25, ly: -height * 1.04, lz: depth / 2 - 0.25, sx: 0.11, sy: 0.68, sz: 0.11, hideOnSelected: false },
          { floorIndex: index, lx: -width / 2 + 0.25, ly: -height * 1.04, lz: -depth / 2 + 0.25, sx: 0.11, sy: 0.68, sz: 0.11, hideOnSelected: false }
        );
      }

      if (isCrown) {
        lList.push({ floorIndex: index, lx: -0.45, ly: height * 0.63, lz: 0, sx: width + 1.55, sy: 0.08, sz: depth + 0.55, hideOnSelected: true });
        dList.push({ floorIndex: index, lx: -0.45, ly: height * 0.58, lz: 0, sx: width + 1.5, sy: 0.04, sz: depth + 0.5, hideOnSelected: true });
        for (const px of [-width / 2 + 0.22, width / 2 - 0.22]) {
          for (const pz of [-depth / 2 + 0.22, depth / 2 - 0.22]) {
            dList.push({ floorIndex: index, lx: px, ly: height * 0.51, lz: pz, sx: 0.085, sy: 0.18, sz: 0.085, hideOnSelected: true });
          }
        }
      }
    }

    const linePos: number[] = [];
    for (const ctx of contextMasses) {
      const [cx, , cz] = ctx.position;
      const [sx, sy, sz] = ctx.size;
      const hw = sx / 2 + 0.004;
      const hd = sz / 2 + 0.004;
      const bands = Math.max(2, Math.round(sy / 0.34));
      for (let b = 1; b < bands; b++) {
        const ly = (sy / bands) * b;
        linePos.push(cx - hw, ly, cz + hd, cx + hw, ly, cz + hd);
        linePos.push(cx - hw, ly, cz - hd, cx + hw, ly, cz - hd);
        linePos.push(cx - hw, ly, cz - hd, cx - hw, ly, cz + hd);
        linePos.push(cx + hw, ly, cz - hd, cx + hw, ly, cz + hd);
      }
    }
    const winGeo = new THREE.BufferGeometry();
    winGeo.setAttribute("position", new THREE.Float32BufferAttribute(linePos, 3));

    // Ridge avenue markings extending 200 units until dissolving into dusk horizon fog
    const marks: Array<{ x: number; z: number; sx: number; sz: number }> = [
      { x: 0, z: 4.1, sx: 200, sz: 0.06 },
      { x: 0, z: 7.2, sx: 200, sz: 0.06 },
    ];
    for (let x = -96; x <= 96; x += 2.0) {
      marks.push({ x, z: 5.65, sx: 1.0, sz: 0.06 });
    }

    const dSpots: Array<{ x: number; z: number; sx: number; sz: number }> = [];
    for (const c of RIDGE_CARS) dSpots.push({ x: c.x, z: c.z, sx: 1.55, sz: 0.82 });
    for (const t of TREES) dSpots.push({ x: t.x, z: t.z, sx: t.r * 2.4, sz: t.r * 2.4 });

    return {
      floorSpecs: specs,
      unitBoxGeo: box,
      unitEdgeGeo: edges,
      planeGeo: plane,
      hatchTexture: createHatchTexture(),
      limestone: stone,
      asphalt: asp,
      paver: pav,
      warmGlow: glow,
      contactTex: contact,
      glazing: gList,
      glazingColors: gCols,
      litPanes: litList,
      darkTrims: dList,
      louvers: lList,
      rails: rList,
      trunkGeo: trunk,
      crownGeo: crown,
      bodyGeo: body,
      headGeo: head,
      ctxWindowGeo: winGeo,
      markings: marks,
      decals: dSpots,
    };
  }, [floors, contextMasses]);

  useEffect(() => {
    const mesh = glazingRef.current;
    if (!mesh) return;
    for (let i = 0; i < glazingColors.length; i++) {
      mesh.setColorAt(i, glazingColors[i]);
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [glazingColors]);

  useEffect(() => {
    if (markingRef.current) {
      for (let i = 0; i < markings.length; i++) {
        const m = markings[i];
        _obj.position.set(m.x, 0.032, m.z);
        _obj.rotation.set(0, 0, 0);
        _obj.scale.set(m.sx, 0.008, m.sz);
        _obj.updateMatrix();
        markingRef.current.setMatrixAt(i, _obj.matrix);
      }
      markingRef.current.instanceMatrix.needsUpdate = true;
    }

    if (poleRef.current && lampHeadRef.current && glowRef.current) {
      for (let i = 0; i < RIDGE_LAMPS.length; i++) {
        const l = RIDGE_LAMPS[i];
        const poleH = 1.1;
        _obj.position.set(l.x, 0.09 + poleH / 2, l.z);
        _obj.rotation.set(0, 0, 0);
        _obj.scale.set(0.038, poleH, 0.038);
        _obj.updateMatrix();
        poleRef.current.setMatrixAt(i * 2, _obj.matrix);
        _obj.position.set(l.x, 0.09 + poleH - 0.03, l.z + l.armDirZ * 0.14);
        _obj.scale.set(0.028, 0.028, 0.3);
        _obj.updateMatrix();
        poleRef.current.setMatrixAt(i * 2 + 1, _obj.matrix);

        _obj.position.set(l.x, 0.09 + poleH - 0.055, l.z + l.armDirZ * 0.25);
        _obj.scale.set(0.15, 0.05, 0.11);
        _obj.updateMatrix();
        lampHeadRef.current.setMatrixAt(i, _obj.matrix);

        _obj.position.set(l.x, 0.036, l.z + l.armDirZ * 0.38);
        _obj.rotation.set(-Math.PI / 2, 0, 0);
        _obj.scale.set(2.0, 2.0, 1);
        _obj.updateMatrix();
        glowRef.current.setMatrixAt(i, _obj.matrix);
      }
      poleRef.current.instanceMatrix.needsUpdate = true;
      lampHeadRef.current.instanceMatrix.needsUpdate = true;
      glowRef.current.instanceMatrix.needsUpdate = true;
    }

    if (carBodyRef.current && carCabinRef.current && carHeadRef.current && carTailRef.current) {
      for (let i = 0; i < RIDGE_CARS.length; i++) {
        const c = RIDGE_CARS[i];
        _obj.rotation.set(0, 0, 0);
        _obj.position.set(c.x, 0.145, c.z);
        _obj.scale.set(1.18, 0.18, 0.56);
        _obj.updateMatrix();
        carBodyRef.current.setMatrixAt(i, _obj.matrix);
        carBodyRef.current.setColorAt(i, new THREE.Color(c.color));
        _obj.position.set(c.x - c.dir * 0.06, 0.285, c.z);
        _obj.scale.set(0.64, 0.14, 0.48);
        _obj.updateMatrix();
        carCabinRef.current.setMatrixAt(i, _obj.matrix);
        for (let side = 0; side < 2; side++) {
          const zOff = side === 0 ? -0.17 : 0.17;
          _obj.position.set(c.x + c.dir * 0.595, 0.145, c.z + zOff);
          _obj.scale.set(0.03, 0.055, 0.1);
          _obj.updateMatrix();
          carHeadRef.current.setMatrixAt(i * 2 + side, _obj.matrix);
          _obj.position.set(c.x - c.dir * 0.595, 0.15, c.z + zOff);
          _obj.scale.set(0.03, 0.045, 0.11);
          _obj.updateMatrix();
          carTailRef.current.setMatrixAt(i * 2 + side, _obj.matrix);
        }
      }
      carBodyRef.current.instanceMatrix.needsUpdate = true;
      if (carBodyRef.current.instanceColor) carBodyRef.current.instanceColor.needsUpdate = true;
      carCabinRef.current.instanceMatrix.needsUpdate = true;
      carHeadRef.current.instanceMatrix.needsUpdate = true;
      carTailRef.current.instanceMatrix.needsUpdate = true;
    }

    if (contactRef.current) {
      for (let i = 0; i < decals.length; i++) {
        const d = decals[i];
        _obj.position.set(d.x, d.z > 4.0 && d.z < 7.3 ? 0.031 : 0.095, d.z);
        _obj.rotation.set(-Math.PI / 2, 0, 0);
        _obj.scale.set(d.sx, d.sz, 1);
        _obj.updateMatrix();
        contactRef.current.setMatrixAt(i, _obj.matrix);
      }
      contactRef.current.instanceMatrix.needsUpdate = true;
    }

    if (treeTrunkRef.current && treeCrownRef.current) {
      for (let i = 0; i < TREES.length; i++) {
        const t = TREES[i];
        const th = t.h * 0.48;
        _obj.position.set(t.x, th / 2, t.z);
        _obj.rotation.set(0, t.rot, 0);
        _obj.scale.set(1, th, 1);
        _obj.updateMatrix();
        treeTrunkRef.current.setMatrixAt(i, _obj.matrix);
        _obj.position.set(t.x, th + t.r * 0.8, t.z);
        _obj.rotation.set(0.18, t.rot, 0.12);
        _obj.scale.set(t.r * 1.05, t.r * 1.15, t.r * 0.96);
        _obj.updateMatrix();
        treeCrownRef.current.setMatrixAt(i, _obj.matrix);
      }
      treeTrunkRef.current.instanceMatrix.needsUpdate = true;
      treeCrownRef.current.instanceMatrix.needsUpdate = true;
    }

    if (personBodyRef.current && personHeadRef.current) {
      for (let i = 0; i < PEOPLE.length; i++) {
        const p = PEOPLE[i];
        const torsoH = p.h * 0.78;
        _obj.position.set(p.x, 0.09 + torsoH / 2, p.z);
        _obj.rotation.set(0, 0, 0);
        _obj.scale.set(1, torsoH, 1);
        _obj.updateMatrix();
        personBodyRef.current.setMatrixAt(i, _obj.matrix);
        _obj.position.set(p.x, 0.09 + torsoH + 0.028, p.z);
        _obj.scale.setScalar(1);
        _obj.updateMatrix();
        personHeadRef.current.setMatrixAt(i, _obj.matrix);
      }
      personBodyRef.current.instanceMatrix.needsUpdate = true;
      personHeadRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [markings, decals]);

  useEffect(() => {
    return () => {
      unitBoxGeo.dispose();
      unitEdgeGeo.dispose();
      planeGeo.dispose();
      hatchTexture?.dispose();
      limestone.dispose();
      asphalt.dispose();
      paver.dispose();
      warmGlow.dispose();
      contactTex.dispose();
      trunkGeo.dispose();
      crownGeo.dispose();
      bodyGeo.dispose();
      headGeo.dispose();
      ctxWindowGeo.dispose();
    };
  }, [
    unitBoxGeo, unitEdgeGeo, planeGeo, hatchTexture, limestone, asphalt, paver,
    warmGlow, contactTex, trunkGeo, crownGeo, bodyGeo, headGeo, ctxWindowGeo,
  ]);

  useEffect(() => {
    invalidate();
  }, [isDetail, selectedFloorIndex, hoveredFloorIndex, selectedUnitId, hoveredUnitId, invalidate]);

  useEffect(() => {
    const canvas = document.querySelector("canvas");
    if (!canvas) return;
    if (!isDetail) {
      canvas.style.cursor = "";
      return;
    }
    canvas.style.cursor =
      hoveredUnitId !== null || hoveredFloorIndex !== null ? "pointer" : "grab";
    return () => {
      canvas.style.cursor = "";
    };
  }, [isDetail, hoveredFloorIndex, hoveredUnitId]);

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    let needsMoreFrames = false;

    const visibleFlags: boolean[] = [];
    const centerYs: number[] = [];
    const isSelFlags: boolean[] = [];
    let maxVisibleTop = 0;

    for (let i = 0; i < floorSpecs.length; i++) {
      const runtime = floorRefs.current[i];
      if (!runtime || !runtime.group) continue;
      const spec = floorSpecs[i];

      const isSelected = isDetail && selectedFloorIndex === i;
      const isHovered = isDetail && hoveredFloorIndex === i;
      const isAbove = isDetail && selectedFloorIndex !== null && i > selectedFloorIndex;
      const isBelow = isDetail && selectedFloorIndex !== null && i < selectedFloorIndex;

      const targetLift = isAbove ? 2.4 + (i - selectedFloorIndex!) * 0.14 : 0;
      const targetOpacity = isAbove ? 0 : isBelow ? 0.92 : 1;

      if (reducedMotion) {
        runtime.lift = targetLift;
        runtime.opacity = targetOpacity;
      } else {
        runtime.lift = THREE.MathUtils.damp(runtime.lift, targetLift, 11, delta);
        runtime.opacity = THREE.MathUtils.damp(runtime.opacity, targetOpacity, 14, delta);
      }

      if (Math.abs(runtime.lift - targetLift) > 0.004 || Math.abs(runtime.opacity - targetOpacity) > 0.006) {
        needsMoreFrames = true;
      }

      if (isAbove && runtime.opacity < 0.025) {
        runtime.group.visible = false;
        visibleFlags[i] = false;
        centerYs[i] = spec.baseY;
        isSelFlags[i] = false;
        continue;
      }

      runtime.group.visible = true;
      const slabH = isSelected ? spec.height * 0.56 : spec.height * 0.24;
      const storyCenterY = spec.baseY + spec.height / 2 + runtime.lift;
      const slabCenterY = isSelected
        ? spec.baseY + slabH / 2 + runtime.lift
        : spec.baseY + spec.height - slabH / 2 + runtime.lift;

      runtime.group.position.set(spec.offsetX, slabCenterY, spec.offsetZ);
      runtime.group.scale.set(spec.width, slabH, spec.depth);

      visibleFlags[i] = !isAbove;
      centerYs[i] = storyCenterY;
      isSelFlags[i] = isSelected;

      if (!isAbove) {
        const floorTop = isSelected ? spec.baseY + slabH : spec.baseY + spec.height;
        if (floorTop > maxVisibleTop) maxVisibleTop = floorTop;
      }

      if (runtime.meshMat) {
        runtime.meshMat.transparent = runtime.opacity < 0.99;
        runtime.meshMat.opacity = runtime.opacity;
        runtime.meshMat.depthWrite = !isAbove;
        runtime.meshMat.color.set(
          isSelected ? "#F5EBE1" : isHovered && !isAbove ? "#E2C6AF" : "#FFFFFF"
        );
      }
      if (runtime.edgeMat) {
        runtime.edgeMat.opacity = isSelected ? 0.95 : isAbove ? 0.12 : isHovered ? 0.85 : 0.42;
      }
    }

    const syncInstances = (mesh: THREE.InstancedMesh | null, list: InstanceMeta[]) => {
      if (!mesh) return;
      for (let i = 0; i < list.length; i++) {
        const item = list[i];
        const spec = floorSpecs[item.floorIndex];
        if (!visibleFlags[item.floorIndex] || (item.hideOnSelected && isSelFlags[item.floorIndex])) {
          mesh.setMatrixAt(i, _zero);
          continue;
        }
        _obj.position.set(spec.offsetX + item.lx, centerYs[item.floorIndex] + item.ly, spec.offsetZ + item.lz);
        _obj.rotation.set(0, 0, 0);
        _obj.scale.set(item.sx, item.sy, item.sz);
        _obj.updateMatrix();
        mesh.setMatrixAt(i, _obj.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    };

    syncInstances(glazingRef.current, glazing);
    syncInstances(litPaneRef.current, litPanes);
    syncInstances(darkTrimRef.current, darkTrims);
    syncInstances(louverRef.current, louvers);
    syncInstances(railRef.current, rails);

    if (coreGroupRef.current) {
      const coreH =
        isDetail && selectedFloorIndex !== null
          ? Math.max(0.01, maxVisibleTop - 0.02)
          : Math.max(0.01, maxVisibleTop + 0.36);
      coreGroupRef.current.visible = coreH > 0.05;
      coreGroupRef.current.scale.set(1, coreH, 1);
      coreGroupRef.current.position.set(0.02, coreH / 2, -0.05);
    }

    if (needsMoreFrames) state.invalidate();
  });

  const handleFloorPointerDown = (e: ThreeEvent<PointerEvent>) => {
    if (!isDetail) return;
    pointerDownRef.current = { x: e.clientX, y: e.clientY, t: e.timeStamp };
  };

  const handleFloorPointerUp =
    (floorIndex: number, isAbove: boolean) => (e: ThreeEvent<PointerEvent>) => {
      if (!isDetail || isAbove) return;
      if (!isTapGesture(pointerDownRef.current, e)) return;
      e.stopPropagation();
      selectFloor(selectedFloorIndex === floorIndex ? null : floorIndex);
    };

  const activeFloorSpec =
    isDetail && selectedFloorIndex !== null ? floorSpecs[selectedFloorIndex] : null;
  const activeFloorTopY = activeFloorSpec
    ? activeFloorSpec.baseY + activeFloorSpec.height * 0.56
    : 0;

  return (
    <group name="sora-two-cantilever">
      {floorSpecs.map((spec, idx) => {
        const isAbove = isDetail && selectedFloorIndex !== null && idx > selectedFloorIndex;
        return (
          <group
            key={spec.floor.levelLabel}
            ref={(el) => {
              const prev = floorRefs.current[idx];
              floorRefs.current[idx] = {
                group: el,
                meshMat: prev?.meshMat ?? null,
                edgeMat: prev?.edgeMat ?? null,
                lift: prev?.lift ?? 0,
                opacity: prev?.opacity ?? 1,
              };
            }}
          >
            <mesh
              geometry={unitBoxGeo}
              castShadow={!isAbove}
              receiveShadow={!isAbove}
              onPointerDown={handleFloorPointerDown}
              onPointerUp={handleFloorPointerUp(idx, isAbove)}
              onPointerOver={(e) => {
                if (!isDetail || isAbove) return;
                e.stopPropagation();
                setHoveredFloor(idx);
              }}
              onPointerOut={() => {
                if (hoveredFloorIndex === idx) setHoveredFloor(null);
              }}
            >
              <meshStandardMaterial
                ref={(mat) => {
                  if (floorRefs.current[idx]) floorRefs.current[idx].meshMat = mat;
                }}
                color="#FFFFFF"
                map={limestone.map}
                normalMap={limestone.normalMap}
                normalScale={new THREE.Vector2(0.45, 0.45)}
                roughnessMap={limestone.roughnessMap}
                roughness={1}
                metalness={0}
              />
            </mesh>
            {isDetail && !isAbove && selectedFloorIndex !== idx && (
              <mesh
                geometry={unitBoxGeo}
                position={[0, -2.15, 0]}
                scale={[1.01, 4.6, 1.01]}
                onPointerDown={handleFloorPointerDown}
                onPointerUp={handleFloorPointerUp(idx, false)}
                onPointerOver={(e) => {
                  e.stopPropagation();
                  setHoveredFloor(idx);
                }}
                onPointerOut={() => {
                  if (hoveredFloorIndex === idx) setHoveredFloor(null);
                }}
              >
                <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
              </mesh>
            )}
            <lineSegments geometry={unitEdgeGeo}>
              <lineBasicMaterial
                ref={(mat) => {
                  if (floorRefs.current[idx]) floorRefs.current[idx].edgeMat = mat;
                }}
                color={lighting.edgeColor}
                transparent
                opacity={0.42}
              />
            </lineSegments>
          </group>
        );
      })}

      {/* Vertical structural core linking all shifted cantilevered bars */}
      <group ref={coreGroupRef} name="cantilever-structural-core">
        <mesh geometry={unitBoxGeo} scale={[1.38, 1, 1.32]} castShadow receiveShadow>
          <meshStandardMaterial color="#32212F" roughness={0.84} metalness={0.05} />
        </mesh>
        <lineSegments geometry={unitEdgeGeo} scale={[1.38, 1, 1.32]}>
          <lineBasicMaterial color="#1D121C" transparent opacity={0.62} />
        </lineSegments>
        <mesh geometry={unitBoxGeo} position={[-0.74, 0, 0.25]} scale={[0.24, 1, 1.05]} castShadow receiveShadow>
          <meshStandardMaterial color="#463241" roughness={0.84} metalness={0} />
        </mesh>
      </group>

      {/* Instanced glazing, subtle warm apricot lit panes, dark plum trims & louvers */}
      <instancedMesh ref={glazingRef} args={[unitBoxGeo, undefined, glazing.length]} frustumCulled={false} raycast={() => null}>
        <meshStandardMaterial color="#FFFFFF" roughness={0.16} metalness={0.42} envMapIntensity={1.35} />
      </instancedMesh>
      {litPanes.length > 0 && (
        <instancedMesh ref={litPaneRef} args={[unitBoxGeo, undefined, litPanes.length]} frustumCulled={false} raycast={() => null}>
          <meshStandardMaterial color="#F5CFA8" emissive="#F0A875" emissiveIntensity={1.48} toneMapped={false} roughness={0.32} />
        </instancedMesh>
      )}
      <instancedMesh ref={darkTrimRef} args={[unitBoxGeo, undefined, darkTrims.length]} castShadow receiveShadow frustumCulled={false} raycast={() => null}>
        <meshStandardMaterial color="#2C1D29" roughness={0.58} metalness={0.32} />
      </instancedMesh>
      <instancedMesh ref={louverRef} args={[unitBoxGeo, undefined, louvers.length]} castShadow receiveShadow frustumCulled={false} raycast={() => null}>
        <meshStandardMaterial color="#FFFFFF" map={limestone.map} roughnessMap={limestone.roughnessMap} roughness={1} metalness={0} />
      </instancedMesh>
      <instancedMesh ref={railRef} args={[unitBoxGeo, undefined, rails.length]} frustumCulled={false} raycast={() => null}>
        <meshStandardMaterial color="#EEDACA" roughness={0.22} metalness={0.18} transparent opacity={0.56} />
      </instancedMesh>

      {/* Interactive 3D unit blocks */}
      {activeFloorSpec && (
        <group name="cantilever-active-units" position={[activeFloorSpec.offsetX, activeFloorTopY + 0.015, activeFloorSpec.offsetZ]}>
          {activeFloorSpec.floor.units.map((unit) => {
            const isSelected = selectedUnitId === unit.id;
            const isHovered = hoveredUnitId === unit.id;
            const active = isSelected || isHovered;
            const volH = isSelected ? 0.36 : isHovered ? 0.28 : 0.22;
            const liftY = isSelected ? 0.18 : isHovered ? 0.07 : 0;
            const color = getUnitColor(unit.status);
            const useHatch = unit.status === "Reserved" && hatchTexture;
            const isSold = unit.status === "Sold";

            return (
              <group key={unit.id} position={[unit.slot.x, liftY + volH / 2, unit.slot.z]}>
                {active && (
                  <mesh geometry={unitBoxGeo} position={[0, -0.01, 0]} scale={[unit.slot.w + (isSelected ? 0.09 : 0.05), volH + (isSelected ? 0.06 : 0.03), unit.slot.d + (isSelected ? 0.09 : 0.05)]}>
                    <meshBasicMaterial color="#32212F" side={THREE.BackSide} />
                  </mesh>
                )}
                {isSelected && (
                  <mesh geometry={unitBoxGeo} position={[0, -liftY - volH / 2 + 0.015, 0]} scale={[unit.slot.w + 0.06, 0.03, unit.slot.d + 0.06]}>
                    <meshBasicMaterial color="#F0A875" />
                  </mesh>
                )}
                <group scale={[unit.slot.w, volH, unit.slot.d]}>
                  <mesh
                    geometry={unitBoxGeo}
                    castShadow={!isSold || active}
                    receiveShadow
                    onPointerDown={(e) => { pointerDownRef.current = { x: e.clientX, y: e.clientY, t: e.timeStamp }; }}
                    onPointerUp={(e) => { if (!isTapGesture(pointerDownRef.current, e)) return; e.stopPropagation(); selectUnit(unit.id, true); }}
                    onPointerOver={(e) => { e.stopPropagation(); setHoveredUnit(unit.id); setHoveredFloor(activeFloorSpec.index); }}
                    onPointerOut={() => { if (hoveredUnitId === unit.id) setHoveredUnit(null); }}
                  >
                    <meshStandardMaterial color={color} map={useHatch || undefined} roughness={isSold ? 0.92 : 0.72} metalness={0} transparent={isSold} opacity={isSold ? (active ? 0.55 : 0.24) : 1} />
                  </mesh>
                  <lineSegments geometry={unitEdgeGeo}>
                    <lineBasicMaterial color="#32212F" transparent opacity={active ? 1 : isSold ? 0.42 : 0.92} />
                  </lineSegments>
                </group>
              </group>
            );
          })}
        </group>
      )}

      {/* Cantilever ridge boulevard extending 200 units into horizon fog */}
      <mesh position={[0, 0.015, 5.65]} receiveShadow>
        <boxGeometry args={[200, 0.03, 3.3]} />
        <meshStandardMaterial color="#5A4B56" map={asphalt.map} normalMap={asphalt.normalMap} normalScale={new THREE.Vector2(0.75, 0.75)} roughnessMap={asphalt.roughnessMap} roughness={1} metalness={0.08} />
      </mesh>
      <mesh position={[0, 0.045, 3.2]} receiveShadow>
        <boxGeometry args={[200, 0.09, 1.6]} />
        <meshStandardMaterial color="#B09D97" map={paver.map} normalMap={paver.normalMap} normalScale={new THREE.Vector2(0.45, 0.45)} roughnessMap={paver.roughnessMap} roughness={1} metalness={0} />
      </mesh>
      <mesh position={[0, 0.092, 3.98]} receiveShadow>
        <boxGeometry args={[200, 0.02, 0.07]} />
        <meshStandardMaterial color="#4A3846" roughness={0.85} />
      </mesh>
      {/* Matching endless south sidewalk & curb so zero bare road shoulder appears from any 360° angle */}
      <mesh position={[0, 0.045, 8.1]} receiveShadow>
        <boxGeometry args={[200, 0.09, 1.6]} />
        <meshStandardMaterial color="#A3908B" map={paver.map} normalMap={paver.normalMap} normalScale={new THREE.Vector2(0.45, 0.45)} roughnessMap={paver.roughnessMap} roughness={1} metalness={0} />
      </mesh>
      <mesh position={[0, 0.092, 7.32]} receiveShadow>
        <boxGeometry args={[200, 0.02, 0.07]} />
        <meshStandardMaterial color="#4A3846" roughness={0.85} />
      </mesh>
      <instancedMesh ref={markingRef} args={[unitBoxGeo, undefined, markings.length]} receiveShadow raycast={() => null}>
        <meshStandardMaterial color="#EBDDD0" roughness={0.9} metalness={0} />
      </instancedMesh>
      <instancedMesh ref={poleRef} args={[unitBoxGeo, undefined, RIDGE_LAMPS.length * 2]} castShadow raycast={() => null}>
        <meshStandardMaterial color="#32212F" roughness={0.55} metalness={0.4} />
      </instancedMesh>
      <instancedMesh ref={lampHeadRef} args={[unitBoxGeo, undefined, RIDGE_LAMPS.length]} raycast={() => null}>
        <meshStandardMaterial color="#F5C396" emissive="#F0A875" emissiveIntensity={1.38} toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={glowRef} args={[planeGeo, undefined, RIDGE_LAMPS.length]} raycast={() => null} renderOrder={1}>
        <meshBasicMaterial map={warmGlow} transparent opacity={0.62} depthWrite={false} blending={THREE.AdditiveBlending} />
      </instancedMesh>
      <instancedMesh ref={carBodyRef} args={[unitBoxGeo, undefined, RIDGE_CARS.length]} castShadow receiveShadow raycast={() => null}>
        <meshStandardMaterial color="#FFFFFF" roughness={0.4} metalness={0.28} />
      </instancedMesh>
      <instancedMesh ref={carCabinRef} args={[unitBoxGeo, undefined, RIDGE_CARS.length]} castShadow raycast={() => null}>
        <meshStandardMaterial color="#32212F" roughness={0.22} metalness={0.5} />
      </instancedMesh>
      <instancedMesh ref={carHeadRef} args={[unitBoxGeo, undefined, RIDGE_CARS.length * 2]} raycast={() => null}>
        <meshStandardMaterial color="#FBE4CE" emissive="#F0A875" emissiveIntensity={1.35} toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={carTailRef} args={[unitBoxGeo, undefined, RIDGE_CARS.length * 2]} raycast={() => null}>
        <meshStandardMaterial color="#B35C54" emissive="#C86D5E" emissiveIntensity={1.05} toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={contactRef} args={[planeGeo, undefined, decals.length]} raycast={() => null}>
        <meshBasicMaterial map={contactTex} transparent opacity={0.78} depthWrite={false} />
      </instancedMesh>

      {/* Distant urban fabric, landscaped parcels & 360° lit skyline provided by shared <DuskNeighborhood /> */}
      {false && contextMasses.length > 0 && (
        <lineSegments geometry={ctxWindowGeo}>
          <lineBasicMaterial color="#B89CA2" transparent opacity={0.32} />
        </lineSegments>
      )}

      {/* Warm taupe trees & deep plum scale figures */}
      <instancedMesh ref={treeTrunkRef} args={[trunkGeo, undefined, TREES.length]} castShadow receiveShadow raycast={() => null}>
        <meshStandardMaterial color="#402C39" roughness={0.92} metalness={0} />
      </instancedMesh>
      <instancedMesh ref={treeCrownRef} args={[crownGeo, undefined, TREES.length]} castShadow receiveShadow raycast={() => null}>
        <meshStandardMaterial color="#9C847C" roughness={0.92} metalness={0} />
      </instancedMesh>
      <instancedMesh ref={personBodyRef} args={[bodyGeo, undefined, PEOPLE.length]} castShadow raycast={() => null}>
        <meshStandardMaterial color="#32212F" roughness={0.85} metalness={0} />
      </instancedMesh>
      <instancedMesh ref={personHeadRef} args={[headGeo, undefined, PEOPLE.length]} castShadow raycast={() => null}>
        <meshStandardMaterial color="#32212F" roughness={0.85} metalness={0} />
      </instancedMesh>
    </group>
  );
}
