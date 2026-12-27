"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer, OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";
import { getDefaultProject, getProjectBySlug } from "@/data";
import { scrollState, subscribeSceneInvalidate } from "@/lib/scrollRef";
import { isSoraGoldenMode } from "@/lib/themeScope";
import { useSceneStore } from "@/store/useSceneStore";
import { GoldenHourSky, SKY_PRESETS } from "./GoldenHourSky";
import { GoldenHourBloom } from "./GoldenHourBloom";

interface CameraKeyframe {
  progress: number;
  position: THREE.Vector3;
  target: THREE.Vector3;
}

const _mobileHeroPos = new THREE.Vector3(-4.4, 3.8, 28.0);
const _mobileHeroTgt = new THREE.Vector3(0.0, -1.95, 0.0);

const HOME_KEYFRAMES: CameraKeyframe[] = [
  // 00 Hero: golden sweet-spot — tower clear of navbar + shimmering bay water foreground
  {
    progress: 0.0,
    position: new THREE.Vector3(-9.4, 3.15, 16.4),
    target: new THREE.Vector3(0.05, 1.95, 0.6),
  },
  // 0.12 Transition pullback: widens gently as top floors retract so crown NEVER clips under header
  {
    progress: 0.12,
    position: new THREE.Vector3(-6.2, 8.8, 19.2),
    target: new THREE.Vector3(0.0, 1.75, 0.2),
  },
  // 01 Plan: overhead drafting table showing luminous apricot lines on dark #1C121B ground
  {
    progress: 0.25,
    position: new THREE.Vector3(0.05, 14.2, 2.35),
    target: new THREE.Vector3(0.0, 0.0, 0.35),
  },
  // 02 Extrude: low heroic angle matching dusk horizon depth
  {
    progress: 0.5,
    position: new THREE.Vector3(10.0, 3.45, 12.0),
    target: new THREE.Vector3(0.0, 2.55, 0.0),
  },
  // 03 Context: elevated framing with tower positioned LEFT clear of right-side text & chapter rail
  {
    progress: 0.75,
    position: new THREE.Vector3(-10.4, 4.15, 13.6),
    target: new THREE.Vector3(0.0, 3.0, 0.0),
  },
  // 04 Horizon: wide dusk waterfront finale
  {
    progress: 1.0,
    position: new THREE.Vector3(9.4, 3.15, 14.0),
    target: new THREE.Vector3(0.2, 2.9, 0.0),
  },
];

function sampleKeyframes(
  keyframes: CameraKeyframe[],
  p: number,
  outPos: THREE.Vector3,
  outTarget: THREE.Vector3
): void {
  const clamped = Math.max(0, Math.min(1, p));
  for (let i = 0; i < keyframes.length - 1; i++) {
    const a = keyframes[i];
    const b = keyframes[i + 1];
    if (clamped >= a.progress && clamped <= b.progress) {
      const span = b.progress - a.progress;
      const rawT = span > 0 ? (clamped - a.progress) / span : 0;
      const t = rawT * rawT * (3 - 2 * rawT);
      outPos.lerpVectors(a.position, b.position, t);
      outTarget.lerpVectors(a.target, b.target, t);
      return;
    }
  }
  const last = keyframes[keyframes.length - 1];
  outPos.copy(last.position);
  outTarget.copy(last.target);
}

/**
 * Single-writer camera rig:
 * - On Home: scroll-driven keyframes via smooth damping.
 * - On Project Details: OrbitControls owns the camera, with one-shot elevated
 *   top-angle transitions when selecting a floor (cancelled immediately on user drag).
 */
export function SceneController() {
  const { invalidate, size } = useThree();
  const routeMode = useSceneStore((s) => s.routeMode);
  const activeProjectSlug = useSceneStore((s) => s.activeProjectSlug);
  const selectedFloorIndex = useSceneStore((s) => s.selectedFloorIndex);
  const cameraResetNonce = useSceneStore((s) => s.cameraResetNonce);
  const sheetMode = useSceneStore((s) => s.sheetMode);
  const reducedMotion = useSceneStore((s) => s.reducedMotion);
  const shadowMapSize = useSceneStore((s) => s.shadowMapSize);
  const isTouchDevice = useSceneStore((s) => s.isTouchDevice);
  const deviceTier = useSceneStore((s) => s.deviceTier);
  const setActiveChapter = useSceneStore((s) => s.setActiveChapter);

  const keyLightRef = useRef<THREE.DirectionalLight | null>(null);
  const controlsRef = useRef<OrbitControlsImpl | null>(null);

  const desiredPos = useRef(new THREE.Vector3());
  const desiredTarget = useRef(new THREE.Vector3());
  const currentTarget = useRef(new THREE.Vector3(0, 0, 0.35));
  const initialized = useRef(false);
  const transitioningRef = useRef(false);

  const isDetail = routeMode === "project-detail";
  const isProjects = routeMode === "projects";
  const isAbout = routeMode === "about";
  const isContact = routeMode === "contact";

  const activeProject =
    isDetail || isProjects
      ? getProjectBySlug(activeProjectSlug) ?? getDefaultProject()
      : getDefaultProject();
  const { lighting, floors } = activeProject;
  const isCantilever = activeProject.archetype === "cantilever";
  const goldenMode = isSoraGoldenMode(routeMode, activeProjectSlug);
  const bloomActive = goldenMode && !isTouchDevice && deviceTier !== "low";
  const goldenSunPos: [number, number, number] = [13, 5.6, 8.2];

  // Pre-compute each floor's top elevation for accurate top-angled focus framing
  const floorTopElevations = useMemo(() => {
    let cursor = 0;
    const out: number[] = [];
    for (const f of floors) {
      out.push(cursor + f.massing.height * 0.62);
      cursor += f.massing.height;
    }
    return out;
  }, [floors]);

  // Subscribe external scroll updates to wake frameloop="demand"
  useEffect(() => {
    const unsub = subscribeSceneInvalidate(() => {
      invalidate();
    });
    invalidate();
    return unsub;
  }, [invalidate]);

  useEffect(() => {
    initialized.current = false;
    invalidate();
  }, [size.width, size.height, invalidate]);

  // Trigger camera framing whenever route, floor, or reset changes
  useEffect(() => {
    const aspect = size.width / Math.max(1, size.height);
    const isPortrait = aspect < 0.85;

    if (isProjects) {
      // Right-shifted low-angle hero showcase so BOTH sky gradient and full building shine
      const isCantileverView = activeProject.archetype === "cantilever";
      const dist = isPortrait ? (isCantileverView ? 2.48 : 2.2) : isCantileverView ? 1.2 : 1.12;
      const rightOffset = isPortrait ? 0 : isCantileverView ? -2.65 : -2.35;
      const targetY = isPortrait ? (isCantileverView ? -0.95 : -0.35) : isCantileverView ? 2.55 : 2.95;
      const basePos = new THREE.Vector3(
        9.2 * dist,
        (isPortrait ? 3.5 : 3.7) * dist,
        11.8 * dist
      );
      const baseTgt = new THREE.Vector3(0, targetY, 0);
      const fwdX = baseTgt.x - basePos.x;
      const fwdZ = baseTgt.z - basePos.z;
      const len = Math.hypot(fwdX, fwdZ) || 1;
      const rX = -fwdZ / len;
      const rZ = fwdX / len;

      desiredTarget.current.set(baseTgt.x + rX * rightOffset, baseTgt.y, baseTgt.z + rZ * rightOffset);
      desiredPos.current.set(basePos.x + rX * rightOffset, basePos.y, basePos.z + rZ * rightOffset);
      transitioningRef.current = true;
      invalidate();
      return;
    }

    if (isAbout) {
      // Quiet low-elevated angle showcasing ALL exploded slabs + dusk sky clear of the left copy
      const rightOffset = isPortrait ? 0 : -2.65;
      const basePos = new THREE.Vector3(isPortrait ? 14.5 : 13.6, isPortrait ? 5.8 : 5.0, isPortrait ? 16.5 : 16.8);
      const baseTgt = new THREE.Vector3(0, isPortrait ? 4.0 : 4.2, 0);
      const fwdX = baseTgt.x - basePos.x;
      const fwdZ = baseTgt.z - basePos.z;
      const len = Math.hypot(fwdX, fwdZ) || 1;
      const rX = -fwdZ / len;
      const rZ = fwdX / len;

      desiredTarget.current.set(baseTgt.x + rX * rightOffset, baseTgt.y, baseTgt.z + rZ * rightOffset);
      desiredPos.current.set(basePos.x + rX * rightOffset, basePos.y, basePos.z + rZ * rightOffset);
      transitioningRef.current = true;
      invalidate();
      return;
    }

    if (isContact) {
      // Clean oblique top-down drafting table view over the floorplan lines
      desiredTarget.current.set(isPortrait ? 0 : -1.9, 0, 0.25);
      desiredPos.current.set(isPortrait ? 0.1 : -1.65, isPortrait ? 14.2 : 11.8, isPortrait ? 3.2 : 2.9);
      transitioningRef.current = true;
      invalidate();
      return;
    }

    if (!isDetail) {
      transitioningRef.current = false;
      invalidate();
      return;
    }

    if (selectedFloorIndex === null) {
      const isCantilever = activeProject.archetype === "cantilever";
      const isGoldenDetail = isSoraGoldenMode(routeMode, activeProjectSlug);
      const mobileDist = isPortrait
        ? isCantilever
          ? 1.65
          : isGoldenDetail
          ? 1.62
          : 1.38
        : isCantilever
        ? 1.18
        : isGoldenDetail
        ? 1.24
        : 1.0;
      desiredTarget.current.set(0, isCantilever ? 2.25 : isGoldenDetail ? 2.35 : isPortrait ? 2.5 : 2.75, isGoldenDetail ? 1.1 : 0);
      desiredPos.current.set(
        8.6 * mobileDist,
        (isCantilever ? 4.4 : isGoldenDetail ? 4.55 : 5.1) * mobileDist,
        (isGoldenDetail ? 12.2 : 10.6) * mobileDist
      );
    } else {
      const floor = floors[selectedFloorIndex];
      const topY = floorTopElevations[selectedFloorIndex] ?? 2.0;
      const offsetX = floor?.massing.offsetX ?? 0;
      const offsetZ = floor?.massing.offsetZ ?? 0;
      const span = Math.max(floor?.massing.width ?? 3, floor?.massing.depth ?? 3);
      const wideFactor = Math.max(1, span / 3.4);

      const peekLiftOffset = isPortrait && sheetMode === "peek" ? 1.15 : 0;
      const desktopDrawerOffset = !isPortrait && sheetMode !== "closed" ? 1.15 : 0;

      const dist = (isPortrait ? 11.4 : 10.2) * wideFactor;
      // Sit right at 56° (compatible with OrbitControls minPolarAngle 55° so nothing fights user drag)
      const polar = THREE.MathUtils.degToRad(56);
      const azimuth = THREE.MathUtils.degToRad(36);
      const horiz = Math.sin(polar) * dist;

      const rightX = Math.cos(azimuth);
      const rightZ = -Math.sin(azimuth);

      desiredTarget.current.set(
        offsetX + rightX * desktopDrawerOffset,
        topY - peekLiftOffset,
        offsetZ + rightZ * desktopDrawerOffset
      );

      desiredPos.current.set(
        desiredTarget.current.x + Math.sin(azimuth) * horiz,
        desiredTarget.current.y + Math.cos(polar) * dist,
        desiredTarget.current.z + Math.cos(azimuth) * horiz
      );
    }

    transitioningRef.current = true;
    invalidate();
  }, [
    isDetail,
    isProjects,
    isAbout,
    isContact,
    routeMode,
    activeProjectSlug,
    activeProject.archetype,
    selectedFloorIndex,
    cameraResetNonce,
    sheetMode,
    floors,
    floorTopElevations,
    size.width,
    size.height,
    invalidate,
  ]);

  useFrame((state, rawDelta) => {
    const cam = state.camera;
    const delta = Math.min(rawDelta, 0.05);

    if (isProjects || isAbout || isContact) {
      if (keyLightRef.current) {
        const sunPos =
          goldenMode && !isCantilever ? goldenSunPos : lighting.keyPosition;
        keyLightRef.current.position.set(sunPos[0], sunPos[1], sunPos[2]);
      }
      if (transitioningRef.current) {
        if (reducedMotion || !initialized.current) {
          cam.position.copy(desiredPos.current);
          currentTarget.current.copy(desiredTarget.current);
          initialized.current = true;
          transitioningRef.current = false;
        } else {
          cam.position.set(
            THREE.MathUtils.damp(cam.position.x, desiredPos.current.x, 5.5, delta),
            THREE.MathUtils.damp(cam.position.y, desiredPos.current.y, 5.5, delta),
            THREE.MathUtils.damp(cam.position.z, desiredPos.current.z, 5.5, delta)
          );
          currentTarget.current.set(
            THREE.MathUtils.damp(currentTarget.current.x, desiredTarget.current.x, 5.5, delta),
            THREE.MathUtils.damp(currentTarget.current.y, desiredTarget.current.y, 5.5, delta),
            THREE.MathUtils.damp(currentTarget.current.z, desiredTarget.current.z, 5.5, delta)
          );
          const posDiff = cam.position.distanceTo(desiredPos.current);
          const tgtDiff = currentTarget.current.distanceTo(desiredTarget.current);
          if (posDiff < 0.01 && tgtDiff < 0.01) {
            cam.position.copy(desiredPos.current);
            currentTarget.current.copy(desiredTarget.current);
            transitioningRef.current = false;
          } else {
            state.invalidate();
          }
        }
        cam.lookAt(currentTarget.current);
      }
      return;
    }

    if (isDetail) {
      const controls = controlsRef.current;

      if (keyLightRef.current) {
        keyLightRef.current.position.set(
          goldenMode ? goldenSunPos[0] : lighting.keyPosition[0],
          goldenMode ? goldenSunPos[1] : lighting.keyPosition[1],
          goldenMode ? goldenSunPos[2] : lighting.keyPosition[2]
        );
      }

      if (transitioningRef.current) {
        if (reducedMotion) {
          cam.position.copy(desiredPos.current);
          if (controls) {
            controls.target.copy(desiredTarget.current);
            controls.update();
          } else {
            cam.lookAt(desiredTarget.current);
          }
          transitioningRef.current = false;
        } else {
          cam.position.set(
            THREE.MathUtils.damp(cam.position.x, desiredPos.current.x, 7.5, delta),
            THREE.MathUtils.damp(cam.position.y, desiredPos.current.y, 7.5, delta),
            THREE.MathUtils.damp(cam.position.z, desiredPos.current.z, 7.5, delta)
          );
          if (controls) {
            controls.target.set(
              THREE.MathUtils.damp(controls.target.x, desiredTarget.current.x, 7.5, delta),
              THREE.MathUtils.damp(controls.target.y, desiredTarget.current.y, 7.5, delta),
              THREE.MathUtils.damp(controls.target.z, desiredTarget.current.z, 7.5, delta)
            );
            controls.update();
          } else {
            cam.lookAt(desiredTarget.current);
          }

          const posDiff = cam.position.distanceTo(desiredPos.current);
          const tgtDiff = controls
            ? controls.target.distanceTo(desiredTarget.current)
            : 0;

          if (posDiff < 0.01 && tgtDiff < 0.01) {
            cam.position.copy(desiredPos.current);
            controls?.target.copy(desiredTarget.current);
            controls?.update();
            transitioningRef.current = false;
          } else {
            state.invalidate();
          }
        }
      }
      return;
    }

    // Home scroll-driven camera choreography
    const targetP = scrollState.progress;
    if (reducedMotion || !initialized.current) {
      scrollState.smoothProgress = targetP;
    } else {
      scrollState.smoothProgress = THREE.MathUtils.damp(
        scrollState.smoothProgress,
        targetP,
        6.5,
        delta
      );
    }

    const p = scrollState.smoothProgress;
    const nextChapter: 0 | 1 | 2 | 3 | 4 =
      p < 0.145 ? 0 : p < 0.38 ? 1 : p < 0.63 ? 2 : p < 0.87 ? 3 : 4;
    setActiveChapter(nextChapter);

    sampleKeyframes(HOME_KEYFRAMES, p, desiredPos.current, desiredTarget.current);

    const w = state.size.width;
    const h = Math.max(1, state.size.height);
    const aspect = w / h;
    if (aspect < 0.85) {
      const mobileScale = THREE.MathUtils.clamp(1.08 + (0.85 - aspect) * 1.15, 1.08, 1.62);
      if (p < 0.145) {
        // Dedicated portrait Hero framing: lit Sora One centered squarely above bottom hero copy
        const tMobile = THREE.MathUtils.smoothstep(p, 0.0, 0.145);
        desiredPos.current.lerpVectors(_mobileHeroPos, desiredPos.current, tMobile);
        desiredTarget.current.lerpVectors(_mobileHeroTgt, desiredTarget.current, tMobile);
      } else {
        const bottomOffset = THREE.MathUtils.smoothstep(p, 0.62, 1.0) * 1.35;
        desiredTarget.current.y -= bottomOffset;
        desiredPos.current
          .sub(desiredTarget.current)
          .multiplyScalar(mobileScale)
          .add(desiredTarget.current);
      }
    } else {
      // On Desktop: smoothly hold hero right-shift down as camera rises toward Plan so crown never clips
      const ch0Shift = (1 - THREE.MathUtils.smoothstep(p, 0.04, 0.16)) * 3.1;
      const ch2Shift =
        THREE.MathUtils.smoothstep(p, 0.38, 0.48) *
        (1 - THREE.MathUtils.smoothstep(p, 0.56, 0.68)) *
        2.35;
      const ch3Shift =
        THREE.MathUtils.smoothstep(p, 0.63, 0.73) *
        (1 - THREE.MathUtils.smoothstep(p, 0.81, 0.91)) *
        -2.75;
      const ch4Shift = THREE.MathUtils.smoothstep(p, 0.84, 1.0) * 2.7;
      const totalShift = ch0Shift + ch2Shift + ch3Shift + ch4Shift;
      if (Math.abs(totalShift) > 0.001) {
        const fwdX = desiredTarget.current.x - desiredPos.current.x;
        const fwdZ = desiredTarget.current.z - desiredPos.current.z;
        const len = Math.hypot(fwdX, fwdZ) || 1;
        // right = normalize(forward x up) = (-fwdZ/len, 0, fwdX/len)
        const rightX = -fwdZ / len;
        const rightZ = fwdX / len;
        desiredTarget.current.x -= rightX * totalShift;
        desiredTarget.current.z -= rightZ * totalShift;
        desiredPos.current.x -= rightX * totalShift;
        desiredPos.current.z -= rightZ * totalShift;
      }
    }

    if (reducedMotion || !initialized.current) {
      cam.position.copy(desiredPos.current);
      currentTarget.current.copy(desiredTarget.current);
      initialized.current = true;
    } else {
      cam.position.set(
        THREE.MathUtils.damp(cam.position.x, desiredPos.current.x, 7.5, delta),
        THREE.MathUtils.damp(cam.position.y, desiredPos.current.y, 7.5, delta),
        THREE.MathUtils.damp(cam.position.z, desiredPos.current.z, 7.5, delta)
      );
      currentTarget.current.set(
        THREE.MathUtils.damp(currentTarget.current.x, desiredTarget.current.x, 7.5, delta),
        THREE.MathUtils.damp(currentTarget.current.y, desiredTarget.current.y, 7.5, delta),
        THREE.MathUtils.damp(currentTarget.current.z, desiredTarget.current.z, 7.5, delta)
      );
    }

    cam.lookAt(currentTarget.current);

    if (keyLightRef.current) {
      const angle = THREE.MathUtils.lerp(0.65, goldenMode ? 1.05 : 2.05, p);
      const radius = 14.0;
      keyLightRef.current.position.set(
        Math.cos(angle) * radius,
        THREE.MathUtils.lerp(goldenMode ? 9.5 : 16, goldenMode ? 5.6 : 11.5, p),
        Math.sin(angle) * radius
      );
    }

    const progressDiff = Math.abs(targetP - scrollState.smoothProgress);
    const posDiff = cam.position.distanceTo(desiredPos.current);
    if (progressDiff > 0.0004 || posDiff > 0.003) {
      state.invalidate();
    } else {
      scrollState.smoothProgress = targetP;
    }
  });

  const isHomeRoute = true; // Unified twilight dusk system across all pages
  const skyPalette = isAbout
    ? SKY_PRESETS.duskHero
    : isCantilever
    ? SKY_PRESETS.cantilever
    : SKY_PRESETS.duskHero;

  return (
    <>
      <color attach="background" args={[skyPalette.horizon]} />
      <fog
        attach="fog"
        args={[skyPalette.horizon, 20, 52]}
      />
      <GoldenHourSky bloomActive={bloomActive} palette={skyPalette} />

      {/* Baked single-frame studio dome matched to deep plum twilight (Home) or Golden Hour */}
      <Environment
        resolution={128}
        frames={1}
        environmentIntensity={isHomeRoute ? 0.56 : goldenMode ? 0.72 : isCantilever ? 0.44 : 0.68}
      >
        <Lightformer
          form="rect"
          intensity={isHomeRoute ? 1.5 : goldenMode ? 1.8 : 2.6}
          color={isHomeRoute ? "#593B52" : goldenMode ? "#6E4B5A" : "#FFFFFF"}
          position={[0, 12, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[32, 32, 1]}
        />
        <Lightformer
          form="rect"
          intensity={isHomeRoute ? 2.15 : goldenMode ? 3.2 : 2.4}
          color={isHomeRoute ? "#E0A684" : goldenMode ? "#F4BC8E" : "#F5F5F2"}
          position={[14, 5, 14]}
          rotation={[0, -Math.PI * 0.75, 0]}
          scale={[24, 16, 1]}
        />
        <Lightformer
          form="rect"
          intensity={isHomeRoute ? 1.25 : goldenMode ? 1.6 : 1.3}
          color={isHomeRoute ? "#947084" : goldenMode ? "#C99482" : "#DFDFDA"}
          position={[-14, 5, 14]}
          rotation={[0, Math.PI * 0.75, 0]}
          scale={[24, 16, 1]}
        />
        <Lightformer
          form="rect"
          intensity={isHomeRoute ? 0.95 : goldenMode ? 1.4 : 1.0}
          color={isHomeRoute ? "#B68272" : goldenMode ? "#E6A57E" : "#CFCFC9"}
          position={[0, 5, -16]}
          rotation={[0, 0, 0]}
          scale={[30, 16, 1]}
        />
        <Lightformer
          form="rect"
          intensity={isHomeRoute ? 0.48 : 0.55}
          color={isHomeRoute ? "#362333" : goldenMode ? "#4B3543" : "#9A9A94"}
          position={[0, -8, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[32, 32, 1]}
        />
      </Environment>

      {/* Lifted twilight ambience on Home so road, curbs, trees & silhouettes stay detailed */}
      <ambientLight
        intensity={isHomeRoute ? 0.32 : goldenMode ? 0.24 : lighting.ambientIntensity}
        color={isHomeRoute ? "#BFA0B2" : goldenMode ? "#F2D5C2" : "#FFFFFF"}
      />
      <hemisphereLight
        args={
          isHomeRoute
            ? ["#997288", "#352432", 0.62]
            : goldenMode
            ? ["#B88284", "#4A3442", 0.52]
            : [
                isCantilever ? "#F2F2EE" : "#F5F5F2",
                isCantilever ? "#6B6B65" : "#A8A8A2",
                isCantilever ? 0.28 : 0.42,
              ]
        }
      />

      <directionalLight
        ref={keyLightRef}
        position={isCantilever && (isDetail || isProjects) ? lighting.keyPosition : goldenSunPos}
        intensity={isHomeRoute ? 1.72 : isCantilever && (isDetail || isProjects) ? 3.65 : 2.85}
        color={isHomeRoute ? "#E8CEC9" : isCantilever && (isDetail || isProjects) ? "#F5C49E" : "#F9C79B"}
        castShadow={shadowMapSize > 0}
        shadow-mapSize={[shadowMapSize || 1024, shadowMapSize || 1024]}
        shadow-camera-left={-13}
        shadow-camera-right={13}
        shadow-camera-top={11}
        shadow-camera-bottom={-11}
        shadow-camera-near={1}
        shadow-camera-far={44}
        shadow-bias={isCantilever ? -0.0003 : -0.0004}
        shadow-normalBias={isCantilever ? 0.02 : 0.032}
        shadow-radius={isCantilever ? 1.0 : 2.8}
      />

      {/* Warm apricot horizon rim bounce on Home shadow planes */}
      <directionalLight
        position={lighting.fillPosition}
        intensity={isHomeRoute ? 0.48 : isCantilever && (isDetail || isProjects) ? 0.36 : 0.65}
        color={isHomeRoute ? "#F0A875" : "#A38294"}
      />

      {bloomActive && <GoldenHourBloom />}

      {isDetail && (
        <OrbitControls
          ref={controlsRef}
          makeDefault
          enablePan={false}
          enableDamping={!reducedMotion}
          dampingFactor={0.08}
          minDistance={7.5}
          maxDistance={19.5}
          minPolarAngle={THREE.MathUtils.degToRad(55)}
          maxPolarAngle={THREE.MathUtils.degToRad(85)}
          onStart={() => {
            // User always wins: cancel any automated floor-focus flight on drag/zoom
            transitioningRef.current = false;
          }}
          onChange={() => {
            invalidate();
          }}
        />
      )}
    </>
  );
}
