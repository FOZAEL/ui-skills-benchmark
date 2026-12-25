"use client";
import { useEffect, useRef, useState } from "react";
import type { Mode, Shot } from "@/lib/types";
import { useMode } from "./mode";

const WIDTH = 1440;

/** A live page at desktop width, scaled to fit its box. People can scroll and click inside it. */
export function LivePage({ src, title, still }: { src: string; title: string; still?: boolean }) {
  const { mode } = useMode(), box = useRef<HTMLDivElement>(null), [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const watch = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  const k = size.w / WIDTH;
  return (
    <div className="shot" ref={box}>
      {k > 0 && (
        <iframe key={mode} src={`${src}?theme=${mode}`} title={title} sandbox="allow-scripts" loading="lazy" tabIndex={still ? -1 : 0}
          style={{ transform: `scale(${k})`, height: Math.ceil(size.h / k), pointerEvents: still ? "none" : "auto" }} />
      )}
    </div>
  );
}

/** A picture of a tested page. Falls back to the live page when it has no picture yet. */
export function PageShot({ shot, alt, only }: { shot: Shot; alt: string; only?: Mode }) {
  if (!shot.thumbs) return <LivePage src={`/o/${shot.id}`} title={alt} still />;
  return (
    <span className={`shot ${only ? `only-${only}` : ""}`}>
      {(["light", "dark"] as const).filter((m) => !only || m === only).map((m) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={m} className={`for-${m}`} src={`/shot/${shot.id}/${m}`} alt={alt} width={1440} height={900} loading="lazy" decoding="async" />
      ))}
    </span>
  );
}
