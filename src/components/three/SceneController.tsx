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
    position: new THREE.Vector3(0.05, 13.8, 2.35),
    target: new THREE.Vector3(0.0, 0.0, 0.35),
  },
  // Chapter 1 — Extrusion (sweeping 3/4 orbit as floors stack upward)
  {
    progress: 0.42,
    position: new THREE.Vector3(8.6, 5.2, 8.8),
    target: new THREE.Vector3(0.0, 2.15, 0.0),
  },
  // Chapter 2 — Massing & Context (opposite elevated 3/4 revealing setbacks & urban blocks)
  {
    progress: 0.72,
    position: new THREE.Vector3(-8.4, 6.2, 9.6),
    target: new THREE.Vector3(0.1, 2.65, 0.0),
  },
  // Chapter 3 — Horizon & CTA (calm architectural hero view with clean left/right room)
  {
    progress: 1.0,
    position: new THREE.Vector3(7.9, 3.9, 11.2),
    target: new THREE.Vector3(0.25, 2.85, 0.0),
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
  const { camera, invalidate, size } = useThree();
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

  useFrame((_, rawDelta) => {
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

    // Update integer chapter readout only when crossing chapter thresholds
    const nextChapter: 0 | 1 | 2 | 3 =
      p < 0.25 ? 0 : p < 0.6 ? 1 : p < 0.85 ? 2 : 3;
    setActiveChapter(nextChapter);

    sampleKeyframes(HOME_KEYFRAMES, p, desiredPos.current, desiredTarget.current);

    // Pull camera back gently on portrait mobile viewports to keep full massing framed
    const aspect = size.width / Math.max(1, size.height);
    if (aspect < 0.85) {
      const mobileScale = THREE.MathUtils.clamp(1.0 + (0.85 - aspect) * 1.15, 1.0, 1.52);
      desiredPos.current.sub(desiredTarget.current).multiplyScalar(mobileScale).add(desiredTarget.current);
    }

    if (reducedMotion || !initialized.current) {
      camera.position.copy(desiredPos.current);
      currentTarget.current.copy(desiredTarget.current);
      initialized.current = true;
    } else {
      camera.position.x = THREE.MathUtils.damp(camera.position.x, desiredPos.current.x, 7.5, delta);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, desiredPos.current.y, 7.5, delta);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, desiredPos.current.z, 7.5, delta);
      currentTarget.current.x = THREE.MathUtils.damp(currentTarget.current.x, desiredTarget.current.x, 7.5, delta);
      currentTarget.current.y = THREE.MathUtils.damp(currentTarget.current.y, desiredTarget.current.y, 7.5, delta);
      currentTarget.current.z = THREE.MathUtils.damp(currentTarget.current.z, desiredTarget.current.z, 7.5, delta);
    }

    camera.lookAt(currentTarget.current);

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
    const posDiff = camera.position.distanceTo(desiredPos.current);
    if (progressDiff > 0.0004 || posDiff > 0.003) {
      invalidate();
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
        shadow-camera-left={-11}
        shadow-camera-right={11}
        shadow-camera-top={11}
        shadow-camera-bottom={-11}
        shadow-camera-near={1}
        shadow-camera-far={36}
        shadow-bias={-0.0004}
        shadow-normalBias={0.025}
      />

      <directionalLight
        position={lighting.fillPosition}
        intensity={lighting.fillIntensity}
        color="#F0F0EC"
      />
    </>
  );
}
