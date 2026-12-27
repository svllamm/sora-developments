"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { towerProject } from "@/data/projects/tower";
import { scrollState } from "@/lib/scrollRef";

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

interface FloorRuntime {
  group: THREE.Group | null;
  baseY: number;
  height: number;
  width: number;
  depth: number;
  offsetX: number;
  offsetZ: number;
  isPodium: boolean;
  isCrown: boolean;
}

/**
 * Greybox Tower template driven purely by mutable scrollState.smoothProgress.
 * Uses shared unit BoxGeometry + EdgesGeometry to stay lightweight on mobile.
 */
export function TowerGreybox() {
  const floorPlanMatRef = useRef<THREE.LineBasicMaterial | null>(null);
  const floorPlanAccentMatRef = useRef<THREE.LineBasicMaterial | null>(null);
  const coreMeshRef = useRef<THREE.Mesh | null>(null);
  const contextRefs = useRef<Array<THREE.Group | null>>([]);
  const floorRefs = useRef<FloorRuntime[]>([]);

  const { lighting, floors, contextMasses } = towerProject;

  // Pre-compute cumulative floor elevations and shared unit geometries
  const { floorSpecs, unitBoxGeo, unitEdgeGeo, planGeo, planAccentGeo } =
    useMemo(() => {
      let cursorY = 0;
      const specs = [];
      for (const f of floors) {
        specs.push({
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

      // Architectural 2D floorplan lines on the plinth surface (merged into 2 draw calls)
      const pLines: number[] = [];
      const aLines: number[] = [];
      const y = 0.014;
      const ya = 0.018;

      // Site setback envelope
      addRect(pLines, 0, 0, 6.2, 5.2, y);
      addRect(pLines, 0, 0, 5.3, 4.4, y);

      // Axis crosshairs and drafting ticks
      addLine(pLines, -5.0, 0, 5.0, 0, y);
      addLine(pLines, 0, -4.4, 0, 4.4, y);
      for (let t = -3; t <= 3; t += 1) {
        addLine(pLines, t * 1.1, -2.75, t * 1.1, -2.6, y);
        addLine(pLines, t * 1.1, 2.6, t * 1.1, 2.75, y);
      }

      // Context footprint outlines (faint preview on the plan)
      for (const ctx of contextMasses) {
        addRect(pLines, ctx.position[0], ctx.position[2], ctx.size[0], ctx.size[2], y);
      }

      // Primary tower podium & residential floorplate outlines
      addRect(aLines, 0, 0, 4.4, 3.6, ya);
      addRect(aLines, 0, 0, 3.1, 2.6, ya);
      addRect(aLines, 0.1, 0, 2.8, 2.35, ya);
      addRect(aLines, 0.15, -0.05, 2.45, 2.1, ya);

      // Interior unit quadrant partitions (mirrors 4 residential units per floor)
      addLine(aLines, -1.55, 0, 1.55, 0, ya);
      addLine(aLines, 0, -1.3, 0, 1.3, ya);

      // Central structural core & elevator bank diagonals
      addRect(aLines, 0.05, -0.02, 0.72, 0.64, ya);
      addLine(aLines, -0.31, -0.34, 0.41, 0.30, ya);
      addLine(aLines, -0.31, 0.30, 0.41, -0.34, ya);

      // Podium entrance portico ticks
      addLine(aLines, -0.9, 1.8, -0.9, 2.35, ya);
      addLine(aLines, 0.9, 1.8, 0.9, 2.35, ya);
      addLine(aLines, -0.9, 2.35, 0.9, 2.35, ya);

      // Room divider hints inside quadrants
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
        totalHeight: cursorY,
        unitBoxGeo: box,
        unitEdgeGeo: edges,
        planGeo: pGeo,
        planAccentGeo: paGeo,
      };
    }, [floors, contextMasses]);

  useEffect(() => {
    return () => {
      unitBoxGeo.dispose();
      unitEdgeGeo.dispose();
      planGeo.dispose();
      planAccentGeo.dispose();
    };
  }, [unitBoxGeo, unitEdgeGeo, planGeo, planAccentGeo]);

  // Apply continuous scroll-driven transform on every active demand frame
  useFrame(() => {
    const p = scrollState.smoothProgress;

    // 1. 2D floorplan lines: full strength at Chapter 1, softer once extruded
    const planFade = 1 - smoothstep(0.10, 0.50, p) * 0.58;
    if (floorPlanMatRef.current) {
      floorPlanMatRef.current.opacity = 0.24 * planFade;
    }
    if (floorPlanAccentMatRef.current) {
      floorPlanAccentMatRef.current.opacity = 0.88 * planFade;
    }

    // 2. Central structural core rises in sync with the highest extruded floor
    let maxExtrudedTop = 0;
    const count = floorSpecs.length;
    for (let i = 0; i < count; i++) {
      const runtime = floorRefs.current[i];
      if (!runtime || !runtime.group) continue;
      const spec = floorSpecs[i];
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

      const floorTop = centerY + slabHeight / 2;
      if (floorTop > maxExtrudedTop) {
        maxExtrudedTop = floorTop;
      }
    }

    if (coreMeshRef.current) {
      // Keep the core tucked neatly beneath the crown of the currently extruded slabs
      const coreH = Math.max(0, maxExtrudedTop - 0.08);
      coreMeshRef.current.visible = coreH > 0.02;
      coreMeshRef.current.scale.set(0.72, Math.max(0.002, coreH), 0.64);
      coreMeshRef.current.position.set(0.05, coreH / 2, -0.02);
    }

    // 4. Context massing blocks emerge quietly in Chapter 3 (0.55 → 0.84)
    for (let i = 0; i < contextMasses.length; i++) {
      const grp = contextRefs.current[i];
      if (!grp) continue;
      const ctx = contextMasses[i];
      const start = 0.52 + i * 0.035;
      const localP = smoothstep(start, start + 0.18, p);
      if (localP <= 0.003) {
        grp.visible = false;
        continue;
      }
      grp.visible = true;
      const h = ctx.size[1] * localP;
      grp.position.set(ctx.position[0], h / 2, ctx.position[2]);
      grp.scale.set(ctx.size[0], Math.max(0.002, h), ctx.size[2]);
    }
  });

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

      {/* Structural core (dark architectural grey, synced to floor height) */}
      <mesh ref={coreMeshRef} geometry={unitBoxGeo} castShadow receiveShadow visible={false}>
        <meshStandardMaterial color={lighting.coreColor} roughness={0.86} metalness={0} />
      </mesh>

      {/* Extrudable floor slabs + crisp edge lines */}
      {floorSpecs.map((spec, idx) => (
        <group
          key={spec.levelLabel}
          ref={(el) => {
            floorRefs.current[idx] = {
              group: el,
              baseY: spec.baseY,
              height: spec.height,
              width: spec.width,
              depth: spec.depth,
              offsetX: spec.offsetX,
              offsetZ: spec.offsetZ,
              isPodium: spec.isPodium,
              isCrown: spec.isCrown,
            };
          }}
          visible={false}
        >
          <mesh geometry={unitBoxGeo} castShadow receiveShadow>
            <meshStandardMaterial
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
            <lineBasicMaterial color={lighting.edgeColor} transparent opacity={0.5} />
          </lineSegments>
        </group>
      ))}

      {/* Urban context greybox blocks (Chapter 3) */}
      {contextMasses.map((ctx, idx) => (
        <group
          key={`ctx-${idx}`}
          ref={(el) => {
            contextRefs.current[idx] = el;
          }}
          visible={false}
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
