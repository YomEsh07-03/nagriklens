"use client";

import { useEffect, useRef, useState } from "react";

export function PinkCursor() {
  const cursorRef = useRef<HTMLDivElement | null>(null);
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(pointer: fine)");
    const reduceMotionQuery = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    );

    const syncCapability = () => {
      setEnabled(mediaQuery.matches && !reduceMotionQuery.matches);
    };

    syncCapability();
    mediaQuery.addEventListener("change", syncCapability);
    reduceMotionQuery.addEventListener("change", syncCapability);

    return () => {
      mediaQuery.removeEventListener("change", syncCapability);
      reduceMotionQuery.removeEventListener("change", syncCapability);
    };
  }, []);

  useEffect(() => {
    if (!enabled) return;

    let targetX = -100;
    let targetY = -100;
    let currentX = -100;
    let currentY = -100;
    let isHoveredInteractive = false;
    let isVisible = false;
    let rafId = 0;

    const interactiveSelector =
      "a, button, input, textarea, select, label, [data-cursor-card='true']";

    const handleMouseMove = (event: MouseEvent) => {
      targetX = event.clientX;
      targetY = event.clientY;
      if (!isVisible) {
        currentX = targetX;
        currentY = targetY;
        isVisible = true;
      }
      const targetNode = event.target as Element | null;
      isHoveredInteractive = Boolean(targetNode?.closest(interactiveSelector));
    };

    const handleMouseLeave = () => {
      isVisible = false;
    };

    const animate = () => {
      currentX += (targetX - currentX) * 0.2;
      currentY += (targetY - currentY) * 0.2;

      const el = cursorRef.current;
      if (el) {
        const scale = isHoveredInteractive ? 2.5 : 1;
        el.style.opacity = isVisible ? "1" : "0";
        el.style.transform = `translate3d(${currentX - 16}px, ${currentY - 16}px, 0) scale(${scale})`;
      }

      rafId = window.requestAnimationFrame(animate);
    };

    window.addEventListener("mousemove", handleMouseMove, { passive: true });
    document.addEventListener("mouseleave", handleMouseLeave);
    rafId = window.requestAnimationFrame(animate);

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseleave", handleMouseLeave);
      window.cancelAnimationFrame(rafId);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <div
      ref={cursorRef}
      aria-hidden="true"
      style={{ opacity: 0 }}
      className="pointer-events-none fixed left-0 top-0 z-50 h-8 w-8 rounded-full bg-[#EC4899] mix-blend-difference transition-opacity duration-150 will-change-transform"
    />
  );
}
