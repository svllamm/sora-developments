"use client";

import { useEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

/**
 * Subtle selective HDR bloom strictly for Desktop Golden Hour mode.
 * High threshold (~1.08) guarantees bloom touches ONLY warm emissive windows & lamp heads,
 * keeping the cream limestone facade and UI crisp and un-washed.
 * Completely unmounted on mobile / touch / low tier.
 */
export function GoldenHourBloom() {
  const { gl, scene, camera, size } = useThree();

  const composerBundle = useMemo(() => {
    const composer = new EffectComposer(gl);
    composer.setPixelRatio(gl.getPixelRatio());
    composer.setSize(size.width, size.height);

    const renderPass = new RenderPass(scene, camera);
    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, size.width), Math.max(1, size.height)),
      0.13, // calm, consistent optical halo across all 360° orbit angles
      0.24, // tight spread so windows & mullions stay razor crisp
      1.18  // high threshold — avoids glare flaring when backlit or viewed straight-on
    );
    const outputPass = new OutputPass();

    composer.addPass(renderPass);
    composer.addPass(bloomPass);
    composer.addPass(outputPass);

    return { composer, bloomPass };
    // Recreate only when gl/scene/camera identity changes; resize handled below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl, scene, camera]);

  useEffect(() => {
    composerBundle.composer.setPixelRatio(gl.getPixelRatio());
    composerBundle.composer.setSize(size.width, size.height);
    composerBundle.bloomPass.setSize(Math.max(1, size.width), Math.max(1, size.height));
  }, [composerBundle, gl, size.width, size.height]);

  useEffect(() => {
    return () => {
      composerBundle.bloomPass.dispose();
      composerBundle.composer.dispose();
    };
  }, [composerBundle]);

  // Priority 1 takes over the final render call for this frame under frameloop="demand"
  useFrame(() => {
    composerBundle.composer.render();
  }, 1);

  return null;
}
