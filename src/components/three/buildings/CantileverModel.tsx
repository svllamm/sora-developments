"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { cantileverProject } from "@/data/projects/cantilever";
import { useSceneStore } from "@/store/useSceneStore";
import type { Floor, UnitStatus } from "@/data/types";

function createHatchTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, 64, 64);

  ctx.strokeStyle = "#0A0A0A";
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
  if (status === "Available") return "#FFFFFF";
  if (status === "Reserved") return "#FFFFFF";
  return "#E2E2DC";
}

const _obj = new THREE.Object3D();
const _zero = new THREE.Matrix4().makeScale(0, 0, 0);

const TREES = [
  { x: -4.2, z: 2.8, h: 0.9, r: 0.32, rot: 0.4 },
  { x: -4.75, z: -2.0, h: 0.78, r: 0.28, rot: 1.8 },
  { x: 4.5, z: 2.5, h: 0.85, r: 0.3, rot: 2.5 },
  { x: 4.85, z: -2.2, h: 0.96, r: 0.34, rot: 1.1 },
  { x: -1.8, z: -3.2, h: 0.74, r: 0.26, rot: 0.7 },
];

const PEOPLE = [
  { x: -0.65, z: 2.35, h: 0.2 },
  { x: -0.45, z: 2.45, h: 0.19 },
  { x: 0.72, z: 2.3, h: 0.21 },
  { x: 1.65, z: 2.65, h: 0.2 },
  { x: -2.35, z: 1.95, h: 0.2 },
];

/**
 * Bespoke architectural model for Sora Two — Cantilever.
 * Distinct shifted horizontal bars with charcoal fascia soffits, horizontal
 * brise-soleil louvers, structural pilotis, and dramatic sharp shadows.
 * Shares exact cutaway, unit status, and drag-vs-tap contract with Sora One.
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
  const coreMainRef = useRef<THREE.Mesh | null>(null);
  const pointerDownRef = useRef<PointerDownMeta | null>(null);

  const glazingRef = useRef<THREE.InstancedMesh | null>(null);
  const darkTrimRef = useRef<THREE.InstancedMesh | null>(null);
  const louverRef = useRef<THREE.InstancedMesh | null>(null);
  const railRef = useRef<THREE.InstancedMesh | null>(null);
  const treeTrunkRef = useRef<THREE.InstancedMesh | null>(null);
  const treeCrownRef = useRef<THREE.InstancedMesh | null>(null);
  const personBodyRef = useRef<THREE.InstancedMesh | null>(null);
  const personHeadRef = useRef<THREE.InstancedMesh | null>(null);

  const { lighting, floors, contextMasses } = cantileverProject;
  const isDetail = routeMode === "project-detail";

  const {
    floorSpecs,
    unitBoxGeo,
    unitEdgeGeo,
    hatchTexture,
    glazing,
    glazingColors,
    darkTrims,
    louvers,
    rails,
    trunkGeo,
    crownGeo,
    bodyGeo,
    headGeo,
    ctxWindowGeo,
  } = useMemo(() => {
    const box = new THREE.BoxGeometry(1, 1, 1);
    const edges = new THREE.EdgesGeometry(box);
    const trunk = new THREE.CylinderGeometry(0.022, 0.032, 1, 6);
    const crown = new THREE.IcosahedronGeometry(1, 0);
    const body = new THREE.CylinderGeometry(0.024, 0.028, 1, 6);
    const head = new THREE.SphereGeometry(0.024, 6, 5);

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
    const dList: InstanceMeta[] = [];
    const lList: InstanceMeta[] = [];
    const rList: InstanceMeta[] = [];
    const glassShades = ["#696F75", "#7C8288", "#585E64", "#8D939A"];
    let seed = 0;

    for (const s of specs) {
      const { index, width, depth, height, isPodium, isCrown } = s;
      const gInset = isPodium ? 0.18 : 0.12;
      const gW = width - gInset * 2;
      const gD = depth - gInset * 2;
      // Full floor-to-slab glazing height so stacked bars connect solidly with ZERO floating air gap
      const gH = height * (isPodium ? 0.88 : 0.8);
      const bandD = 0.04;

      // Perimeter glazing bands centered between slab bottom and slab top
      const bands: Array<[number, number, number, number]> = [
        [0, gD / 2 - bandD / 2, gW, bandD],
        [0, -gD / 2 + bandD / 2, gW, bandD],
        [gW / 2 - bandD / 2, 0, bandD, gD],
        [-gW / 2 + bandD / 2, 0, bandD, gD],
      ];
      for (const [lx, lz, sx, sz] of bands) {
        gList.push({
          floorIndex: index,
          lx,
          ly: -height * 0.06,
          lz,
          sx,
          sy: gH,
          sz,
          hideOnSelected: true,
        });
        gCols.push(new THREE.Color(glassShades[seed % glassShades.length]));
        seed += 1;
      }

      // Inner dark core backing (fills floor-to-slab solidly so overhangs cast crisp shadows)
      dList.push({
        floorIndex: index,
        lx: 0,
        ly: -height * 0.06,
        lz: 0,
        sx: gW - 0.06,
        sy: gH,
        sz: gD - 0.06,
        hideOnSelected: true,
      });

      // Signature dark charcoal cantilevered fascia soffit rim sitting flush under every slab
      if (!isPodium) {
        dList.push({
          floorIndex: index,
          lx: 0,
          ly: -height * 0.47,
          lz: 0,
          sx: width * 0.996,
          sy: 0.072,
          sz: depth * 0.996,
          hideOnSelected: true,
        });
      }

      // Signature horizontal brise-soleil louver blades on all long sides (opposite of Sora One!)
      if (!isPodium) {
        const louverRows = 2;
        for (let r = 0; r < louverRows; r++) {
          const ly = -gH * 0.22 + r * (gH * 0.44);
          // Front / Back horizontal blades
          lList.push(
            {
              floorIndex: index,
              lx: 0,
              ly,
              lz: depth / 2 + 0.025,
              sx: width - 0.16,
              sy: 0.028,
              sz: 0.12,
              hideOnSelected: true,
            },
            {
              floorIndex: index,
              lx: 0,
              ly,
              lz: -depth / 2 - 0.025,
              sx: width - 0.16,
              sy: 0.028,
              sz: 0.12,
              hideOnSelected: true,
            }
          );
          // Side horizontal blades
          lList.push(
            {
              floorIndex: index,
              lx: width / 2 + 0.025,
              ly,
              lz: 0,
              sx: 0.12,
              sy: 0.028,
              sz: depth - 0.16,
              hideOnSelected: true,
            },
            {
              floorIndex: index,
              lx: -width / 2 - 0.025,
              ly,
              lz: 0,
              sx: 0.12,
              sy: 0.028,
              sz: depth - 0.16,
              hideOnSelected: true,
            }
          );
        }

        // Sleek frosted glass terrace balustrades sitting flush on the top edge of cantilevered slabs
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

      // Ground anchor vertical fins & entrance canopy overhang
      if (isPodium) {
        dList.push({
          floorIndex: index,
          lx: 0,
          ly: height * 0.34,
          lz: depth / 2 + 0.45,
          sx: 2.5,
          sy: 0.075,
          sz: 0.9,
          hideOnSelected: true,
        });
        for (const cx of [-1.05, 1.05]) {
          dList.push({
            floorIndex: index,
            lx: cx,
            ly: -0.05,
            lz: depth / 2 + 0.72,
            sx: 0.065,
            sy: height * 0.88,
            sz: 0.065,
            hideOnSelected: true,
          });
        }
      }

      // Slender engineered pilotis supporting the deep West overhang (L2) down flush to y = 0
      if (index === 1) {
        dList.push(
          {
            floorIndex: index,
            lx: -width / 2 + 0.25,
            ly: -height * 1.04,
            lz: depth / 2 - 0.25,
            sx: 0.11,
            sy: 0.68,
            sz: 0.11,
            hideOnSelected: false,
          },
          {
            floorIndex: index,
            lx: -width / 2 + 0.25,
            ly: -height * 1.04,
            lz: -depth / 2 + 0.25,
            sx: 0.11,
            sy: 0.68,
            sz: 0.11,
            hideOnSelected: false,
          }
        );
      }

      // Dramatic cantilevered blade roof canopy anchored cleanly onto Crown (L9)
      if (isCrown) {
        lList.push({
          floorIndex: index,
          lx: -0.45,
          ly: height * 0.63,
          lz: 0,
          sx: width + 1.55,
          sy: 0.08,
          sz: depth + 0.55,
          hideOnSelected: true,
        });
        dList.push({
          floorIndex: index,
          lx: -0.45,
          ly: height * 0.58,
          lz: 0,
          sx: width + 1.5,
          sy: 0.04,
          sz: depth + 0.5,
          hideOnSelected: true,
        });
        for (const px of [-width / 2 + 0.22, width / 2 - 0.22]) {
          for (const pz of [-depth / 2 + 0.22, depth / 2 - 0.22]) {
            dList.push({
              floorIndex: index,
              lx: px,
              ly: height * 0.51,
              lz: pz,
              sx: 0.085,
              sy: 0.18,
              sz: 0.085,
              hideOnSelected: true,
            });
          }
        }
      }
    }

    // Quiet horizontal lines on background context buildings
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

    return {
      floorSpecs: specs,
      unitBoxGeo: box,
      unitEdgeGeo: edges,
      hatchTexture: createHatchTexture(),
      glazing: gList,
      glazingColors: gCols,
      darkTrims: dList,
      louvers: lList,
      rails: rList,
      trunkGeo: trunk,
      crownGeo: crown,
      bodyGeo: body,
      headGeo: head,
      ctxWindowGeo: winGeo,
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

  // Populate static entourage instances once
  useEffect(() => {
    if (treeTrunkRef.current && treeCrownRef.current) {
      for (let i = 0; i < TREES.length; i++) {
        const t = TREES[i];
        const trunkH = t.h * 0.48;
        _obj.position.set(t.x, trunkH / 2, t.z);
        _obj.rotation.set(0, t.rot, 0);
        _obj.scale.set(1, trunkH, 1);
        _obj.updateMatrix();
        treeTrunkRef.current.setMatrixAt(i, _obj.matrix);

        _obj.position.set(t.x, trunkH + t.r * 0.8, t.z);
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
        _obj.position.set(p.x, torsoH / 2, p.z);
        _obj.rotation.set(0, 0, 0);
        _obj.scale.set(1, torsoH, 1);
        _obj.updateMatrix();
        personBodyRef.current.setMatrixAt(i, _obj.matrix);

        _obj.position.set(p.x, torsoH + 0.028, p.z);
        _obj.scale.setScalar(1);
        _obj.updateMatrix();
        personHeadRef.current.setMatrixAt(i, _obj.matrix);
      }
      personBodyRef.current.instanceMatrix.needsUpdate = true;
      personHeadRef.current.instanceMatrix.needsUpdate = true;
    }
  }, []);

  useEffect(() => {
    return () => {
      unitBoxGeo.dispose();
      unitEdgeGeo.dispose();
      hatchTexture?.dispose();
      trunkGeo.dispose();
      crownGeo.dispose();
      bodyGeo.dispose();
      headGeo.dispose();
      ctxWindowGeo.dispose();
    };
  }, [unitBoxGeo, unitEdgeGeo, hatchTexture, trunkGeo, crownGeo, bodyGeo, headGeo, ctxWindowGeo]);

  useEffect(() => {
    invalidate();
  }, [
    isDetail,
    selectedFloorIndex,
    hoveredFloorIndex,
    selectedUnitId,
    hoveredUnitId,
    invalidate,
  ]);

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

      if (
        Math.abs(runtime.lift - targetLift) > 0.004 ||
        Math.abs(runtime.opacity - targetOpacity) > 0.006
      ) {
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
      // Thicker solid slab band (0.24) so every cantilevered bar seats cleanly on the level beneath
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
          isSelected
            ? "#EFEFEA"
            : isHovered && !isAbove
            ? "#CFCFC9"
            : spec.isPodium
            ? "#DADAD4"
            : lighting.massColor
        );
      }
      if (runtime.edgeMat) {
        runtime.edgeMat.opacity = isSelected ? 0.95 : isAbove ? 0.12 : isHovered ? 0.85 : 0.44;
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
        _obj.position.set(
          spec.offsetX + item.lx,
          centerYs[item.floorIndex] + item.ly,
          spec.offsetZ + item.lz
        );
        _obj.rotation.set(0, 0, 0);
        _obj.scale.set(item.sx, item.sy, item.sz);
        _obj.updateMatrix();
        mesh.setMatrixAt(i, _obj.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    };

    syncInstances(glazingRef.current, glazing);
    syncInstances(darkTrimRef.current, darkTrims);
    syncInstances(louverRef.current, louvers);
    syncInstances(railRef.current, rails);

    // Vertical structural core (stairs & elevator shaft) tying every shifted cantilevered bar together
    if (coreGroupRef.current && coreMainRef.current) {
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
      {/* Floor slabs + full-story invisible pick proxies */}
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
                color={lighting.massColor}
                roughness={0.86}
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
                opacity={0.44}
              />
            </lineSegments>
          </group>
        );
      })}

      {/* Bold vertical structural core (stairs & elevator shaft) anchoring all shifted bars */}
      <group ref={coreGroupRef} name="cantilever-structural-core">
        <mesh ref={coreMainRef} geometry={unitBoxGeo} scale={[1.38, 1, 1.32]} castShadow receiveShadow>
          <meshStandardMaterial color={lighting.coreColor} roughness={0.86} metalness={0.04} />
        </mesh>
        {/* Recessed crisp vertical reveal/shaft edge framing */}
        <lineSegments geometry={unitEdgeGeo} scale={[1.38, 1, 1.32]}>
          <lineBasicMaterial color="#0D0D0C" transparent opacity={0.62} />
        </lineSegments>
        {/* Secondary stair-tower concrete fin visibly stitching the front-west junction */}
        <mesh geometry={unitBoxGeo} position={[-0.74, 0, 0.25]} scale={[0.24, 1, 1.05]} castShadow receiveShadow>
          <meshStandardMaterial color="#4D4D49" roughness={0.84} metalness={0} />
        </mesh>
        <lineSegments geometry={unitEdgeGeo} position={[-0.74, 0, 0.25]} scale={[0.24, 1, 1.05]}>
          <lineBasicMaterial color="#0D0D0C" transparent opacity={0.5} />
        </lineSegments>
      </group>

      {/* Instanced glazing, dark charcoal fascia/pilotis, horizontal louvers & balustrades */}
      <instancedMesh
        ref={glazingRef}
        args={[unitBoxGeo, undefined, glazing.length]}
        frustumCulled={false}
        raycast={() => null}
      >
        <meshStandardMaterial
          color="#FFFFFF"
          roughness={0.18}
          metalness={0.34}
          envMapIntensity={1.45}
        />
      </instancedMesh>

      <instancedMesh
        ref={darkTrimRef}
        args={[unitBoxGeo, undefined, darkTrims.length]}
        castShadow
        receiveShadow
        frustumCulled={false}
        raycast={() => null}
      >
        <meshStandardMaterial color="#262623" roughness={0.62} metalness={0.28} />
      </instancedMesh>

      <instancedMesh
        ref={louverRef}
        args={[unitBoxGeo, undefined, louvers.length]}
        castShadow
        receiveShadow
        frustumCulled={false}
        raycast={() => null}
      >
        <meshStandardMaterial color="#ECECE7" roughness={0.82} metalness={0.05} />
      </instancedMesh>

      <instancedMesh
        ref={railRef}
        args={[unitBoxGeo, undefined, rails.length]}
        frustumCulled={false}
        raycast={() => null}
      >
        <meshStandardMaterial
          color="#C9CCCF"
          roughness={0.22}
          metalness={0.18}
          transparent
          opacity={0.62}
        />
      </instancedMesh>

      {/* Interactive 3D unit blocks on the selected floor slice */}
      {activeFloorSpec && (
        <group
          name="cantilever-active-units"
          position={[activeFloorSpec.offsetX, activeFloorTopY + 0.015, activeFloorSpec.offsetZ]}
        >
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
                  <mesh
                    geometry={unitBoxGeo}
                    position={[0, -0.01, 0]}
                    scale={[
                      unit.slot.w + (isSelected ? 0.09 : 0.05),
                      volH + (isSelected ? 0.06 : 0.03),
                      unit.slot.d + (isSelected ? 0.09 : 0.05),
                    ]}
                  >
                    <meshBasicMaterial color="#0A0A0A" side={THREE.BackSide} />
                  </mesh>
                )}
                {isSelected && (
                  <mesh
                    geometry={unitBoxGeo}
                    position={[0, -liftY - volH / 2 + 0.015, 0]}
                    scale={[unit.slot.w + 0.06, 0.03, unit.slot.d + 0.06]}
                  >
                    <meshBasicMaterial color="#0A0A0A" />
                  </mesh>
                )}
                <group scale={[unit.slot.w, volH, unit.slot.d]}>
                  <mesh
                    geometry={unitBoxGeo}
                    castShadow={!isSold || active}
                    receiveShadow
                    onPointerDown={(e) => {
                      pointerDownRef.current = { x: e.clientX, y: e.clientY, t: e.timeStamp };
                    }}
                    onPointerUp={(e) => {
                      if (!isTapGesture(pointerDownRef.current, e)) return;
                      e.stopPropagation();
                      selectUnit(unit.id, true);
                    }}
                    onPointerOver={(e) => {
                      e.stopPropagation();
                      setHoveredUnit(unit.id);
                      setHoveredFloor(activeFloorSpec.index);
                    }}
                    onPointerOut={() => {
                      if (hoveredUnitId === unit.id) setHoveredUnit(null);
                    }}
                  >
                    <meshStandardMaterial
                      color={color}
                      map={useHatch || undefined}
                      roughness={isSold ? 0.92 : 0.72}
                      metalness={0}
                      transparent={isSold}
                      opacity={isSold ? (active ? 0.55 : 0.24) : 1}
                    />
                  </mesh>
                  <lineSegments geometry={unitEdgeGeo}>
                    <lineBasicMaterial
                      color="#0A0A0A"
                      transparent
                      opacity={active ? 1 : isSold ? 0.42 : 0.92}
                    />
                  </lineSegments>
                </group>
              </group>
            );
          })}
        </group>
      )}

      {/* Quiet low-rise ridge context + hairline window lines */}
      {contextMasses.map((ctx, idx) => (
        <group key={`c-ctx-${idx}`} position={ctx.position} scale={ctx.size}>
          <mesh geometry={unitBoxGeo} receiveShadow>
            <meshStandardMaterial color="#D6D6D0" roughness={0.98} metalness={0} />
          </mesh>
          <lineSegments geometry={unitEdgeGeo}>
            <lineBasicMaterial color={lighting.edgeColor} transparent opacity={0.09} />
          </lineSegments>
        </group>
      ))}
      <lineSegments geometry={ctxWindowGeo}>
        <lineBasicMaterial color="#9E9E98" transparent opacity={0.24} />
      </lineSegments>

      {/* Instanced abstract trees & scale figures */}
      <instancedMesh
        ref={treeTrunkRef}
        args={[trunkGeo, undefined, TREES.length]}
        castShadow
        receiveShadow
        raycast={() => null}
      >
        <meshStandardMaterial color="#4A4A46" roughness={0.92} metalness={0} />
      </instancedMesh>
      <instancedMesh
        ref={treeCrownRef}
        args={[crownGeo, undefined, TREES.length]}
        castShadow
        receiveShadow
        raycast={() => null}
      >
        <meshStandardMaterial color="#C8C8C2" roughness={0.94} metalness={0} />
      </instancedMesh>
      <instancedMesh
        ref={personBodyRef}
        args={[bodyGeo, undefined, PEOPLE.length]}
        castShadow
        raycast={() => null}
      >
        <meshStandardMaterial color="#242422" roughness={0.85} metalness={0} />
      </instancedMesh>
      <instancedMesh
        ref={personHeadRef}
        args={[headGeo, undefined, PEOPLE.length]}
        castShadow
        raycast={() => null}
      >
        <meshStandardMaterial color="#242422" roughness={0.85} metalness={0} />
      </instancedMesh>
    </group>
  );
}
