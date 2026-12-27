"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { scrollState } from "@/lib/scrollRef";
import { useSceneStore } from "@/store/useSceneStore";

function hash01(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

interface NeighborBlock {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
}

interface LandscapeParcel {
  x: number;
  z: number;
  w: number;
  d: number;
  kind: "lawn" | "plaza";
}

interface WindowSpec {
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  rotY: number;
  bright: boolean;
}

const _obj = new THREE.Object3D();

/**
 * Shared 360° dusk urban fabric for BOTH Sora One and Cantilever:
 * - Landscaped neighborhood parcels (paved plazas, muted planting beds, shrubs & trees)
 *   keeping the main boulevard corridor (z = 2.0..9.2) completely clear
 * - Mid-ground neighbor buildings with roof parapets & instanced warm lit windows on ALL 4 sides
 * - Full 360° distant city skyline ring with un-fogged warm window pinpricks
 */
export function DuskNeighborhood() {
  const routeMode = useSceneStore((s) => s.routeMode);
  const activeProjectSlug = useSceneStore((s) => s.activeProjectSlug);
  const isCantileverSite =
    (routeMode === "projects" || routeMode === "project-detail") &&
    activeProjectSlug === "sora-two";
  const rootRef = useRef<THREE.Group | null>(null);
  const neighborRef = useRef<THREE.InstancedMesh | null>(null);
  const parapetRef = useRef<THREE.InstancedMesh | null>(null);
  const neighborLitRef = useRef<THREE.InstancedMesh | null>(null);
  const neighborDimRef = useRef<THREE.InstancedMesh | null>(null);
  const skylineRef = useRef<THREE.InstancedMesh | null>(null);
  const skylineLitRef = useRef<THREE.InstancedMesh | null>(null);
  const treeTrunkRef = useRef<THREE.InstancedMesh | null>(null);
  const treeCrownRef = useRef<THREE.InstancedMesh | null>(null);
  const shrubRef = useRef<THREE.InstancedMesh | null>(null);

  const isHome = routeMode === "home";
  const hiddenRoute = routeMode === "about" || routeMode === "contact";

  const {
    boxGeo,
    trunkGeo,
    crownGeo,
    parcels,
    neighbors,
    litWindows,
    dimWindows,
    skyline,
    skylineLights,
    trees,
    shrubs,
  } = useMemo(() => {
    const box = new THREE.BoxGeometry(1, 1, 1);
    const trunk = new THREE.CylinderGeometry(0.025, 0.036, 1, 6);
    const crown = new THREE.IcosahedronGeometry(1, 0);

    // 1. Landscaped parcels flanking east/west/north (strictly on DRY LAND north of boulevard z < 1.8)
    const parcelList: LandscapeParcel[] = [
      { x: -12.8, z: -4.2, w: 6.2, d: 8.6, kind: "lawn" },
      { x: 12.8, z: -4.2, w: 6.4, d: 8.8, kind: "lawn" },
      { x: 0.0, z: -12.2, w: 15.0, d: 6.0, kind: "plaza" },
      { x: -13.6, z: -13.0, w: 8.4, d: 6.6, kind: "plaza" },
      { x: 13.6, z: -13.0, w: 8.6, d: 6.8, kind: "plaza" },
      { x: 22.8, z: -5.4, w: 8.8, d: 10.2, kind: "lawn" },
      { x: -22.6, z: -5.4, w: 8.2, d: 10.0, kind: "lawn" },
      { x: -3.2, z: -19.2, w: 12.0, d: 6.0, kind: "lawn" },
      ...(isCantileverSite
        ? [
            { x: -10.4, z: 14.2, w: 10.0, d: 6.4, kind: "lawn" as const },
            { x: 11.2, z: 14.2, w: 10.4, d: 6.4, kind: "plaza" as const },
          ]
        : []),
    ];

    // 2. Mid-ground architectural buildings replacing plain empty boxes (all 4 sides windowed!)
    const neighborList: NeighborBlock[] = [
      { x: -12.4, z: -5.6, w: 3.8, d: 2.8, h: 2.1 },
      { x: -13.0, z: -1.4, w: 3.0, d: 2.6, h: 2.85 },
      { x: 11.8, z: -5.8, w: 3.4, d: 2.8, h: 2.6 },
      { x: 12.6, z: -1.2, w: 3.6, d: 2.5, h: 1.9 },
      { x: -1.6, z: -11.6, w: 5.2, d: 2.8, h: 2.35 },
      { x: 6.6, z: -11.8, w: 4.2, d: 2.6, h: 3.1 },
      { x: -9.8, z: -12.4, w: 4.4, d: 3.0, h: 2.75 },
      { x: 14.8, z: -12.6, w: 4.6, d: 3.0, h: 2.4 },
      { x: 21.8, z: -4.8, w: 4.2, d: 3.2, h: 3.4 },
      { x: -21.6, z: -4.8, w: 4.0, d: 3.2, h: 3.1 },
      { x: -3.6, z: -19.2, w: 4.8, d: 2.8, h: 2.9 },
      ...(isCantileverSite
        ? [
            { x: -10.2, z: 14.4, w: 4.2, d: 2.8, h: 2.2 },
            { x: 0.4, z: 16.0, w: 4.6, d: 2.6, h: 1.9 },
            { x: 11.4, z: 14.4, w: 4.4, d: 2.8, h: 2.4 },
          ]
        : []),
    ];

    const litList: WindowSpec[] = [];
    const dimList: WindowSpec[] = [];

    for (let i = 0; i < neighborList.length; i++) {
      const b = neighborList[i];
      const rows = Math.max(2, Math.floor(b.h / 0.56));
      const colsX = Math.max(3, Math.floor(b.w / 0.72));
      const colsZ = Math.max(2, Math.floor(b.d / 0.72));
      const ww = 0.36;
      const wh = 0.24;

      // Front (+Z) & Back (-Z)
      for (let r = 0; r < rows; r++) {
        const y = 0.36 + r * ((b.h - 0.58) / Math.max(1, rows - 1));
        for (let c = 0; c < colsX; c++) {
          const x = b.x - b.w * 0.38 + (c / Math.max(1, colsX - 1)) * (b.w * 0.76);
          for (const sz of [-1, 1]) {
            const bright = hash01(i * 53 + r * 17 + c * 7 + (sz > 0 ? 1 : 9)) > 0.64;
            const spec: WindowSpec = {
              x,
              y,
              z: b.z + sz * (b.d / 2 + 0.015),
              sx: ww,
              sy: wh,
              rotY: 0,
              bright,
            };
            if (bright) litList.push(spec);
            else dimList.push(spec);
          }
        }
        // Sides (+X & -X)
        for (let c = 0; c < colsZ; c++) {
          const z = b.z - b.d * 0.36 + (c / Math.max(1, colsZ - 1)) * (b.d * 0.72);
          for (const sx of [-1, 1]) {
            const bright = hash01(i * 71 + r * 13 + c * 11 + (sx > 0 ? 3 : 5)) > 0.66;
            const spec: WindowSpec = {
              x: b.x + sx * (b.w / 2 + 0.015),
              y,
              z,
              sx: ww,
              sy: wh,
              rotY: Math.PI / 2,
              bright,
            };
            if (bright) litList.push(spec);
            else dimList.push(spec);
          }
        }
      }
    }

    // 3. Full 360° distant metropolitan skyline ring (visible from every orbit angle!)
    const skyList: NeighborBlock[] = [];
    const skyLights: WindowSpec[] = [];
    const ringCount = 92;

    for (let i = 0; i < ringCount; i++) {
      const angle = (i / ringCount) * Math.PI * 2;
      const radius = 32 + hash01(i * 11 + 3) * 14;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      // Keep close bay open only on Sora One (which has south waterfront bay)
      if (!isCantileverSite && z > 9.5 && z < 36 && Math.abs(x) < 34) continue;

      const w = 1.7 + hash01(i * 13 + 1) * 2.8;
      const d = 1.7 + hash01(i * 17 + 5) * 2.6;
      const h = 1.6 + Math.pow(hash01(i * 23 + 9), 1.55) * 8.4;
      skyList.push({ x, z, w, d, h });

      const faceAngle = Math.atan2(-x, -z);
      const rows = Math.max(2, Math.floor(h * 1.5));
      const cols = Math.max(2, Math.floor(w * 1.4));
      const distX = -Math.sin(faceAngle);
      const distZ = -Math.cos(faceAngle);
      const rightX = Math.cos(faceAngle);
      const rightZ = -Math.sin(faceAngle);

      for (let r = 1; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (hash01(i * 97 + r * 19 + c * 7) > 0.68) {
            const lat = ((c / Math.max(1, cols - 1)) - 0.5) * w * 0.68;
            skyLights.push({
              x: x - distX * (d * 0.53) + rightX * lat,
              y: 0.42 + (r / Math.max(1, rows)) * (h - 0.65),
              z: z - distZ * (d * 0.53) + rightZ * lat,
              sx: 0.14 + hash01(r + c * 3) * 0.1,
              sy: 0.095,
              rotY: faceAngle,
              bright: true,
            });
          }
        }
      }
    }

    // 4. Instanced trees & low shrubs populating landscaped parcels
    const treeList: Array<{ x: number; z: number; h: number; r: number; rot: number }> = [];
    const shrubList: Array<{ x: number; z: number; sx: number; sy: number; sz: number }> = [];

    for (let pIdx = 0; pIdx < parcelList.length; pIdx++) {
      const p = parcelList[pIdx];
      const tCount = p.kind === "lawn" ? 4 : 3;
      for (let k = 0; k < tCount; k++) {
        const tx = p.x + (hash01(pIdx * 17 + k * 5 + 1) - 0.5) * (p.w - 1.4);
        const tz = p.z + (hash01(pIdx * 23 + k * 7 + 2) - 0.5) * (p.d - 1.4);
        // Avoid clipping inside neighbor footprints
        const collides = neighborList.some(
          (n) => Math.abs(tx - n.x) < n.w / 2 + 0.55 && Math.abs(tz - n.z) < n.d / 2 + 0.55
        );
        if (!collides) {
          treeList.push({
            x: tx,
            z: tz,
            h: 0.72 + hash01(pIdx * 3 + k) * 0.34,
            r: 0.25 + hash01(pIdx * 7 + k) * 0.11,
            rot: hash01(pIdx + k * 13) * Math.PI,
          });
        }
      }
      for (let s = 0; s < 5; s++) {
        const sx = p.x + (hash01(pIdx * 31 + s * 3 + 5) - 0.5) * (p.w - 1.0);
        const sz = p.z + (hash01(pIdx * 41 + s * 9 + 1) - 0.5) * (p.d - 1.0);
        const collides = neighborList.some(
          (n) => Math.abs(sx - n.x) < n.w / 2 + 0.4 && Math.abs(sz - n.z) < n.d / 2 + 0.4
        );
        if (!collides) {
          shrubList.push({
            x: sx,
            z: sz,
            sx: 0.36 + hash01(s + pIdx * 2) * 0.32,
            sy: 0.16 + hash01(s * 5 + pIdx) * 0.1,
            sz: 0.3 + hash01(s * 7 + pIdx) * 0.26,
          });
        }
      }
    }

    return {
      boxGeo: box,
      trunkGeo: trunk,
      crownGeo: crown,
      parcels: parcelList,
      neighbors: neighborList,
      litWindows: litList,
      dimWindows: dimList,
      skyline: skyList,
      skylineLights: skyLights,
      trees: treeList,
      shrubs: shrubList,
    };
  }, [isCantileverSite]);

  useEffect(() => {
    if (neighborRef.current && parapetRef.current) {
      for (let i = 0; i < neighbors.length; i++) {
        const b = neighbors[i];
        _obj.position.set(b.x, b.h / 2, b.z);
        _obj.rotation.set(0, 0, 0);
        _obj.scale.set(b.w, b.h, b.d);
        _obj.updateMatrix();
        neighborRef.current.setMatrixAt(i, _obj.matrix);

        // Crisp overhanging roof parapet lip
        _obj.position.set(b.x, b.h + 0.04, b.z);
        _obj.scale.set(b.w + 0.12, 0.08, b.d + 0.12);
        _obj.updateMatrix();
        parapetRef.current.setMatrixAt(i, _obj.matrix);
      }
      neighborRef.current.instanceMatrix.needsUpdate = true;
      parapetRef.current.instanceMatrix.needsUpdate = true;
    }

    const syncWin = (mesh: THREE.InstancedMesh | null, list: WindowSpec[]) => {
      if (!mesh) return;
      for (let i = 0; i < list.length; i++) {
        const w = list[i];
        _obj.position.set(w.x, w.y, w.z);
        _obj.rotation.set(0, w.rotY, 0);
        _obj.scale.set(w.sx, w.sy, 0.03);
        _obj.updateMatrix();
        mesh.setMatrixAt(i, _obj.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    };

    syncWin(neighborLitRef.current, litWindows);
    syncWin(neighborDimRef.current, dimWindows);
    syncWin(skylineLitRef.current, skylineLights);

    if (skylineRef.current) {
      for (let i = 0; i < skyline.length; i++) {
        const s = skyline[i];
        _obj.position.set(s.x, s.h / 2 - 0.05, s.z);
        _obj.rotation.set(0, 0, 0);
        _obj.scale.set(s.w, s.h, s.d);
        _obj.updateMatrix();
        skylineRef.current.setMatrixAt(i, _obj.matrix);
      }
      skylineRef.current.instanceMatrix.needsUpdate = true;
    }

    if (treeTrunkRef.current && treeCrownRef.current) {
      for (let i = 0; i < trees.length; i++) {
        const t = trees[i];
        const th = t.h * 0.46;
        _obj.position.set(t.x, th / 2 + 0.03, t.z);
        _obj.rotation.set(0, t.rot, 0);
        _obj.scale.set(1, th, 1);
        _obj.updateMatrix();
        treeTrunkRef.current.setMatrixAt(i, _obj.matrix);

        _obj.position.set(t.x, th + t.r * 0.62 + 0.03, t.z);
        _obj.scale.set(t.r, t.r * 1.15, t.r);
        _obj.updateMatrix();
        treeCrownRef.current.setMatrixAt(i, _obj.matrix);
      }
      treeTrunkRef.current.instanceMatrix.needsUpdate = true;
      treeCrownRef.current.instanceMatrix.needsUpdate = true;
    }

    if (shrubRef.current) {
      for (let i = 0; i < shrubs.length; i++) {
        const s = shrubs[i];
        _obj.position.set(s.x, s.sy / 2 + 0.035, s.z);
        _obj.rotation.set(0, i * 0.4, 0);
        _obj.scale.set(s.sx, s.sy, s.sz);
        _obj.updateMatrix();
        shrubRef.current.setMatrixAt(i, _obj.matrix);
      }
      shrubRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [neighbors, litWindows, dimWindows, skyline, skylineLights, trees, shrubs]);

  useEffect(() => {
    return () => {
      boxGeo.dispose();
      trunkGeo.dispose();
      crownGeo.dispose();
    };
  }, [boxGeo, trunkGeo, crownGeo]);

  useFrame(() => {
    if (!rootRef.current) return;
    if (hiddenRoute) {
      rootRef.current.visible = false;
      return;
    }
    if (!isHome) {
      rootRef.current.visible = true;
      rootRef.current.position.y = 0;
      return;
    }
    const p = scrollState.smoothProgress;
    const retractOut = 1 - THREE.MathUtils.smoothstep(p, 0.05, 0.19);
    const returnIn = THREE.MathUtils.smoothstep(p, 0.56, 0.76);
    const amount = Math.max(retractOut, returnIn);
    rootRef.current.visible = amount > 0.015;
    rootRef.current.position.y = -(1 - amount) * 0.45;
  });

  if (hiddenRoute) return null;

  return (
    <group ref={rootRef} name="dusk-neighborhood-fabric">
      {/* Landscaped urban plots (garden beds & paved plazas) */}
      {parcels.map((p, idx) => (
        <group key={`parcel-${idx}`} position={[p.x, 0.02, p.z]}>
          <mesh receiveShadow>
            <boxGeometry args={[p.w, 0.04, p.d]} />
            <meshStandardMaterial
              color={p.kind === "lawn" ? "#2E2B2A" : "#372A36"}
              roughness={0.94}
              metalness={0}
            />
          </mesh>
          <mesh position={[0, 0.012, 0]} receiveShadow>
            <boxGeometry args={[p.w - 0.35, 0.024, p.d - 0.35]} />
            <meshStandardMaterial
              color={p.kind === "lawn" ? "#3B3732" : "#493746"}
              roughness={0.92}
              metalness={0}
            />
          </mesh>
        </group>
      ))}

      {/* Mid-ground architectural neighbor buildings with parapets */}
      <instancedMesh ref={neighborRef} args={[boxGeo, undefined, neighbors.length]} receiveShadow raycast={() => null}>
        <meshStandardMaterial color="#3A2938" roughness={0.92} metalness={0} />
      </instancedMesh>
      <instancedMesh ref={parapetRef} args={[boxGeo, undefined, neighbors.length]} raycast={() => null}>
        <meshStandardMaterial color="#584152" roughness={0.86} metalness={0.06} />
      </instancedMesh>

      {/* Lit warm apricot windows on all 4 facades of neighbor buildings */}
      {litWindows.length > 0 && (
        <instancedMesh ref={neighborLitRef} args={[boxGeo, undefined, litWindows.length]} raycast={() => null}>
          <meshStandardMaterial
            color="#F5C99C"
            emissive="#F0A875"
            emissiveIntensity={1.08}
            toneMapped={false}
            roughness={0.35}
          />
        </instancedMesh>
      )}
      {dimWindows.length > 0 && (
        <instancedMesh ref={neighborDimRef} args={[boxGeo, undefined, dimWindows.length]} raycast={() => null}>
          <meshStandardMaterial color="#271B26" roughness={0.45} metalness={0.28} />
        </instancedMesh>
      )}

      {/* Full 360° distant city skyline silhouettes + crisp un-fogged window pinpricks */}
      <instancedMesh ref={skylineRef} args={[boxGeo, undefined, skyline.length]} raycast={() => null}>
        <meshStandardMaterial color="#2F202E" roughness={0.95} metalness={0} />
      </instancedMesh>
      {skylineLights.length > 0 && (
        <instancedMesh ref={skylineLitRef} args={[boxGeo, undefined, skylineLights.length]} raycast={() => null}>
          <meshBasicMaterial color="#F6CCA2" transparent opacity={0.76} fog={false} />
        </instancedMesh>
      )}

      {/* Landscape parcel trees & low architectural shrubs */}
      <instancedMesh ref={treeTrunkRef} args={[trunkGeo, undefined, trees.length]} raycast={() => null}>
        <meshStandardMaterial color="#3F2D3A" roughness={0.92} metalness={0} />
      </instancedMesh>
      <instancedMesh ref={treeCrownRef} args={[crownGeo, undefined, trees.length]} raycast={() => null}>
        <meshStandardMaterial color="#7C6B67" roughness={0.92} metalness={0} />
      </instancedMesh>
      <instancedMesh ref={shrubRef} args={[boxGeo, undefined, shrubs.length]} raycast={() => null}>
        <meshStandardMaterial color="#4D453F" roughness={0.94} metalness={0} />
      </instancedMesh>
    </group>
  );
}
