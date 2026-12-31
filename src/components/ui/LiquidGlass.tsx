"use client";

import {
  type CSSProperties,
  type ReactNode,
  Fragment,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";

export type LiquidGlassProps = {
  children?: ReactNode;
  className?: string;
  style?: CSSProperties;
  radius?: number; // corner roundness
  bezel?: number; // width of the curved rim
  depth?: number; // how far the rim bends the background
  zoom?: number; // magnification of what is behind
  fringe?: number; // rainbow chromatic edge
  blur?: number; // frost amount
  interactive?: boolean; // springy Apple Liquid Glass scale on hover/press
};

interface DisplacementMapResult {
  url: string;
  scale: number;
  w: number;
  h: number;
}

// Full 1:1 optical SDF displacement map matching the exact crystal-clear Apple Liquid Glass rim:
// red = horizontal shift, green = vertical shift, 128 = none.
function makeMap(
  w: number,
  h: number,
  radius: number,
  bezel: number,
  depth: number,
  zoom: number
): DisplacementMapResult | null {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const img = ctx.createImageData(w, h);
  const data = img.data;
  const hw = w / 2;
  const hh = h / 2;
  const r = Math.min(Math.max(radius, bezel), hw, hh);
  const mag = 1 / zoom - 1;
  const scale = 2 * (depth + Math.max(hw, hh) * Math.abs(mag)) || 1;
  const invScale255 = 255 / scale;
  const safeBezel = Math.max(bezel, 1);

  let offset = 0;
  for (let y = 0; y < h; y++) {
    const py = y + 0.5 - hh;
    const absPy = Math.abs(py);
    const qy = absPy - hh + r;
    const oy = qy > 0 ? qy : 0;
    const sy = py > 0 ? 1 : py < 0 ? -1 : 0;

    for (let x = 0; x < w; x++) {
      const px = x + 0.5 - hw;
      const absPx = Math.abs(px);
      const qx = absPx - hw + r;
      const ox = qx > 0 ? qx : 0;
      const sx = px > 0 ? 1 : px < 0 ? -1 : 0;

      const len = Math.hypot(ox, oy);
      const maxQ = qx > qy ? qx : qy;
      const inside = r - len - (maxQ < 0 ? maxQ : 0);
      const t = 1 - Math.min(Math.max(inside / safeBezel, 0), 1);
      const bend = depth * t * t;

      const nx = len ? ox / len : qx > qy ? 1 : 0;
      const ny = len ? oy / len : qx > qy ? 0 : 1;

      const dx = px * mag - sx * nx * bend;
      const dy = py * mag - sy * ny * bend;

      data[offset] = 128 + dx * invScale255;
      data[offset + 1] = 128 + dy * invScale255;
      data[offset + 2] = 128;
      data[offset + 3] = 255;
      offset += 4;
    }
  }

  ctx.putImageData(img, 0, 0);
  return { url: canvas.toDataURL(), scale, w, h };
}

// Keep only red, only green, only blue for razor-sharp prismatic chromatic edge dispersion
const CHANNELS = [
  "1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0",
  "0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0",
  "0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0",
] as const;

export default function LiquidGlass({
  children,
  className = "",
  style,
  radius = 34,
  bezel = 30,
  depth = 46,
  zoom = 1.09,
  fringe = 0.18,
  blur = 0.9,
  interactive = false,
}: LiquidGlassProps) {
  const ref = useRef<HTMLDivElement>(null);
  const lastSizeRef = useRef<{ w: number; h: number }>({ w: 0, h: 0 });
  const id = "lg" + useId().replace(/\W/g, "");
  const [map, setMap] = useState<DisplacementMapResult | null>(null);

  useEffect(() => {
    // Only Chromium (Chrome, Edge, Brave) executes SVG filters inside backdrop-filter
    if (typeof navigator === "undefined" || !/Chrome\//.test(navigator.userAgent)) {
      return;
    }
    const el = ref.current;
    if (!el) return;

    let rafId = 0;
    const regenerate = () => {
      const w = Math.round(el.offsetWidth);
      const h = Math.round(el.offsetHeight);
      if (w < 8 || h < 8) return;
      if (lastSizeRef.current.w === w && lastSizeRef.current.h === h) return;
      lastSizeRef.current = { w, h };
      setMap(makeMap(w, h, radius, bezel, depth, zoom));
    };

    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(regenerate);
    });

    lastSizeRef.current = { w: 0, h: 0 };
    regenerate();
    observer.observe(el);

    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [radius, bezel, depth, zoom]);

  const backdrop = map
    ? `url(#${id}) blur(${blur}px) saturate(1.75)`
    : "blur(14px) saturate(1.85)";

  return (
    <div
      ref={ref}
      className={`glass ${interactive ? "glass-interactive" : ""} ${className}`}
      style={{
        ...style,
        borderRadius: radius,
        backdropFilter: backdrop,
        WebkitBackdropFilter: backdrop,
      }}
    >
      {map && (
        <svg
          width="0"
          height="0"
          style={{ position: "absolute", pointerEvents: "none" }}
          aria-hidden="true"
        >
          <filter
            id={id}
            filterUnits="userSpaceOnUse"
            x="0"
            y="0"
            width={map.w}
            height={map.h}
            colorInterpolationFilters="sRGB"
          >
            <feImage
              href={map.url}
              x="0"
              y="0"
              width={map.w}
              height={map.h}
              preserveAspectRatio="none"
              result="map"
            />
            {CHANNELS.map((values, i) => (
              <Fragment key={i}>
                <feDisplacementMap
                  in="SourceGraphic"
                  in2="map"
                  scale={map.scale * (1 + (1 - i) * fringe)}
                  xChannelSelector="R"
                  yChannelSelector="G"
                />
                <feColorMatrix type="matrix" values={values} result={`c${i}`} />
              </Fragment>
            ))}
            <feBlend in="c0" in2="c1" mode="screen" result="c01" />
            <feBlend in="c01" in2="c2" mode="screen" />
          </filter>
        </svg>
      )}
      {children}
    </div>
  );
}
