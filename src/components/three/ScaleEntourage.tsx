"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { scrollState } from "@/lib/scrollRef";
import { useSceneStore } from "@/store/useSceneStore";
import { isSoraGoldenMode } from "@/lib/themeScope";
import type { ContextMass } from "@/data/types";

interface ScaleEntourageProps {
  contextMasses: ContextMass[];
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

interface TreePlacement {
  x: number;
  z: number;
  height: number;
  crownRadius: number;
  rotY: number;
}

interface PersonPlacement {
  x: number;
  z: number;
  height: number;
}

const TREES: TreePlacement[] = [
  // Arrival forecourt flanking the podium entrance (+Z)
  { x: -3.25, z: 2.75, height: 0.92, crownRadius: 0.34, rotY: 0.4 },
  { x: -3.95, z: 2.15, height: 0.74, crownRadius: 0.27, rotY: 1.9 },
  { x: 3.15, z: 2.65, height: 0.86, crownRadius: 0.32, rotY: 2.6 },
  { x: 3.85, z: 1.95, height: 0.68, crownRadius: 0.25, rotY: 0.8 },
  // Side avenue clusters
  { x: -3.55, z: -0.95, height: 0.82, crownRadius: 0.3, rotY: 1.2 },
  { x: -3.85, z: -2.05, height: 0.96, crownRadius: 0.36, rotY: 2.1 },
  { x: 3.45, z: -1.15, height: 0.78, crownRadius: 0.28, rotY: 0.2 },
  { x: 3.9, z: -2.35, height: 0.9, crownRadius: 0.33, rotY: 1.7 },
  // Rear court pocket trees
  { x: -1.65, z: -3.2, height: 0.76, crownRadius: 0.28, rotY: 0.9 },
  { x: 1.9, z: -3.35, height: 0.88, crownRadius: 0.32, rotY: 2.9 },
];

// Scale figures (~0.20 world units tall ≈ 1.75m next to 54m / 6.16u tower)
const PEOPLE: PersonPlacement[] = [
  { x: -0.35, z: 2.72, height: 0.21 },
  { x: -0.14, z: 2.8, height: 0.19 },
  { x: 0.58, z: 2.62, height: 0.2 },
  { x: 1.48, z: 2.95, height: 0.2 },
  { x: -1.78, z: 3.05, height: 0.19 },
  { x: -1.62, z: 3.16, height: 0.21 },
  { x: 2.45, z: 1.65, height: 0.2 },
];

const _obj = new THREE.Object3D();
const _zero = new THREE.Matrix4().makeScale(0, 0, 0);

/**
 * Architectural maquette scale entourage (all InstancedMesh — minimal draw calls):
 * - Abstract matte trees around podium & arrival plaza
 * - Minimalist human silhouettes near the entrance canopy
 * - Quiet horizontal window ribbon lines on surrounding context blocks
 */
export function ScaleEntourage({ contextMasses }: ScaleEntourageProps) {
  const routeMode = useSceneStore((s) => s.routeMode);
  const activeProjectSlug = useSceneStore((s) => s.activeProjectSlug);
  const isGolden = isSoraGoldenMode(routeMode, activeProjectSlug);
  const showFull = routeMode === "project-detail" || routeMode === "projects";
  const showQuiet = routeMode === "about" || routeMode === "contact";

  const trunkRef = useRef<THREE.InstancedMesh | null>(null);
  const crownRef = useRef<THREE.InstancedMesh | null>(null);
  const bodyRef = useRef<THREE.InstancedMesh | null>(null);
  const headRef = useRef<THREE.InstancedMesh | null>(null);
  const ctxLinesRef = useRef<THREE.LineSegments | null>(null);

  const { trunkGeo, crownGeo, bodyGeo, headGeo, ctxWindowGeo } = useMemo(() => {
    const trunk = new THREE.CylinderGeometry(0.022, 0.032, 1, 6);
    const crown = new THREE.IcosahedronGeometry(1, 0);
    const body = new THREE.CylinderGeometry(0.024, 0.028, 1, 6);
    const head = new THREE.SphereGeometry(0.024, 6, 5);

    // Subtle horizontal window banding lines drawn across each quiet context block
    const linePos: number[] = [];
    for (const ctx of contextMasses) {
      const [cx, , cz] = ctx.position;
      const [sx, sy, sz] = ctx.size;
      const hw = sx / 2 + 0.004;
      const hd = sz / 2 + 0.004;
      const bandCount = Math.max(2, Math.round(sy / 0.34));
      for (let b = 1; b < bandCount; b++) {
        const ly = (sy / bandCount) * b;
        // Front / Back
        linePos.push(cx - hw, ly, cz + hd, cx + hw, ly, cz + hd);
        linePos.push(cx - hw, ly, cz - hd, cx + hw, ly, cz - hd);
        // Left / Right
        linePos.push(cx - hw, ly, cz - hd, cx - hw, ly, cz + hd);
        linePos.push(cx + hw, ly, cz - hd, cx + hw, ly, cz + hd);
      }
    }
    const winGeo = new THREE.BufferGeometry();
    winGeo.setAttribute("position", new THREE.Float32BufferAttribute(linePos, 3));

    return {
      trunkGeo: trunk,
      crownGeo: crown,
      bodyGeo: body,
      headGeo: head,
      ctxWindowGeo: winGeo,
    };
  }, [contextMasses]);

  useEffect(() => {
    return () => {
      trunkGeo.dispose();
      crownGeo.dispose();
      bodyGeo.dispose();
      headGeo.dispose();
      ctxWindowGeo.dispose();
    };
  }, [trunkGeo, crownGeo, bodyGeo, headGeo, ctxWindowGeo]);

  useFrame(() => {
    const p = showFull ? 1 : scrollState.smoothProgress;
    // In Golden Hour mode, SoraOneStreetscape renders the upgraded avenue, trees, cars & people
    const reveal =
      showQuiet || isGolden ? 0 : showFull ? 1 : smoothstep(0.56, 0.84, p);

    if (ctxLinesRef.current) {
      // Keep subtle context window lines visible on Sora One too
      const ctxReveal = showQuiet ? 0 : showFull ? 1 : smoothstep(0.56, 0.84, p);
      ctxLinesRef.current.visible = ctxReveal > 0.05;
      ctxLinesRef.current.scale.set(1, Math.max(0.01, ctxReveal), 1);
    }

    if (trunkRef.current && crownRef.current) {
      for (let i = 0; i < TREES.length; i++) {
        const t = TREES[i];
        if (reveal <= 0.01) {
          trunkRef.current.setMatrixAt(i, _zero);
          crownRef.current.setMatrixAt(i, _zero);
          continue;
        }
        const h = t.height * reveal;
        const trunkH = h * 0.48;

        _obj.position.set(t.x, trunkH / 2, t.z);
        _obj.rotation.set(0, t.rotY, 0);
        _obj.scale.set(1, trunkH, 1);
        _obj.updateMatrix();
        trunkRef.current.setMatrixAt(i, _obj.matrix);

        const cr = t.crownRadius * reveal;
        _obj.position.set(t.x, trunkH + cr * 0.82, t.z);
        _obj.rotation.set(0.18, t.rotY, 0.12);
        _obj.scale.set(cr * 1.05, cr * 1.15, cr * 0.96);
        _obj.updateMatrix();
        crownRef.current.setMatrixAt(i, _obj.matrix);
      }
      trunkRef.current.instanceMatrix.needsUpdate = true;
      crownRef.current.instanceMatrix.needsUpdate = true;
    }

    if (bodyRef.current && headRef.current) {
      for (let i = 0; i < PEOPLE.length; i++) {
        const person = PEOPLE[i];
        if (reveal <= 0.12) {
          bodyRef.current.setMatrixAt(i, _zero);
          headRef.current.setMatrixAt(i, _zero);
          continue;
        }
        const k = smoothstep(0.12, 1, reveal);
        const torsoH = person.height * 0.78 * k;

        _obj.position.set(person.x, torsoH / 2, person.z);
        _obj.rotation.set(0, 0, 0);
        _obj.scale.set(1, torsoH, 1);
        _obj.updateMatrix();
        bodyRef.current.setMatrixAt(i, _obj.matrix);

        _obj.position.set(person.x, torsoH + 0.028 * k, person.z);
        _obj.scale.setScalar(k);
        _obj.updateMatrix();
        headRef.current.setMatrixAt(i, _obj.matrix);
      }
      bodyRef.current.instanceMatrix.needsUpdate = true;
      headRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group name="scale-entourage">
      {/* Subtle window lines on quiet background context buildings */}
      <lineSegments ref={ctxLinesRef} geometry={ctxWindowGeo} visible={showFull}>
        <lineBasicMaterial
          color={isGolden ? "#B89CA2" : "#9E9E98"}
          transparent
          opacity={isGolden ? 0.36 : 0.28}
        />
      </lineSegments>

      {/* Abstract tree trunks */}
      <instancedMesh
        ref={trunkRef}
        args={[trunkGeo, undefined, TREES.length]}
        castShadow
        receiveShadow
        frustumCulled={false}
        raycast={() => null}
      >
        <meshStandardMaterial color="#4A4A46" roughness={0.92} metalness={0} />
      </instancedMesh>

      {/* Sculptural matte architectural tree crowns */}
      <instancedMesh
        ref={crownRef}
        args={[crownGeo, undefined, TREES.length]}
        castShadow
        receiveShadow
        frustumCulled={false}
        raycast={() => null}
      >
        <meshStandardMaterial color="#C8C8C2" roughness={0.94} metalness={0} />
      </instancedMesh>

      {/* Scale human silhouettes (bodies) */}
      <instancedMesh
        ref={bodyRef}
        args={[bodyGeo, undefined, PEOPLE.length]}
        castShadow
        frustumCulled={false}
        raycast={() => null}
      >
        <meshStandardMaterial color="#242422" roughness={0.85} metalness={0} />
      </instancedMesh>

      {/* Scale human silhouettes (heads) */}
      <instancedMesh
        ref={headRef}
        args={[headGeo, undefined, PEOPLE.length]}
        castShadow
        frustumCulled={false}
        raycast={() => null}
      >
        <meshStandardMaterial color="#242422" roughness={0.85} metalness={0} />
      </instancedMesh>
    </group>
  );
}
