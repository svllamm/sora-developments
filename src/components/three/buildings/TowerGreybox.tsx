"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { towerProject } from "@/data/projects/tower";
import { scrollState } from "@/lib/scrollRef";
import { isSoraGoldenMode } from "@/lib/themeScope";
import { useSceneStore } from "@/store/useSceneStore";
import type { Floor, UnitStatus } from "@/data/types";
import {
  TowerFacadeDetails,
  type FacadeFloorState,
} from "./TowerFacadeDetails";
import { ScaleEntourage } from "../ScaleEntourage";
import { SoraOneStreetscape } from "../SoraOneStreetscape";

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

/** Creates a crisp plum-on-cream diagonal hatch texture matching the UI Reserved swatch. */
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

function getUnitColor(status: UnitStatus): string {
  // Matches panel swatches one-to-one:
  // Available = solid cream, Reserved = cream + bold plum hatch map, Sold = translucent
  if (status === "Available") return "#F5EBE1";
  if (status === "Reserved") return "#F5EBE1";
  return "#CBB8AC";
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
  const contactPlanCompleted = useSceneStore((s) => s.contactPlanCompleted);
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
  const floorStatesRef = useRef<FacadeFloorState[]>([]);
  const pointerDownRef = useRef<PointerDownMeta | null>(null);
  const contactDrawRef = useRef(0.42);

  const { lighting, floors, contextMasses } = towerProject;
  const isDetail = routeMode === "project-detail";
  const isProjects = routeMode === "projects";
  const isAbout = routeMode === "about";
  const isContact = routeMode === "contact";
  const isHome = routeMode === "home";
  const isDuskBlueprint = isHome || isContact || isAbout;
  const activeProjectSlug = useSceneStore((s) => s.activeProjectSlug);
  const goldenMode = isSoraGoldenMode(routeMode, activeProjectSlug);
  const slabColor = "#CBB9AE";
  const podiumColor = "#BCA79C";
  const edgeHex = isDuskBlueprint ? "#F0A875" : "#32212F";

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
    if (isContact && !contactPlanCompleted) {
      contactDrawRef.current = 0.42;
    }
    invalidate();
  }, [
    routeMode,
    isContact,
    contactPlanCompleted,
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

  // Animate extrusion (Home), showcase (Projects), exploded study (About),
  // blueprint reveal (Contact), or cutaway slice (Project Details)
  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const p = isDetail || isProjects ? 1 : scrollState.smoothProgress;
    let needsMoreFrames = false;

    // 1. 2D floorplan lines & progressive draw-in on Contact submission
    const totalPlanVerts = planGeo.getAttribute("position").count;
    const totalAccentVerts = planAccentGeo.getAttribute("position").count;

    if (isContact) {
      const targetDraw = contactPlanCompleted ? 1 : 0.42;
      if (reducedMotion) {
        contactDrawRef.current = targetDraw;
      } else {
        contactDrawRef.current = THREE.MathUtils.damp(
          contactDrawRef.current,
          targetDraw,
          5.2,
          delta
        );
      }
      if (Math.abs(contactDrawRef.current - targetDraw) > 0.002) {
        needsMoreFrames = true;
      } else {
        contactDrawRef.current = targetDraw;
      }

      // Snap draw count to even line-segment pairs
      const pCount = Math.floor((totalPlanVerts * contactDrawRef.current) / 2) * 2;
      const aCount = Math.floor((totalAccentVerts * contactDrawRef.current) / 2) * 2;
      planGeo.setDrawRange(0, pCount);
      planAccentGeo.setDrawRange(0, aCount);
    } else {
      planGeo.setDrawRange(0, totalPlanVerts);
      planAccentGeo.setDrawRange(0, totalAccentVerts);
    }

    const planFade = isContact
      ? 1
      : isAbout
      ? 0.55
      : isDetail || isProjects
      ? 0.35
      : p < 0.08
      ? 0
      : p < 0.21
      ? smoothstep(0.08, 0.2, p)
      : 1 - smoothstep(0.32, 0.56, p) * 0.68;
    if (floorPlanMatRef.current) {
      floorPlanMatRef.current.opacity = (isHome ? 0.42 : isContact ? 0.38 : 0.24) * planFade;
    }
    if (floorPlanAccentMatRef.current) {
      floorPlanAccentMatRef.current.opacity = (isHome ? 0.98 : isContact ? 0.96 : 0.88) * planFade;
    }

    // 2. Floor slabs per route mode
    let maxVisibleTop = 0;
    let extrudeCursorY = 0;
    const count = floorSpecs.length;

    for (let i = 0; i < count; i++) {
      const runtime = floorRefs.current[i];
      if (!runtime || !runtime.group) continue;
      const spec = floorSpecs[i];

      if (isContact) {
        runtime.group.visible = false;
        floorStatesRef.current[i] = {
          visible: false,
          centerY: spec.baseY,
          slabHeight: 0,
          scaleYRatio: 0,
          isSelected: false,
        };
        continue;
      }

      if (isAbout) {
        // Quiet exploded architectural massing study (wireframe-forward, no facade clutter)
        runtime.group.visible = true;
        const spreadY = spec.baseY + i * 0.22;
        const slabH = spec.height * 0.34;
        runtime.group.position.set(spec.offsetX, spreadY + slabH / 2, spec.offsetZ);
        runtime.group.scale.set(spec.width, slabH, spec.depth);
        runtime.lift = 0;
        runtime.opacity = 0.28;

        floorStatesRef.current[i] = {
          visible: false,
          centerY: spreadY,
          slabHeight: 0,
          scaleYRatio: 0,
          isSelected: false,
        };

        if (runtime.meshMat) {
          runtime.meshMat.transparent = true;
          runtime.meshMat.opacity = 0.22;
          runtime.meshMat.depthWrite = false;
          runtime.meshMat.color.set("#EFEFEA");
        }
        if (runtime.edgeMat) {
          runtime.edgeMat.opacity = 0.45;
        }
        continue;
      }

      if (!isDetail && !isProjects) {
        // Continuous scroll-linked choreography (zero pop/jump!):
        // - 0.00..0.05: full lit Hero tower
        // - 0.05..0.21: smooth top-down telescoping retraction into the glowing apricot plan
        // - 0.21..0.29: pure glowing floorplan
        // - 0.29..0.62: smooth bottom-up flush-stacked extrusion into Extrude / Context / Horizon
        const t = i / Math.max(1, count - 1);
        let localP: number;
        if (p <= 0.05) {
          localP = 1;
        } else if (p < 0.21) {
          const rev = 1 - t;
          const rStart = 0.05 + rev * 0.085;
          const rEnd = rStart + 0.075;
          localP = 1 - smoothstep(rStart, rEnd, p);
        } else if (p < 0.29) {
          localP = 0;
        } else {
          const start = 0.3 + t * 0.28;
          const end = start + 0.12;
          localP = smoothstep(start, end, p);
        }

        if (localP <= 0.003) {
          runtime.group.visible = false;
          floorStatesRef.current[i] = {
            visible: false,
            centerY: extrudeCursorY,
            slabHeight: 0,
            scaleYRatio: 0,
            isSelected: false,
          };
          continue;
        }

        // Stack every rising floor flush on the floor below — zero floating plates or gaps
        runtime.group.visible = true;
        const floorBaseY = extrudeCursorY;
        const fullStoryH = spec.height * localP;
        const slabBandH = Math.min(fullStoryH, spec.height * 0.17);
        const storyCenterY = floorBaseY + fullStoryH / 2;
        const slabCenterY = floorBaseY + fullStoryH - slabBandH / 2;
        extrudeCursorY += fullStoryH;

        runtime.group.position.set(spec.offsetX, slabCenterY, spec.offsetZ);
        runtime.group.scale.set(spec.width, Math.max(0.002, slabBandH), spec.depth);
        runtime.lift = 0;
        runtime.opacity = 1;

        floorStatesRef.current[i] = {
          visible: true,
          centerY: storyCenterY,
          slabHeight: fullStoryH,
          scaleYRatio: localP,
          isSelected: false,
        };

        if (runtime.meshMat) {
          runtime.meshMat.transparent = false;
          runtime.meshMat.opacity = 1;
          runtime.meshMat.depthWrite = true;
          runtime.meshMat.color.set(
            spec.isPodium ? podiumColor : spec.isCrown ? (goldenMode ? "#F4E8DC" : "#F3F3F0") : slabColor
          );
        }
        if (runtime.edgeMat) {
          runtime.edgeMat.opacity = 0.42;
        }

        const floorTop = floorBaseY + fullStoryH;
        if (floorTop > maxVisibleTop) maxVisibleTop = floorTop;
        continue;
      }

      // Project Details mode: floors above the selected floor lift briefly and fade completely out of frame
      const isSelected = selectedFloorIndex === i;
      const isHovered = hoveredFloorIndex === i;
      const isAbove = selectedFloorIndex !== null && i > selectedFloorIndex;
      const isBelow = selectedFloorIndex !== null && i < selectedFloorIndex;

      const targetLift = isAbove ? 2.4 + (i - selectedFloorIndex) * 0.14 : 0;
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

      // Hide floors above selected floor once nearly faded so nothing clutters the frame
      if (isAbove && runtime.opacity < 0.025) {
        runtime.group.visible = false;
        floorStatesRef.current[i] = {
          visible: false,
          centerY: spec.baseY,
          slabHeight: 0,
          scaleYRatio: 0,
          isSelected: false,
        };
        continue;
      }
      runtime.group.visible = true;

      // Full-height slab when selected (clean white cutaway platform); crisp spandrel band otherwise
      const slabHeight = isSelected ? spec.height * 0.62 : spec.height * 0.17;
      const storyCenterY = spec.baseY + spec.height / 2 + runtime.lift;
      const centerY = isSelected
        ? spec.baseY + slabHeight / 2 + runtime.lift
        : spec.baseY + spec.height - slabHeight / 2 + runtime.lift;

      runtime.group.position.set(spec.offsetX, centerY, spec.offsetZ);
      runtime.group.scale.set(spec.width, slabHeight, spec.depth);

      floorStatesRef.current[i] = {
        visible: !isAbove,
        centerY: storyCenterY,
        slabHeight: spec.height,
        scaleYRatio: 1,
        isSelected,
      };

      if (runtime.meshMat) {
        const shouldTransparent = runtime.opacity < 0.99;
        runtime.meshMat.transparent = shouldTransparent;
        runtime.meshMat.opacity = runtime.opacity;
        runtime.meshMat.depthWrite = !isAbove;
        if (isSelected) {
          runtime.meshMat.color.set(goldenMode ? "#F4E8DC" : "#EFEFEA");
        } else if (isHovered && !isAbove) {
          runtime.meshMat.color.set(goldenMode ? "#E3C8B2" : "#CFCFC9");
        } else {
          runtime.meshMat.color.set(
            spec.isPodium ? podiumColor : spec.isCrown ? (goldenMode ? "#F4E8DC" : "#F3F3F0") : slabColor
          );
        }
      }

      if (runtime.edgeMat) {
        runtime.edgeMat.opacity = isSelected
          ? 0.95
          : isAbove
          ? runtime.opacity * 0.25
          : isHovered
          ? 0.85
          : 0.36;
      }

      if (!isAbove) {
        const floorTop = isSelected ? centerY + slabHeight / 2 : spec.baseY + spec.height;
        if (floorTop > maxVisibleTop) maxVisibleTop = floorTop;
      }
    }

    // 3. Structural core (hidden on Contact & About exploded study)
    if (coreMeshRef.current) {
      if (isContact || isAbout) {
        coreMeshRef.current.visible = false;
      } else {
        const coreH =
          isDetail && selectedFloorIndex !== null
            ? Math.max(0, maxVisibleTop - 0.04)
            : Math.max(0, maxVisibleTop - 0.08);
        coreMeshRef.current.visible = coreH > 0.02;
        coreMeshRef.current.scale.set(0.72, Math.max(0.002, coreH), 0.64);
        coreMeshRef.current.position.set(0.05, coreH / 2, -0.02);
      }
    }

    // 4. Context massing blocks
    for (let i = 0; i < contextMasses.length; i++) {
      const grp = contextRefs.current[i];
      if (!grp) continue;
      if (isContact || isAbout) {
        grp.visible = false;
        continue;
      }
      const ctx = contextMasses[i];
      const localP =
        isDetail || isProjects
          ? 1
          : p < 0.21
          ? 1 - smoothstep(0.05 + i * 0.012, 0.16 + i * 0.012, p)
          : p < 0.54
          ? 0
          : smoothstep(0.58 + i * 0.03, 0.76 + i * 0.03, p);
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
      {/* Grounded 2D floorplan drawing (glowing apricot on dark #1C121B) */}
      <lineSegments geometry={planGeo}>
        <lineBasicMaterial
          ref={floorPlanMatRef}
          color="#F0A875"
          transparent
          opacity={isDuskBlueprint ? 0.44 : 0.28}
        />
      </lineSegments>
      <lineSegments geometry={planAccentGeo}>
        <lineBasicMaterial
          ref={floorPlanAccentMatRef}
          color="#F6B98D"
          transparent
          opacity={isDuskBlueprint ? 0.98 : 0.88}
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
                    ? "#E0E0DA"
                    : spec.isCrown
                    ? "#F3F3F0"
                    : "#ECECE7"
                }
                roughness={spec.isCrown ? 0.65 : 0.86}
                metalness={0}
              />
            </mesh>
            {/* Full-story invisible raycast target so clicking on recessed glazing selects the floor cleanly */}
            {isDetail && !isAbove && selectedFloorIndex !== idx && (
              <mesh
                geometry={unitBoxGeo}
                position={[0, -2.15, 0]}
                scale={[1.01, 4.8, 1.01]}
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
                opacity={0.5}
              />
            </lineSegments>
          </group>
        );
      })}

      {/* Instanced facade glazing, mullions, limestone fins, balconies, podium colonnade & crown pergola */}
      <TowerFacadeDetails
        floorSpecs={floorSpecs}
        floorStatesRef={floorStatesRef}
        goldenMode={goldenMode}
      />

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
            // Lift selected/hovered unit noticeably above neighbours so it reads immediately
            const volH = isSelected ? 0.36 : isHovered ? 0.28 : 0.22;
            const liftY = isSelected ? 0.18 : isHovered ? 0.07 : 0;
            const color = getUnitColor(unit.status);
            const useHatch = unit.status === "Reserved" && hatchTexture;
            const isSold = unit.status === "Sold";

            return (
              <group
                key={unit.id}
                position={[unit.slot.x, liftY + volH / 2, unit.slot.z]}
              >
                {/* Thick solid collar/frame around selected unit (apricot rim + plum border in Golden Hour) */}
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
                    <meshBasicMaterial color={edgeHex} side={THREE.BackSide} />
                  </mesh>
                )}

                {/* Riser shadow plate underneath elevated selected unit */}
                {isSelected && (
                  <mesh
                    geometry={unitBoxGeo}
                    position={[0, -liftY - volH / 2 + 0.015, 0]}
                    scale={[unit.slot.w + 0.06, 0.03, unit.slot.d + 0.06]}
                  >
                    <meshBasicMaterial color={goldenMode ? "#F0A875" : "#0A0A0A"} />
                  </mesh>
                )}

                <group scale={[unit.slot.w, volH, unit.slot.d]}>
                  <mesh
                    geometry={unitBoxGeo}
                    castShadow={!isSold || active}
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

      {/* Urban context blocks — atmospheric dusk silhouettes (Home) or muted mauve (Day/Projects) */}
      {contextMasses.map((ctx, idx) => (
        <group
          key={`ctx-${idx}`}
          ref={(el) => {
            contextRefs.current[idx] = el;
          }}
          visible={isDetail}
        >
          <mesh geometry={unitBoxGeo} receiveShadow>
            <meshStandardMaterial
              color="#412F3F"
              roughness={0.95}
              metalness={0}
            />
          </mesh>
          <lineSegments geometry={unitEdgeGeo}>
            <lineBasicMaterial
              color="#73546A"
              transparent
              opacity={0.28}
            />
          </lineSegments>
        </group>
      ))}

      {/* Instanced abstract trees, entrance scale figures & subtle context window lines */}
      <ScaleEntourage contextMasses={contextMasses} />

      {/* Golden Hour urban streetscape (Sora One ONLY: road, crosswalk, lamps, cars, reflecting pool) */}
      {goldenMode && <SoraOneStreetscape />}
    </group>
  );
}
