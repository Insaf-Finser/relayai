
"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

export default function PreviewMotion({
  children,
}: {
  children: ReactNode;
}) {
  const rootRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const root = rootRef.current;
    const preview = root?.querySelector<HTMLElement>(
      ".relay-preview-scroll-tilt",
    );

    if (!root || !preview) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    const ctx = gsap.context(() => {
      gsap.set(preview, {
        transformPerspective: 1800,
        transformOrigin: "50% 0%",
        transformStyle: "preserve-3d",
        rotationX: -18,
        rotationY: -1.5,
        rotationZ: -0.4,
        willChange: "transform",
      });

      gsap.to(preview, {
        rotationX: 0,
        rotationY: 0,
        rotationZ: 0,
        ease: "none",
        scrollTrigger: {
          trigger: root,
          start: "top bottom",
          end: "45% 50%",
          scrub: true,
          invalidateOnRefresh: true,
        },
      });
    }, root);

    return () => ctx.revert();
  }, []);

  return (
    <div
      ref={rootRef}
      className="relative w-full"
      style={{
        filter:
          "drop-shadow(0 -24px 30px rgba(91, 74, 224, 0.20)) drop-shadow(0 32px 38px rgba(20, 24, 31, 0.16))",
      }}
    >
      {children}
    </div>
  );
}
