"use client";

import { useEffect, useRef } from "react";
import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { registerLenis } from "@/lib/scrollToChapter";
import { useSceneStore } from "@/store/useSceneStore";

gsap.registerPlugin(ScrollTrigger);

/**
 * Lenis smooth scrolling on desktop ONLY (fine pointer + width >= 1024 + no reduced motion).
 * Mobile uses native browser scroll.
 * Synchronized directly with gsap.ticker + ScrollTrigger.update (single RAF loop).
 */
export function LenisScrollManager() {
  const lenisRef = useRef<Lenis | null>(null);
  const reducedMotion = useSceneStore((s) => s.reducedMotion);
  const overlayOpen = useSceneStore((s) => s.overlayOpen);

  useEffect(() => {
    ScrollTrigger.config({ ignoreMobileResize: true });

    const isDesktopFinePointer = () =>
      window.matchMedia("(pointer: fine)").matches && window.innerWidth >= 1024;

    if (reducedMotion || !isDesktopFinePointer()) {
      return;
    }

    const lenis = new Lenis({
      duration: 1.05,
      smoothWheel: true,
      syncTouch: false,
      easing: (t) => 1 - Math.pow(1 - t, 3),
    });

    lenisRef.current = lenis;
    registerLenis(lenis);
    lenis.on("scroll", ScrollTrigger.update);

    const tick = (time: number) => {
      lenis.raf(time * 1000);
    };

    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(tick);
      lenis.off("scroll", ScrollTrigger.update);
      registerLenis(null);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, [reducedMotion]);

  // Lock background scroll cleanly when any drawer / bottom sheet is open (prepared for 1B)
  useEffect(() => {
    const lenis = lenisRef.current;
    if (overlayOpen) {
      lenis?.stop();
      document.documentElement.style.overflow = "hidden";
    } else {
      document.documentElement.style.overflow = "";
      lenis?.start();
    }
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, [overlayOpen]);

  return null;
}
