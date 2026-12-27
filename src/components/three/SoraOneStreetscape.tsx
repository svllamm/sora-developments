"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import {
  createAsphaltPbr,
  createContactShadowTexture,
  createPaverPbr,
  createWarmGlowTexture,
} from "@/lib/proceduralTextures";
import { scrollState } from "@/lib/scrollRef";
import { useSceneStore } from "@/store/useSceneStore";

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

interface LampSpot {
  x: number;
  z: number;
  armDirZ: number;
}

interface CarSpot {
  x: number;
  z: number;
  dir: 1 | -1;
  color: string;
}

const LAMP_SPOTS: LampSpot[] = [
  { x: -6.4, z: 3.35, armDirZ: 1 },
  { x: -2.4, z: 3.35, armDirZ: 1 },
  { x: 2.4, z: 3.35, armDirZ: 1 },
  { x: 6.4, z: 3.35, armDirZ: 1 },
  { x: -4.4, z: 7.45, armDirZ: -1 },
  { x: 0.0, z: 7.45, armDirZ: -1 },
  { x: 4.4, z: 7.45, armDirZ: -1 },
];

const CAR_SPOTS: CarSpot[] = [
  { x: -5.2, z: 4.55, dir: 1, color: "#EBDDD0" },
  { x: 3.6, z: 4.55, dir: 1, color: "#4A3446" },
  { x: -3.0, z: 6.2, dir: -1, color: "#7E676E" },
  { x: 5.8, z: 6.2, dir: -1, color: "#D6C4B6" },
];

const SIDEWALK_TREES = [
  { x: -7.5, z: 2.9, h: 0.88, r: 0.3, rot: 0.5 },
  { x: -4.5, z: 2.85, h: 0.94, r: 0.34, rot: 1.7 },
  { x: 4.5, z: 2.85, h: 0.86, r: 0.31, rot: 2.3 },
  { x: 7.5, z: 2.9, h: 0.92, r: 0.33, rot: 0.9 },
  { x: -6.2, z: 8.15, h: 0.82, r: 0.28, rot: 1.1 },
  { x: 2.3, z: 8.15, h: 0.9, r: 0.32, rot: 2.8 },
  { x: 6.4, z: 8.15, h: 0.84, r: 0.29, rot: 0.3 },
];

const CROSSWALK_PEOPLE = [
  { x: 0.25, z: 4.3, h: 0.21 },
  { x: -0.18, z: 6.5, h: 0.2 },
  { x: -1.65, z: 3.05, h: 0.2 },
  { x: 1.9, z: 2.95, h: 0.21 },
  { x: -3.1, z: 7.9, h: 0.19 },
];

const _obj = new THREE.Object3D();
const _zero = new THREE.Matrix4().makeScale(0, 0, 0);

/**
 * Golden Hour urban streetscape for Sora One ONLY:
 * - PBR asphalt boulevard with dashed lanes, edge lines, and zebra crosswalk
 * - Raised cream stone-paver sidewalks & curbs
 * - Warm plum street lamps with emissive apricot lanterns & soft ground glow decals
 * - Low-poly cars (InstancedMesh) with headlights, taillights & contact shadows
 * - Reflective entrance water basin (real Reflector on desktop, lightweight glossy plane on mobile)
 */
export function SoraOneStreetscape() {
  const routeMode = useSceneStore((s) => s.routeMode);
  const isTouchDevice = useSceneStore((s) => s.isTouchDevice);
  const deviceTier = useSceneStore((s) => s.deviceTier);
  const isDetail = routeMode === "project-detail";
  const isProjects = routeMode === "projects";
  const hideStreetscape = routeMode === "about" || routeMode === "contact";
  const enableReflector = !isTouchDevice && deviceTier !== "low";

  const rootRef = useRef<THREE.Group | null>(null);
  const poolWrapRef = useRef<THREE.Group | null>(null);
  const poleRef = useRef<THREE.InstancedMesh | null>(null);
  const headLampRef = useRef<THREE.InstancedMesh | null>(null);
  const glowRef = useRef<THREE.InstancedMesh | null>(null);
  const carBodyRef = useRef<THREE.InstancedMesh | null>(null);
  const carCabinRef = useRef<THREE.InstancedMesh | null>(null);
  const carHeadRef = useRef<THREE.InstancedMesh | null>(null);
  const carTailRef = useRef<THREE.InstancedMesh | null>(null);
  const markingRef = useRef<THREE.InstancedMesh | null>(null);
  const shadowDecalRef = useRef<THREE.InstancedMesh | null>(null);
  const treeTrunkRef = useRef<THREE.InstancedMesh | null>(null);
  const treeCrownRef = useRef<THREE.InstancedMesh | null>(null);
  const personBodyRef = useRef<THREE.InstancedMesh | null>(null);
  const personHeadRef = useRef<THREE.InstancedMesh | null>(null);

  const {
    asphalt,
    paver,
    warmGlow,
    contactTex,
    boxGeo,
    planeGeo,
    trunkGeo,
    crownGeo,
    bodyGeo,
    headGeo,
    reflectorObj,
    markingData,
    decalSpots,
  } = useMemo(() => {
    const asphaltPbr = createAsphaltPbr(54, 1.5);
    const paverPbr = createPaverPbr(64, 2);
    const glow = createWarmGlowTexture();
    const contact = createContactShadowTexture();

    const box = new THREE.BoxGeometry(1, 1, 1);
    const plane = new THREE.PlaneGeometry(1, 1);
    const trunk = new THREE.CylinderGeometry(0.024, 0.034, 1, 6);
    const crown = new THREE.IcosahedronGeometry(1, 0);
    const body = new THREE.CylinderGeometry(0.024, 0.028, 1, 6);
    const head = new THREE.SphereGeometry(0.024, 6, 5);

    // Road markings running full 200 units until completely dissolved into dusk horizon fog
    const marks: Array<{ x: number; z: number; sx: number; sz: number }> = [
      { x: 0, z: 3.75, sx: 200, sz: 0.06 },
      { x: 0, z: 7.05, sx: 200, sz: 0.06 },
    ];
    for (let x = -96; x <= 96; x += 1.8) {
      if (Math.abs(x) < 1.3) continue; // clear crosswalk zone
      marks.push({ x, z: 5.4, sx: 0.9, sz: 0.07 });
    }
    // Zebra crosswalk stripes
    for (let s = 0; s < 6; s++) {
      const sz = 4.05 + s * 0.54;
      marks.push({ x: 0, z: sz, sx: 1.55, sz: 0.28 });
    }

    // Contact AO decals beneath cars, lamps, and sidewalk trees
    const decals: Array<{ x: number; z: number; sx: number; sz: number }> = [];
    for (const c of CAR_SPOTS) decals.push({ x: c.x, z: c.z, sx: 1.55, sz: 0.82 });
    for (const t of SIDEWALK_TREES) decals.push({ x: t.x, z: t.z, sx: t.r * 2.5, sz: t.r * 2.5 });
    for (const l of LAMP_SPOTS) decals.push({ x: l.x, z: l.z, sx: 0.36, sz: 0.36 });

    // Bright luminous planar water reflector (desktop only) reflecting both sky & glowing tower
    let refl: Reflector | null = null;
    if (enableReflector) {
      const rGeo = new THREE.PlaneGeometry(2.55, 1.04);
      refl = new Reflector(rGeo, {
        clipBias: 0.003,
        textureWidth: 512,
        textureHeight: 512,
        color: 0xdcc5ba,
      });
      refl.rotation.x = -Math.PI / 2;
      refl.position.set(-2.55, 0.148, 2.52);
    }

    return {
      asphalt: asphaltPbr,
      paver: paverPbr,
      warmGlow: glow,
      contactTex: contact,
      boxGeo: box,
      planeGeo: plane,
      trunkGeo: trunk,
      crownGeo: crown,
      bodyGeo: body,
      headGeo: head,
      reflectorObj: refl,
      markingData: marks,
      decalSpots: decals,
    };
  }, [enableReflector]);

  // Populate all static instanced streetscape geometry once
  useEffect(() => {
    if (markingRef.current) {
      for (let i = 0; i < markingData.length; i++) {
        const m = markingData[i];
        _obj.position.set(m.x, 0.032, m.z);
        _obj.rotation.set(0, 0, 0);
        _obj.scale.set(m.sx, 0.008, m.sz);
        _obj.updateMatrix();
        markingRef.current.setMatrixAt(i, _obj.matrix);
      }
      markingRef.current.instanceMatrix.needsUpdate = true;
    }

    if (poleRef.current && headLampRef.current && glowRef.current) {
      for (let i = 0; i < LAMP_SPOTS.length; i++) {
        const l = LAMP_SPOTS[i];
        const poleH = 1.18;
        // Pole
        _obj.position.set(l.x, 0.09 + poleH / 2, l.z);
        _obj.rotation.set(0, 0, 0);
        _obj.scale.set(0.04, poleH, 0.04);
        _obj.updateMatrix();
        poleRef.current.setMatrixAt(i * 2, _obj.matrix);
        // Bracket arm
        _obj.position.set(l.x, 0.09 + poleH - 0.03, l.z + l.armDirZ * 0.14);
        _obj.scale.set(0.03, 0.03, 0.32);
        _obj.updateMatrix();
        poleRef.current.setMatrixAt(i * 2 + 1, _obj.matrix);

        // Emissive warm apricot lantern head
        _obj.position.set(l.x, 0.09 + poleH - 0.055, l.z + l.armDirZ * 0.25);
        _obj.scale.set(0.16, 0.055, 0.12);
        _obj.updateMatrix();
        headLampRef.current.setMatrixAt(i, _obj.matrix);

        // Soft additive warm apricot ground pool decal
        _obj.position.set(l.x, 0.036, l.z + l.armDirZ * 0.35);
        _obj.rotation.set(-Math.PI / 2, 0, 0);
        _obj.scale.set(2.1, 2.1, 1);
        _obj.updateMatrix();
        glowRef.current.setMatrixAt(i, _obj.matrix);
      }
      poleRef.current.instanceMatrix.needsUpdate = true;
      headLampRef.current.instanceMatrix.needsUpdate = true;
      glowRef.current.instanceMatrix.needsUpdate = true;
    }

    if (carBodyRef.current && carCabinRef.current && carHeadRef.current && carTailRef.current) {
      for (let i = 0; i < CAR_SPOTS.length; i++) {
        const c = CAR_SPOTS[i];
        _obj.rotation.set(0, 0, 0);
        // Body
        _obj.position.set(c.x, 0.145, c.z);
        _obj.scale.set(1.18, 0.18, 0.56);
        _obj.updateMatrix();
        carBodyRef.current.setMatrixAt(i, _obj.matrix);
        carBodyRef.current.setColorAt(i, new THREE.Color(c.color));

        // Cabin
        _obj.position.set(c.x - c.dir * 0.06, 0.285, c.z);
        _obj.scale.set(0.64, 0.14, 0.48);
        _obj.updateMatrix();
        carCabinRef.current.setMatrixAt(i, _obj.matrix);

        // Headlights (front facing dir)
        for (let side = 0; side < 2; side++) {
          const zOff = side === 0 ? -0.17 : 0.17;
          _obj.position.set(c.x + c.dir * 0.595, 0.145, c.z + zOff);
          _obj.scale.set(0.03, 0.055, 0.1);
          _obj.updateMatrix();
          carHeadRef.current.setMatrixAt(i * 2 + side, _obj.matrix);

          // Subtle rear tail lamps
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

    if (shadowDecalRef.current) {
      for (let i = 0; i < decalSpots.length; i++) {
        const d = decalSpots[i];
        _obj.position.set(d.x, d.z > 3.6 && d.z < 7.2 ? 0.031 : 0.095, d.z);
        _obj.rotation.set(-Math.PI / 2, 0, 0);
        _obj.scale.set(d.sx, d.sz, 1);
        _obj.updateMatrix();
        shadowDecalRef.current.setMatrixAt(i, _obj.matrix);
      }
      shadowDecalRef.current.instanceMatrix.needsUpdate = true;
    }

    if (treeTrunkRef.current && treeCrownRef.current) {
      for (let i = 0; i < SIDEWALK_TREES.length; i++) {
        const t = SIDEWALK_TREES[i];
        const th = t.h * 0.48;
        _obj.position.set(t.x, 0.09 + th / 2, t.z);
        _obj.rotation.set(0, t.rot, 0);
        _obj.scale.set(1, th, 1);
        _obj.updateMatrix();
        treeTrunkRef.current.setMatrixAt(i, _obj.matrix);

        _obj.position.set(t.x, 0.09 + th + t.r * 0.8, t.z);
        _obj.rotation.set(0.18, t.rot, 0.12);
        _obj.scale.set(t.r * 1.04, t.r * 1.12, t.r * 0.96);
        _obj.updateMatrix();
        treeCrownRef.current.setMatrixAt(i, _obj.matrix);
      }
      treeTrunkRef.current.instanceMatrix.needsUpdate = true;
      treeCrownRef.current.instanceMatrix.needsUpdate = true;
    }

    if (personBodyRef.current && personHeadRef.current) {
      for (let i = 0; i < CROSSWALK_PEOPLE.length; i++) {
        const p = CROSSWALK_PEOPLE[i];
        const baseY = p.z > 3.6 && p.z < 7.2 ? 0.03 : 0.09;
        const torsoH = p.h * 0.78;
        _obj.position.set(p.x, baseY + torsoH / 2, p.z);
        _obj.rotation.set(0, 0, 0);
        _obj.scale.set(1, torsoH, 1);
        _obj.updateMatrix();
        personBodyRef.current.setMatrixAt(i, _obj.matrix);

        _obj.position.set(p.x, baseY + torsoH + 0.028, p.z);
        _obj.scale.setScalar(1);
        _obj.updateMatrix();
        personHeadRef.current.setMatrixAt(i, _obj.matrix);
      }
      personBodyRef.current.instanceMatrix.needsUpdate = true;
      personHeadRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [markingData, decalSpots]);

  useEffect(() => {
    return () => {
      asphalt.dispose();
      paver.dispose();
      warmGlow.dispose();
      contactTex.dispose();
      boxGeo.dispose();
      planeGeo.dispose();
      trunkGeo.dispose();
      crownGeo.dispose();
      bodyGeo.dispose();
      headGeo.dispose();
      if (reflectorObj) {
        reflectorObj.geometry.dispose();
        reflectorObj.dispose();
      }
    };
  }, [asphalt, paver, warmGlow, contactTex, boxGeo, planeGeo, trunkGeo, crownGeo, bodyGeo, headGeo, reflectorObj]);

  // On Home: visible during 00 Hero (p < 0.145) AND 03-04 Context/Horizon (p > 0.60);
  // cleanly hidden during 01 Plan so the glowing apricot blueprint sits pure on dark #1C121B.
  useFrame(() => {
    if (!rootRef.current) return;
    if (hideStreetscape) {
      rootRef.current.visible = false;
      if (poolWrapRef.current) poolWrapRef.current.visible = false;
      return;
    }
    if (isDetail || isProjects) {
      rootRef.current.visible = true;
      rootRef.current.position.y = 0;
      if (poolWrapRef.current) poolWrapRef.current.visible = true;
      if (poleRef.current) poleRef.current.scale.set(1, 1, 1);
      return;
    }
    const p = scrollState.smoothProgress;
    // Continuous scroll-linked retract (0.05..0.19) & reveal (0.56..0.76) — zero sudden pop
    const heroOut = 1 - smoothstep(0.05, 0.19, p);
    const horizonIn = smoothstep(0.56, 0.76, p);
    const reveal = Math.max(heroOut, horizonIn);
    rootRef.current.visible = reveal > 0.015;
    rootRef.current.position.y = -(1 - reveal) * 0.25;
    if (poolWrapRef.current) {
      poolWrapRef.current.visible = reveal > 0.4;
    }
    if (rootRef.current.visible && poleRef.current) {
      poleRef.current.scale.set(1, Math.max(0.001, reveal), 1);
    }
    void _zero;
  });

  return (
    <group ref={rootRef} name="sora-one-streetscape" visible={isDetail}>
      {/* PBR Textured Asphalt Boulevard extending 200 units into horizon fog */}
      <mesh position={[0, 0.015, 5.4]} receiveShadow>
        <boxGeometry args={[200, 0.03, 3.6]} />
        <meshStandardMaterial
          color="#5A4B56"
          map={asphalt.map}
          normalMap={asphalt.normalMap}
          normalScale={new THREE.Vector2(0.75, 0.75)}
          roughnessMap={asphalt.roughnessMap}
          roughness={1}
          metalness={0.08}
        />
      </mesh>

      {/* North raised dusk stone sidewalk & curb bordering the arrival plaza */}
      <mesh position={[0, 0.045, 2.8]} receiveShadow>
        <boxGeometry args={[200, 0.09, 1.6]} />
        <meshStandardMaterial
          color="#B09D97"
          map={paver.map}
          normalMap={paver.normalMap}
          normalScale={new THREE.Vector2(0.45, 0.45)}
          roughnessMap={paver.roughnessMap}
          roughness={1}
          metalness={0}
        />
      </mesh>

      {/* South raised dusk stone sidewalk & waterfront promenade */}
      <mesh position={[0, 0.045, 8.15]} receiveShadow>
        <boxGeometry args={[200, 0.09, 1.9]} />
        <meshStandardMaterial
          color="#A3908B"
          map={paver.map}
          normalMap={paver.normalMap}
          normalScale={new THREE.Vector2(0.45, 0.45)}
          roughnessMap={paver.roughnessMap}
          roughness={1}
          metalness={0}
        />
      </mesh>

      {/* Plum architectural curb trim lines */}
      <mesh position={[0, 0.092, 3.58]} receiveShadow>
        <boxGeometry args={[200, 0.02, 0.07]} />
        <meshStandardMaterial color="#4A3846" roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.092, 7.22]} receiveShadow>
        <boxGeometry args={[200, 0.02, 0.07]} />
        <meshStandardMaterial color="#4A3846" roughness={0.85} />
      </mesh>

      {/* Painted road markings + zebra crosswalk */}
      <instancedMesh
        ref={markingRef}
        args={[boxGeo, undefined, markingData.length]}
        receiveShadow
        raycast={() => null}
      >
        <meshStandardMaterial color="#EBDDD0" roughness={0.9} metalness={0} />
      </instancedMesh>

      {/* Reflective entrance water basin with 4 slim plum coping walls (never a solid black slab!) */}
      <group name="entrance-reflecting-pool">
        <mesh position={[-2.55, 0.125, 1.98]} castShadow receiveShadow>
          <boxGeometry args={[2.75, 0.08, 0.08]} />
          <meshStandardMaterial color="#32212F" roughness={0.72} metalness={0.08} />
        </mesh>
        <mesh position={[-2.55, 0.125, 3.06]} castShadow receiveShadow>
          <boxGeometry args={[2.75, 0.08, 0.08]} />
          <meshStandardMaterial color="#32212F" roughness={0.72} metalness={0.08} />
        </mesh>
        <mesh position={[-3.88, 0.125, 2.52]} castShadow receiveShadow>
          <boxGeometry args={[0.08, 0.08, 1.16]} />
          <meshStandardMaterial color="#32212F" roughness={0.72} metalness={0.08} />
        </mesh>
        <mesh position={[-1.22, 0.125, 2.52]} castShadow receiveShadow>
          <boxGeometry args={[0.08, 0.08, 1.16]} />
          <meshStandardMaterial color="#32212F" roughness={0.72} metalness={0.08} />
        </mesh>
        {reflectorObj ? (
          <group ref={poolWrapRef}>
            <primitive object={reflectorObj} />
          </group>
        ) : (
          // Luminous warm sky-tinted glossy water fallback on mobile
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-2.55, 0.148, 2.52]}>
            <planeGeometry args={[2.55, 1.04]} />
            <meshStandardMaterial
              color="#C49A8E"
              roughness={0.08}
              metalness={0.72}
              envMapIntensity={2.0}
            />
          </mesh>
        )}
      </group>

      {/* Warm Street Lamps (plum poles + HDR emissive apricot heads) */}
      <instancedMesh
        ref={poleRef}
        args={[boxGeo, undefined, LAMP_SPOTS.length * 2]}
        castShadow
        receiveShadow
        raycast={() => null}
      >
        <meshStandardMaterial color="#32212F" roughness={0.55} metalness={0.42} />
      </instancedMesh>
      <instancedMesh
        ref={headLampRef}
        args={[boxGeo, undefined, LAMP_SPOTS.length]}
        raycast={() => null}
      >
        <meshStandardMaterial
          color="#F5C396"
          emissive="#F0A875"
          emissiveIntensity={1.38}
          toneMapped={false}
          roughness={0.28}
        />
      </instancedMesh>

      {/* Soft additive warm apricot ground light pools beneath each lamp */}
      <instancedMesh
        ref={glowRef}
        args={[planeGeo, undefined, LAMP_SPOTS.length]}
        raycast={() => null}
        renderOrder={1}
      >
        <meshBasicMaterial
          map={warmGlow}
          transparent
          opacity={0.85}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </instancedMesh>

      {/* Cars (body + dark cabin + apricot headlights/tail lamps) */}
      <instancedMesh
        ref={carBodyRef}
        args={[boxGeo, undefined, CAR_SPOTS.length]}
        castShadow
        receiveShadow
        raycast={() => null}
      >
        <meshStandardMaterial color="#FFFFFF" roughness={0.4} metalness={0.28} />
      </instancedMesh>
      <instancedMesh
        ref={carCabinRef}
        args={[boxGeo, undefined, CAR_SPOTS.length]}
        castShadow
        raycast={() => null}
      >
        <meshStandardMaterial color="#3A2B37" roughness={0.22} metalness={0.5} />
      </instancedMesh>
      <instancedMesh
        ref={carHeadRef}
        args={[boxGeo, undefined, CAR_SPOTS.length * 2]}
        raycast={() => null}
      >
        <meshStandardMaterial
          color="#FBE4CE"
          emissive="#F0A875"
          emissiveIntensity={1.45}
          toneMapped={false}
        />
      </instancedMesh>
      <instancedMesh
        ref={carTailRef}
        args={[boxGeo, undefined, CAR_SPOTS.length * 2]}
        raycast={() => null}
      >
        <meshStandardMaterial
          color="#B35C54"
          emissive="#C86D5E"
          emissiveIntensity={1.15}
          toneMapped={false}
        />
      </instancedMesh>

      {/* Soft plum contact AO decals under cars, trees & lamp bases */}
      <instancedMesh
        ref={shadowDecalRef}
        args={[planeGeo, undefined, decalSpots.length]}
        raycast={() => null}
      >
        <meshBasicMaterial map={contactTex} transparent opacity={0.8} depthWrite={false} />
      </instancedMesh>

      {/* Streetscape trees (palette-matched warm cream-taupe matte crowns + plum trunks) */}
      <instancedMesh
        ref={treeTrunkRef}
        args={[trunkGeo, undefined, SIDEWALK_TREES.length]}
        castShadow
        receiveShadow
        raycast={() => null}
      >
        <meshStandardMaterial color="#402C39" roughness={0.92} metalness={0} />
      </instancedMesh>
      <instancedMesh
        ref={treeCrownRef}
        args={[crownGeo, undefined, SIDEWALK_TREES.length]}
        castShadow
        receiveShadow
        raycast={() => null}
      >
        <meshStandardMaterial color="#9C847C" roughness={0.92} metalness={0} />
      </instancedMesh>

      {/* Scale human silhouettes crossing the zebra crosswalk & sidewalk */}
      <instancedMesh
        ref={personBodyRef}
        args={[bodyGeo, undefined, CROSSWALK_PEOPLE.length]}
        castShadow
        raycast={() => null}
      >
        <meshStandardMaterial color="#32212F" roughness={0.85} metalness={0} />
      </instancedMesh>
      <instancedMesh
        ref={personHeadRef}
        args={[headGeo, undefined, CROSSWALK_PEOPLE.length]}
        castShadow
        raycast={() => null}
      >
        <meshStandardMaterial color="#32212F" roughness={0.85} metalness={0} />
      </instancedMesh>
    </group>
  );
}
