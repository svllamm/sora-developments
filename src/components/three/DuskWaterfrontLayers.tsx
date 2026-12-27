"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { scrollState } from "@/lib/scrollRef";
import { useSceneStore } from "@/store/useSceneStore";

function hash01(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

interface SkylineTower {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
}

const _obj = new THREE.Object3D();

/**
 * Twilight waterfront depth layers for Home Hero & Horizon:
 * 1. Far soft atmospheric city skyline silhouettes + faint warm apricot window specks
 * 2. Dark concrete seawall embankment wrapping south boulevard & west quay
 * 3. Wide reflective twilight bay water sitting ABOVE ground y=0 so reflections of the
 *    glowing tower, street lamps, and wispy dusk clouds command the foreground & left flank.
 */
export function DuskWaterfrontLayers() {
  const routeMode = useSceneStore((s) => s.routeMode);
  const activeProjectSlug = useSceneStore((s) => s.activeProjectSlug);
  const isTouchDevice = useSceneStore((s) => s.isTouchDevice);
  const deviceTier = useSceneStore((s) => s.deviceTier);
  const enableReflector = !isTouchDevice && deviceTier !== "low";

  const rootRef = useRef<THREE.Group | null>(null);
  const skylineRef = useRef<THREE.InstancedMesh | null>(null);
  const cityLightsRef = useRef<THREE.InstancedMesh | null>(null);
  const waterWrapRef = useRef<THREE.Group | null>(null);

  const isHome = routeMode === "home";
  const isTowerContext =
    isHome ||
    ((routeMode === "projects" || routeMode === "project-detail") &&
      activeProjectSlug === "sora-one");

  const {
    boxGeo,
    skylineData,
    lightSpecs,
    bayReflector,
    westReflector,
  } = useMemo(() => {
    const box = new THREE.BoxGeometry(1, 1, 1);

    // Sweeping distant metropolitan skyline pushed back into dusk haze so it frames without dominating
    const towers: SkylineTower[] = [];
    const lights: Array<{ x: number; y: number; z: number; sx: number; sy: number }> = [];

    for (let i = 0; i < 64; i++) {
      const t = i / 63;
      const angle = THREE.MathUtils.lerp(-Math.PI * 0.96, -Math.PI * 0.04, t);
      const radius = 33 + hash01(i * 11 + 3) * 16;
      const x = Math.cos(angle) * radius + (hash01(i * 7) - 0.5) * 4;
      const z = Math.sin(angle) * radius - 6;
      const w = 1.4 + hash01(i * 13 + 1) * 2.4;
      const d = 1.4 + hash01(i * 17 + 5) * 2.4;
      const h = 1.2 + Math.pow(hash01(i * 23 + 9), 1.65) * 7.8;
      towers.push({ x, z, w, d, h });

      // Subtle warm apricot horizon specks facing the bay
      const rows = Math.floor(h * 1.35);
      const cols = Math.max(2, Math.floor(w * 1.4));
      for (let r = 1; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (hash01(i * 97 + r * 19 + c * 7) > 0.84) {
            lights.push({
              x: x - w * 0.36 + (c / Math.max(1, cols - 1)) * w * 0.72,
              y: 0.4 + (r / Math.max(1, rows)) * (h - 0.65),
              z: z + d * 0.53,
              sx: 0.13 + hash01(r + c * 3) * 0.1,
              sy: 0.09,
            });
          }
        }
      }
    }

    // Reflective twilight water ABOVE ground plane y=0 (was buried at y=-0.025 before!)
    let bayRefl: Reflector | null = null;
    let westRefl: Reflector | null = null;
    if (enableReflector) {
      // Wide foreground bay right in front of the south seawall (z = 9.08 -> 65)
      const southGeo = new THREE.PlaneGeometry(130, 56);
      bayRefl = new Reflector(southGeo, {
        clipBias: 0.004,
        textureWidth: 512,
        textureHeight: 512,
        color: 0x765c6c,
      });
      bayRefl.rotation.x = -Math.PI / 2;
      bayRefl.position.set(0, 0.018, 37.1);

      // Expansive left/west waterfront bay wrapping around the promenade edge (x = -65 -> -9.5)
      const sideGeo = new THREE.PlaneGeometry(56, 62);
      westRefl = new Reflector(sideGeo, {
        clipBias: 0.004,
        textureWidth: 512,
        textureHeight: 512,
        color: 0x705666,
      });
      westRefl.rotation.x = -Math.PI / 2;
      westRefl.position.set(-37.5, 0.019, -21.8);
    }

    return {
      boxGeo: box,
      skylineData: towers,
      lightSpecs: lights,
      bayReflector: bayRefl,
      westReflector: westRefl,
    };
  }, [enableReflector]);

  useEffect(() => {
    if (skylineRef.current) {
      for (let i = 0; i < skylineData.length; i++) {
        const s = skylineData[i];
        _obj.position.set(s.x, s.h / 2 - 0.05, s.z);
        _obj.rotation.set(0, 0, 0);
        _obj.scale.set(s.w, s.h, s.d);
        _obj.updateMatrix();
        skylineRef.current.setMatrixAt(i, _obj.matrix);
      }
      skylineRef.current.instanceMatrix.needsUpdate = true;
    }

    if (cityLightsRef.current) {
      for (let i = 0; i < lightSpecs.length; i++) {
        const l = lightSpecs[i];
        _obj.position.set(l.x, l.y, l.z);
        _obj.rotation.set(0, 0, 0);
        _obj.scale.set(l.sx, l.sy, 0.04);
        _obj.updateMatrix();
        cityLightsRef.current.setMatrixAt(i, _obj.matrix);
      }
      cityLightsRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [skylineData, lightSpecs]);

  useEffect(() => {
    return () => {
      boxGeo.dispose();
      if (bayReflector) {
        bayReflector.geometry.dispose();
        bayReflector.dispose();
      }
      if (westReflector) {
        westReflector.geometry.dispose();
        westReflector.dispose();
      }
    };
  }, [boxGeo, bayReflector, westReflector]);

  useFrame(() => {
    if (!rootRef.current) return;
    if (!isTowerContext) {
      rootRef.current.visible = false;
      if (waterWrapRef.current) waterWrapRef.current.visible = false;
      return;
    }
    if (!isHome) {
      rootRef.current.visible = true;
      if (waterWrapRef.current) waterWrapRef.current.visible = true;
      return;
    }
    const p = scrollState.smoothProgress;
    const heroOn = p < 0.145;
    const horizonOn = p > 0.6;
    const visible = heroOn || horizonOn;
    rootRef.current.visible = visible;
    if (waterWrapRef.current) waterWrapRef.current.visible = visible;
  });

  if (!isTowerContext) return null;

  return (
    <group ref={rootRef} name="dusk-waterfront-layers">
      {/* Far distant city skyline silhouettes melting smoothly into plum twilight fog */}
      <instancedMesh
        ref={skylineRef}
        args={[boxGeo, undefined, skylineData.length]}
        raycast={() => null}
      >
        <meshStandardMaterial color="#271A26" roughness={0.96} metalness={0} />
      </instancedMesh>

      {/* Sparse distant apricot window specks */}
      {lightSpecs.length > 0 && (
        <instancedMesh
          ref={cityLightsRef}
          args={[boxGeo, undefined, lightSpecs.length]}
          raycast={() => null}
        >
          <meshBasicMaterial color="#F0B589" transparent opacity={0.58} />
        </instancedMesh>
      )}

      {/* Dark concrete seawall embankment bordering south boulevard & west waterfront quay */}
      <mesh position={[3.2, 0.08, 9.08]} receiveShadow>
        <boxGeometry args={[28, 0.22, 0.34]} />
        <meshStandardMaterial color="#30222E" roughness={0.78} metalness={0.08} />
      </mesh>
      <mesh position={[-9.5, 0.08, -2.2]} receiveShadow>
        <boxGeometry args={[0.34, 0.22, 22.8]} />
        <meshStandardMaterial color="#30222E" roughness={0.78} metalness={0.08} />
      </mesh>

      {/* Promenade warm bollard lights marking the seawall water edge */}
      {[-9, -6, -3, 0, 3, 6, 9, 12].map((x) => (
        <mesh key={`seawall-dot-${x}`} position={[x, 0.24, 9.08]}>
          <boxGeometry args={[0.075, 0.1, 0.075]} />
          <meshStandardMaterial
            color="#F5C094"
            emissive="#F0A875"
            emissiveIntensity={1.35}
            toneMapped={false}
          />
        </mesh>
      ))}
      {[-12, -8, -4, 0, 4, 7].map((z) => (
        <mesh key={`quay-dot-${z}`} position={[-9.5, 0.24, z]}>
          <boxGeometry args={[0.075, 0.1, 0.075]} />
          <meshStandardMaterial
            color="#F5C094"
            emissive="#F0A875"
            emissiveIntensity={1.3}
            toneMapped={false}
          />
        </mesh>
      ))}

      {/* Dark reflective twilight bay water (ABOVE ground y=0 so real reflections shine!) */}
      {bayReflector && westReflector ? (
        <group ref={waterWrapRef}>
          <primitive object={bayReflector} />
          <primitive object={westReflector} />
          {/* Gentle moody depth tint so water reads deep, dark & wet without hiding reflections */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.024, 37.1]} raycast={() => null}>
            <planeGeometry args={[130, 56]} />
            <meshBasicMaterial color="#181018" transparent opacity={0.28} depthWrite={false} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-37.5, 0.025, -21.8]} raycast={() => null}>
            <planeGeometry args={[56, 62]} />
            <meshBasicMaterial color="#181018" transparent opacity={0.26} depthWrite={false} />
          </mesh>
        </group>
      ) : (
        // Mobile dark mirror-gloss twilight water fallback (zero extra render target cost)
        <group ref={waterWrapRef}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 37.1]} raycast={() => null}>
            <planeGeometry args={[130, 56]} />
            <meshStandardMaterial
              color="#211722"
              roughness={0.07}
              metalness={0.82}
              envMapIntensity={1.9}
            />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-37.5, 0.021, -21.8]} raycast={() => null}>
            <planeGeometry args={[56, 62]} />
            <meshStandardMaterial
              color="#211722"
              roughness={0.07}
              metalness={0.82}
              envMapIntensity={1.9}
            />
          </mesh>
        </group>
      )}
    </group>
  );
}
