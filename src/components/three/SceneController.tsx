"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { towerProject } from "@/data/projects/tower";
import { scrollState, subscribeSceneInvalidate } from "@/lib/scrollRef";
import { useSceneStore } from "@/store/useSceneStore";

interface CameraKeyframe {
  progress: number;
  position: THREE.Vector3;
  target: THREE.Vector3;
}

const HOME_KEYFRAMES: CameraKeyframe[] = [
  // Chapter 0 — Plan (nearly top-down reading of the 2D floorplan)
  {
    progress: 0.0,
    position: new THREE.Vector3(0.05, 14.2, 2.35),
    target: new THREE.Vector3(0.0, 0.0, 0.35),
  },
  // Chapter 1 — Extrusion (sweeping 3/4 orbit as floors stack upward)
  {
    progress: 0.33,
    position: new THREE.Vector3(9.4, 5.5, 9.6),
    target: new THREE.Vector3(0.0, 2.25, 0.0),
  },
  // Chapter 2 — Massing & Context (wide elevated 3/4 so crown never clips under navbar)
  {
    progress: 0.67,
    position: new THREE.Vector3(-10.2, 7.2, 12.6),
    target: new THREE.Vector3(0.0, 2.95, 0.0),
  },
  // Chapter 3 — Horizon & CTA (calm hero framing with generous breathing room)
  {
    progress: 1.0,
    position: new THREE.Vector3(8.8, 4.4, 12.4),
    target: new THREE.Vector3(0.2, 2.8, 0.0),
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
 * Owns camera choreography and monochrome lighting sweep inside frameloop="demand".
 * Wakes on scroll updates and stops calling invalidate() once damped values settle.
 */
export function SceneController() {
  const { invalidate, size } = useThree();
  const reducedMotion = useSceneStore((s) => s.reducedMotion);
  const shadowMapSize = useSceneStore((s) => s.shadowMapSize);
  const setActiveChapter = useSceneStore((s) => s.setActiveChapter);

  const keyLightRef = useRef<THREE.DirectionalLight | null>(null);
  const desiredPos = useRef(new THREE.Vector3());
  const desiredTarget = useRef(new THREE.Vector3());
  const currentTarget = useRef(new THREE.Vector3(0, 0, 0.35));
  const initialized = useRef(false);

  const { lighting } = towerProject;

  // Subscribe external scroll updates to wake the demand frameloop immediately
  useEffect(() => {
    const unsub = subscribeSceneInvalidate(() => {
      invalidate();
    });
    invalidate();
    return unsub;
  }, [invalidate]);

  // Adjust framing cleanly on narrow portrait mobile screens so the tower never clips
  useEffect(() => {
    initialized.current = false;
    invalidate();
  }, [size.width, size.height, invalidate]);

  useFrame((state, rawDelta) => {
    const cam = state.camera;
    const delta = Math.min(rawDelta, 0.05);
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

    // Update integer chapter readout aligned with the 4 equal 100dvh chapters
    const nextChapter: 0 | 1 | 2 | 3 =
      p < 0.2 ? 0 : p < 0.52 ? 1 : p < 0.84 ? 2 : 3;
    setActiveChapter(nextChapter);

    sampleKeyframes(HOME_KEYFRAMES, p, desiredPos.current, desiredTarget.current);

    // Pull camera back on portrait mobile and lower target slightly near the end
    // so the full tower floats clearly above the bottom editorial CTA card
    const aspect = state.size.width / Math.max(1, state.size.height);
    if (aspect < 0.85) {
      const mobileScale = THREE.MathUtils.clamp(1.08 + (0.85 - aspect) * 1.15, 1.08, 1.62);
      const bottomOffset = THREE.MathUtils.smoothstep(p, 0.55, 1.0) * 1.35;
      desiredTarget.current.y -= bottomOffset;
      desiredPos.current
        .sub(desiredTarget.current)
        .multiplyScalar(mobileScale)
        .add(desiredTarget.current);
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

    // Directional monochrome sun sweeps across the tower during scroll
    if (keyLightRef.current) {
      const angle = THREE.MathUtils.lerp(0.65, 2.05, p);
      const radius = 12.5;
      keyLightRef.current.position.set(
        Math.cos(angle) * radius,
        THREE.MathUtils.lerp(16, 11.5, p),
        Math.sin(angle) * radius
      );
    }

    // Keep waking frameloop="demand" only while motion has not yet settled
    const progressDiff = Math.abs(targetP - scrollState.smoothProgress);
    const posDiff = cam.position.distanceTo(desiredPos.current);
    if (progressDiff > 0.0004 || posDiff > 0.003) {
      state.invalidate();
    } else {
      scrollState.smoothProgress = targetP;
    }
  });

  return (
    <>
      <color attach="background" args={[lighting.background]} />
      <fog attach="fog" args={[lighting.fog, lighting.fogNear, lighting.fogFar]} />

      <ambientLight intensity={lighting.ambientIntensity} color="#FFFFFF" />
      <hemisphereLight args={["#FFFFFF", "#CFCFC9", 0.55]} />

      <directionalLight
        ref={keyLightRef}
        position={lighting.keyPosition}
        intensity={lighting.keyIntensity}
        color="#FFFFFF"
        castShadow={shadowMapSize > 0}
        shadow-mapSize={[shadowMapSize || 1024, shadowMapSize || 1024]}
        shadow-camera-left={-9.5}
        shadow-camera-right={9.5}
        shadow-camera-top={9.5}
        shadow-camera-bottom={-9.5}
        shadow-camera-near={1}
        shadow-camera-far={34}
        shadow-bias={-0.0005}
        shadow-normalBias={0.04}
        shadow-radius={2}
      />

      <directionalLight
        position={lighting.fillPosition}
        intensity={lighting.fillIntensity}
        color="#F0F0EC"
      />
    </>
  );
}
