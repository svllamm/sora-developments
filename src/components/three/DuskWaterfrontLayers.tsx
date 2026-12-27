"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { scrollState } from "@/lib/scrollRef";
import { useSceneStore } from "@/store/useSceneStore";

/**
 * Sora One calm twilight waterfront bay & continuous south seawall.
 * Removed periodic striped normalMap film after 360° QA caught tiling speckles;
 * now uses a clean, dark calm planar Reflector south of the endless boulevard (desktop)
 * and a dark smooth mirror fallback (mobile), with zero seam across the road.
 */
export function DuskWaterfrontLayers() {
  const routeMode = useSceneStore((s) => s.routeMode);
  const activeProjectSlug = useSceneStore((s) => s.activeProjectSlug);
  const isTouchDevice = useSceneStore((s) => s.isTouchDevice);
  const deviceTier = useSceneStore((s) => s.deviceTier);
  const enableReflector = !isTouchDevice && deviceTier !== "low";

  const rootRef = useRef<THREE.Group | null>(null);
  const waterWrapRef = useRef<THREE.Group | null>(null);

  const isHome = routeMode === "home";
  const isTowerContext =
    isHome ||
    ((routeMode === "projects" || routeMode === "project-detail") &&
      activeProjectSlug === "sora-one");

  const { bayReflector } = useMemo(() => {
    let bayRefl: Reflector | null = null;
    if (enableReflector) {
      const southGeo = new THREE.PlaneGeometry(240, 120);
      bayRefl = new Reflector(southGeo, {
        clipBias: 0.004,
        textureWidth: 512,
        textureHeight: 512,
        color: 0x7a606e,
      });
      bayRefl.rotation.x = -Math.PI / 2;
      bayRefl.position.set(0, 0.018, 69.1);
    }

    return { bayReflector: bayRefl };
  }, [enableReflector]);

  useEffect(() => {
    return () => {
      if (bayReflector) {
        bayReflector.geometry.dispose();
        bayReflector.dispose();
      }
    };
  }, [bayReflector]);

  useFrame(() => {
    if (!rootRef.current) return;
    if (!isTowerContext) {
      rootRef.current.visible = false;
      if (waterWrapRef.current) waterWrapRef.current.visible = false;
      return;
    }
    if (!isHome) {
      rootRef.current.visible = true;
      rootRef.current.position.y = 0;
      if (waterWrapRef.current) waterWrapRef.current.visible = true;
      return;
    }
    const p = scrollState.smoothProgress;
    const retractOut = 1 - THREE.MathUtils.smoothstep(p, 0.05, 0.19);
    const returnIn = THREE.MathUtils.smoothstep(p, 0.56, 0.76);
    const amount = Math.max(retractOut, returnIn);
    const visible = amount > 0.015;
    rootRef.current.visible = visible;
    rootRef.current.position.y = -(1 - amount) * 0.45;
    if (waterWrapRef.current) {
      waterWrapRef.current.visible = visible && amount > 0.08;
    }
  });

  if (!isTowerContext) return null;

  return (
    <group ref={rootRef} name="dusk-waterfront-layers">
      {/* Continuous 200-unit south concrete seawall parallel to the boulevard (NEVER crosses road!) */}
      <mesh position={[0, 0.08, 9.08]} receiveShadow>
        <boxGeometry args={[200, 0.22, 0.36]} />
        <meshStandardMaterial color="#4A3847" roughness={0.76} metalness={0.08} />
      </mesh>

      {/* Warm promenade bollard lights running cleanly along the south seawall edge */}
      {[-24, -18, -12, -9, -6, -3, 0, 3, 6, 9, 12, 15, 18, 24].map((x) => (
        <mesh key={`seawall-dot-${x}`} position={[x, 0.24, 9.08]}>
          <boxGeometry args={[0.08, 0.11, 0.08]} />
          <meshStandardMaterial
            color="#F5C094"
            emissive="#F0A875"
            emissiveIntensity={1.25}
            toneMapped={false}
          />
        </mesh>
      ))}

      {/* Calm, artifact-free twilight bay mirror south of the seawall (zero stripes/dots/stretch) */}
      {bayReflector ? (
        <group ref={waterWrapRef}>
          <primitive object={bayReflector} />
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.024, 69.1]} raycast={() => null}>
            <planeGeometry args={[240, 120]} />
            <meshBasicMaterial color="#1C121B" transparent opacity={0.22} depthWrite={false} />
          </mesh>
        </group>
      ) : (
        <group ref={waterWrapRef}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 69.1]} raycast={() => null}>
            <planeGeometry args={[240, 120]} />
            <meshStandardMaterial
              color="#2A1D29"
              roughness={0.08}
              metalness={0.86}
              envMapIntensity={1.8}
            />
          </mesh>
        </group>
      )}
    </group>
  );
}
