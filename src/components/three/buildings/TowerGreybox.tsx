"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { towerProject } from "@/data/projects/tower";
import { scrollState } from "@/lib/scrollRef";
import { useSceneStore } from "@/store/useSceneStore";
import type { Floor, UnitStatus } from "@/data/types";

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function addRect(out: number[], x: number, z: number, w: number, d: number, y: number): void {
  const hw = w / 2;
  const hd = d / 2;
  const x0 = x - hw;
  const x1 = x + hw;
  const z0 = z - hd;
  const z1 = z + hd;

  out.push(
    x0, y, z0, x1, y, z0,
    x1, y, z0, x1, y, z1,
    x1, y, z1, x0, y, z1,
    x0, y, z1, x0, y, z0
  );
}

function addLine(out: number[], x0: number, z0: number, x1: number, z1: number, y: number): void {
  out.push(x0, y, z0, x1, y, z1);
}

/** Creates a crisp monochrome diagonal hatch texture for Reserved 3D unit blocks. */
function createHatchTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = "#EDEDEA";
  ctx.fillRect(0, 0, 64, 64);

  ctx.strokeStyle = "#1F1F1D";
  ctx.lineWidth = 4;
  for (let i = -64; i <= 128; i += 16) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i - 64, 64);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface FloorSpec {
  floor: Floor;
  index: number;
  levelLabel: string;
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

interface PointerDownMeta {
  x: number;
  y: number;
  t: number;
}

const TAP_MAX_DIST_PX = 6;
const TAP_MAX_DURATION_MS = 300;

function isTapGesture(down: PointerDownMeta | null, e: ThreeEvent<PointerEvent>): boolean {
  if (!down) return false;
  const dist = Math.hypot(e.clientX - down.x, e.clientY - down.y);
  const elapsed = e.timeStamp - down.t;
  return dist < TAP_MAX_DIST_PX && elapsed < TAP_MAX_DURATION_MS;
}

function getUnitColor(status: UnitStatus, active: boolean): string {
  if (active) return "#0A0A0A";
  if (status === "Available") return "#2B2B29";
  if (status === "Reserved") return "#FFFFFF";
  return "#E5E5E0";
}

/**
 * Greybox Tower template shared across Home (scroll floorplan→tower) and
 * Project Details (orbitable tower with cutaway slice and interactive unit volumes).
 */
export function TowerGreybox() {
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

  const floorPlanMatRef = useRef<THREE.LineBasicMaterial | null>(null);
  const floorPlanAccentMatRef = useRef<THREE.LineBasicMaterial | null>(null);
  const coreMeshRef = useRef<THREE.Mesh | null>(null);
  const contextRefs = useRef<Array<THREE.Group | null>>([]);
  const floorRefs = useRef<FloorRuntime[]>([]);
  const pointerDownRef = useRef<PointerDownMeta | null>(null);

  const { lighting, floors, contextMasses } = towerProject;
  const isDetail = routeMode === "project-detail";

  // Pre-compute cumulative floor elevations and shared unit geometries
  const { floorSpecs, unitBoxGeo, unitEdgeGeo, planGeo, planAccentGeo, hatchTexture } =
    useMemo(() => {
      let cursorY = 0;
      const specs: FloorSpec[] = [];
      for (const f of floors) {
        specs.push({
          floor: f,
          index: f.index,
          levelLabel: f.levelLabel,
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

      const box = new THREE.BoxGeometry(1, 1, 1);
      const edges = new THREE.EdgesGeometry(box);

      const pLines: number[] = [];
      const aLines: number[] = [];
      const y = 0.014;
      const ya = 0.018;

      addRect(pLines, 0, 0, 6.2, 5.2, y);
      addRect(pLines, 0, 0, 5.3, 4.4, y);
      addLine(pLines, -5.0, 0, 5.0, 0, y);
      addLine(pLines, 0, -4.4, 0, 4.4, y);
      for (let t = -3; t <= 3; t += 1) {
        addLine(pLines, t * 1.1, -2.75, t * 1.1, -2.6, y);
        addLine(pLines, t * 1.1, 2.6, t * 1.1, 2.75, y);
      }
      for (const ctx of contextMasses) {
        addRect(pLines, ctx.position[0], ctx.position[2], ctx.size[0], ctx.size[2], y);
      }

      addRect(aLines, 0, 0, 4.4, 3.6, ya);
      addRect(aLines, 0, 0, 3.1, 2.6, ya);
      addRect(aLines, 0.1, 0, 2.8, 2.35, ya);
      addRect(aLines, 0.15, -0.05, 2.45, 2.1, ya);
      addLine(aLines, -1.55, 0, 1.55, 0, ya);
      addLine(aLines, 0, -1.3, 0, 1.3, ya);

      addRect(aLines, 0.05, -0.02, 0.72, 0.64, ya);
      addLine(aLines, -0.31, -0.34, 0.41, 0.3, ya);
      addLine(aLines, -0.31, 0.3, 0.41, -0.34, ya);

      addLine(aLines, -0.9, 1.8, -0.9, 2.35, ya);
      addLine(aLines, 0.9, 1.8, 0.9, 2.35, ya);
      addLine(aLines, -0.9, 2.35, 0.9, 2.35, ya);

      addLine(pLines, -0.9, -1.3, -0.9, 1.3, y);
      addLine(pLines, 0.9, -1.3, 0.9, 1.3, y);
      addLine(pLines, -1.55, -0.68, 1.55, -0.68, y);
      addLine(pLines, -1.55, 0.68, 1.55, 0.68, y);

      const pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute("position", new THREE.Float32BufferAttribute(pLines, 3));

      const paGeo = new THREE.BufferGeometry();
      paGeo.setAttribute("position", new THREE.Float32BufferAttribute(aLines, 3));

      return {
        floorSpecs: specs,
        unitBoxGeo: box,
        unitEdgeGeo: edges,
        planGeo: pGeo,
        planAccentGeo: paGeo,
        hatchTexture: createHatchTexture(),
      };
    }, [floors, contextMasses]);

  useEffect(() => {
    return () => {
      unitBoxGeo.dispose();
      unitEdgeGeo.dispose();
      planGeo.dispose();
      planAccentGeo.dispose();
      hatchTexture?.dispose();
    };
  }, [unitBoxGeo, unitEdgeGeo, planGeo, planAccentGeo, hatchTexture]);

  // Wake demand loop whenever interactive selection/route state changes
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

  // Update pointer cursor cleanly on desktop hover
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

  // Animate extrusion (Home) or cutaway slice (Project Details) inside frameloop="demand"
  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const p = isDetail ? 1 : scrollState.smoothProgress;
    let needsMoreFrames = false;

    // 1. 2D floorplan lines
    const planFade = isDetail ? 0.35 : 1 - smoothstep(0.1, 0.5, p) * 0.58;
    if (floorPlanMatRef.current) {
      floorPlanMatRef.current.opacity = 0.24 * planFade;
    }
    if (floorPlanAccentMatRef.current) {
      floorPlanAccentMatRef.current.opacity = 0.88 * planFade;
    }

    // 2. Floor slabs (Home extrusion vs Detail cutaway slice)
    let maxVisibleTop = 0;
    const count = floorSpecs.length;

    for (let i = 0; i < count; i++) {
      const runtime = floorRefs.current[i];
      if (!runtime || !runtime.group) continue;
      const spec = floorSpecs[i];

      if (!isDetail) {
        const t = i / Math.max(1, count - 1);
        const start = 0.09 + t * 0.28;
        const end = start + 0.14;
        const localP = smoothstep(start, end, p);

        if (localP <= 0.003) {
          runtime.group.visible = false;
          continue;
        }

        runtime.group.visible = true;
        const slabHeight = spec.height * 0.88 * localP;
        const liftOffset = (1 - localP) * -0.18;
        const centerY = spec.baseY + slabHeight / 2 + liftOffset;
        runtime.group.position.set(spec.offsetX, centerY, spec.offsetZ);
        runtime.group.scale.set(spec.width, Math.max(0.002, slabHeight), spec.depth);
        runtime.lift = 0;
        runtime.opacity = 1;

        if (runtime.meshMat) {
          runtime.meshMat.transparent = false;
          runtime.meshMat.opacity = 1;
          runtime.meshMat.depthWrite = true;
          runtime.meshMat.color.set(
            spec.isPodium ? "#DADAD4" : spec.isCrown ? "#F1F1EE" : lighting.massColor
          );
        }
        if (runtime.edgeMat) {
          runtime.edgeMat.opacity = 0.5;
        }

        const floorTop = centerY + slabHeight / 2;
        if (floorTop > maxVisibleTop) maxVisibleTop = floorTop;
        continue;
      }

      // Project Details mode: all floors built; floors above selected floor lift & ghost
      runtime.group.visible = true;
      const isSelected = selectedFloorIndex === i;
      const isHovered = hoveredFloorIndex === i;
      const isAbove = selectedFloorIndex !== null && i > selectedFloorIndex;
      const isBelow = selectedFloorIndex !== null && i < selectedFloorIndex;

      const targetLift = isAbove ? 1.85 + (i - selectedFloorIndex) * 0.08 : 0;
      const targetOpacity = isAbove ? 0.13 : isBelow ? 0.72 : 1;

      if (reducedMotion) {
        runtime.lift = targetLift;
        runtime.opacity = targetOpacity;
      } else {
        runtime.lift = THREE.MathUtils.damp(runtime.lift, targetLift, 9, delta);
        runtime.opacity = THREE.MathUtils.damp(runtime.opacity, targetOpacity, 10, delta);
      }

      if (
        Math.abs(runtime.lift - targetLift) > 0.004 ||
        Math.abs(runtime.opacity - targetOpacity) > 0.006
      ) {
        needsMoreFrames = true;
      }

      const slabHeight = isSelected ? spec.height * 0.62 : spec.height * 0.88;
      const centerY = spec.baseY + slabHeight / 2 + runtime.lift;
      runtime.group.position.set(spec.offsetX, centerY, spec.offsetZ);
      runtime.group.scale.set(spec.width, slabHeight, spec.depth);

      if (runtime.meshMat) {
        const shouldTransparent = runtime.opacity < 0.99;
        runtime.meshMat.transparent = shouldTransparent;
        runtime.meshMat.opacity = runtime.opacity;
        runtime.meshMat.depthWrite = !isAbove;
        if (isSelected) {
          runtime.meshMat.color.set("#FFFFFF");
        } else if (isHovered && !isAbove) {
          runtime.meshMat.color.set("#CECEC8");
        } else {
          runtime.meshMat.color.set(
            spec.isPodium ? "#DADAD4" : spec.isCrown ? "#F1F1EE" : lighting.massColor
          );
        }
      }

      if (runtime.edgeMat) {
        runtime.edgeMat.opacity = isSelected
          ? 0.95
          : isAbove
          ? 0.16
          : isHovered
          ? 0.85
          : 0.48;
      }

      if (!isAbove) {
        const floorTop = centerY + slabHeight / 2;
        if (floorTop > maxVisibleTop) maxVisibleTop = floorTop;
      }
    }

    // 3. Structural core (dark architectural grey, tucked neatly inside visible floors)
    if (coreMeshRef.current) {
      const coreH =
        isDetail && selectedFloorIndex !== null
          ? Math.max(0, maxVisibleTop - 0.04)
          : Math.max(0, maxVisibleTop - 0.08);
      coreMeshRef.current.visible = coreH > 0.02;
      coreMeshRef.current.scale.set(0.72, Math.max(0.002, coreH), 0.64);
      coreMeshRef.current.position.set(0.05, coreH / 2, -0.02);
    }

    // 4. Context massing blocks
    for (let i = 0; i < contextMasses.length; i++) {
      const grp = contextRefs.current[i];
      if (!grp) continue;
      const ctx = contextMasses[i];
      const localP = isDetail ? 1 : smoothstep(0.52 + i * 0.035, 0.7 + i * 0.035, p);
      if (localP <= 0.003) {
        grp.visible = false;
        continue;
      }
      grp.visible = true;
      const h = ctx.size[1] * localP;
      grp.position.set(ctx.position[0], h / 2, ctx.position[2]);
      grp.scale.set(ctx.size[0], Math.max(0.002, h), ctx.size[2]);
    }

    if (needsMoreFrames) {
      state.invalidate();
    }
  });

  const handleFloorPointerDown = (e: ThreeEvent<PointerEvent>) => {
    if (!isDetail) return;
    pointerDownRef.current = { x: e.clientX, y: e.clientY, t: e.timeStamp };
  };

  const handleFloorPointerUp = (floorIndex: number, isAbove: boolean) => (e: ThreeEvent<PointerEvent>) => {
    if (!isDetail || isAbove) return;
    if (!isTapGesture(pointerDownRef.current, e)) return;
    e.stopPropagation();
    selectFloor(selectedFloorIndex === floorIndex ? null : floorIndex);
  };

  const activeFloorSpec =
    isDetail && selectedFloorIndex !== null ? floorSpecs[selectedFloorIndex] : null;
  const activeFloorTopY = activeFloorSpec
    ? activeFloorSpec.baseY + activeFloorSpec.height * 0.62
    : 0;

  return (
    <group name="sora-one-tower">
      {/* Grounded 2D floorplan drawing */}
      <lineSegments geometry={planGeo}>
        <lineBasicMaterial
          ref={floorPlanMatRef}
          color={lighting.edgeColor}
          transparent
          opacity={0.24}
        />
      </lineSegments>
      <lineSegments geometry={planAccentGeo}>
        <lineBasicMaterial
          ref={floorPlanAccentMatRef}
          color={lighting.edgeColor}
          transparent
          opacity={0.88}
        />
      </lineSegments>

      {/* Structural core (dark architectural grey, synced to visible floor height) */}
      <mesh ref={coreMeshRef} geometry={unitBoxGeo} castShadow receiveShadow visible={false}>
        <meshStandardMaterial color={lighting.coreColor} roughness={0.86} metalness={0} />
      </mesh>

      {/* Interactive floor slabs + crisp edge lines */}
      {floorSpecs.map((spec, idx) => {
        const isAbove =
          isDetail && selectedFloorIndex !== null && idx > selectedFloorIndex;
        return (
          <group
            key={spec.levelLabel}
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
            visible={isDetail}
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
                if (!isDetail) return;
                if (hoveredFloorIndex === idx) setHoveredFloor(null);
              }}
            >
              <meshStandardMaterial
                ref={(mat) => {
                  if (floorRefs.current[idx]) floorRefs.current[idx].meshMat = mat;
                }}
                color={
                  spec.isPodium
                    ? "#DADAD4"
                    : spec.isCrown
                    ? "#F1F1EE"
                    : lighting.massColor
                }
                roughness={spec.isCrown ? 0.65 : 0.88}
                metalness={0}
              />
            </mesh>
            <lineSegments geometry={unitEdgeGeo}>
              <lineBasicMaterial
                ref={(mat) => {
                  if (floorRefs.current[idx]) floorRefs.current[idx].edgeMat = mat;
                }}
                color={lighting.edgeColor}
                transparent
                opacity={0.5}
              />
            </lineSegments>
          </group>
        );
      })}

      {/* Interactive 3D unit massing blocks sitting atop the selected floor slice */}
      {activeFloorSpec && (
        <group
          name="active-floor-units"
          position={[activeFloorSpec.offsetX, activeFloorTopY + 0.015, activeFloorSpec.offsetZ]}
        >
          {activeFloorSpec.floor.units.map((unit) => {
            const isSelected = selectedUnitId === unit.id;
            const isHovered = hoveredUnitId === unit.id;
            const active = isSelected || isHovered;
            const volH = active ? 0.34 : 0.24;
            const color = getUnitColor(unit.status, active);
            const useHatch = unit.status === "Reserved" && !active && hatchTexture;
            const isSold = unit.status === "Sold" && !active;

            return (
              <group
                key={unit.id}
                position={[unit.slot.x, volH / 2, unit.slot.z]}
                scale={[unit.slot.w, volH, unit.slot.d]}
              >
                <mesh
                  geometry={unitBoxGeo}
                  castShadow={!isSold}
                  receiveShadow
                  onPointerDown={(e) => {
                    pointerDownRef.current = {
                      x: e.clientX,
                      y: e.clientY,
                      t: e.timeStamp,
                    };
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
                    roughness={active ? 0.55 : 0.85}
                    metalness={0}
                    transparent={isSold}
                    opacity={isSold ? 0.38 : 1}
                  />
                </mesh>
                <lineSegments geometry={unitEdgeGeo}>
                  <lineBasicMaterial
                    color={active ? "#000000" : "#141414"}
                    transparent
                    opacity={active ? 1 : 0.72}
                  />
                </lineSegments>
              </group>
            );
          })}
        </group>
      )}

      {/* Urban context greybox blocks */}
      {contextMasses.map((ctx, idx) => (
        <group
          key={`ctx-${idx}`}
          ref={(el) => {
            contextRefs.current[idx] = el;
          }}
          visible={isDetail}
        >
          <mesh geometry={unitBoxGeo} castShadow receiveShadow>
            <meshStandardMaterial color="#DFDFDA" roughness={0.95} metalness={0} />
          </mesh>
          <lineSegments geometry={unitEdgeGeo}>
            <lineBasicMaterial color={lighting.edgeColor} transparent opacity={0.18} />
          </lineSegments>
        </group>
      ))}
    </group>
  );
}
