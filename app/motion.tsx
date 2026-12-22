"use client";

import { useEffect, useRef } from "react";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
const ECG = [
  "M0 100 H55 Q63 100 68 96 T80 100 H104",
  "C120 100 122 84 135 84 S151 100 162 100 H182",
  "L193 113 L205 17 L218 170 L230 89 L239 100 H258",
  "C278 100 285 68 306 68 S332 100 352 100",
  "H408 L420 95 L430 104 L440 100 H752 L764 96 L775 103 L786 100",
  "H846 C867 100 874 79 889 79 S908 100 924 100 H966",
  "L980 115 L993 12 L1006 174 L1019 87 L1029 100 H1052",
  "C1073 100 1076 71 1097 71 S1124 100 1141 100 H1200",
].join(" ");

export function Pulse() {
  const ref = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const wave = ref.current;
    if (!wave) return;
    const title = wave.parentElement?.querySelector("p");
    const media = matchMedia(REDUCED_MOTION);
    let last = -300;
    let waveBeat: Animation | undefined;
    let titleBeat: Animation | undefined;
    const beat = () => {
      const now = performance.now();
      if (media.matches || now - last < 280) return;
      last = now;
      const timing = { duration: 280, easing: "ease-out", composite: "add" } as const;
      waveBeat = wave.animate(
        { transform: ["scaleY(1)", "scaleY(1.3)", "scaleY(1)"] }, timing,
      );
      titleBeat = title?.animate(
        { transform: ["scale(1)", "scale(1.045)", "scale(1)"] }, timing,
      );
    };
    const events = ["wheel", "touchstart", "touchmove"];
    events.forEach((event) => window.addEventListener(event, beat, { passive: true }));
    return () => {
      events.forEach((event) => window.removeEventListener(event, beat));
      waveBeat?.cancel();
      titleBeat?.cancel();
    };
  }, []);

  return (
    <svg
      ref={ref}
      className="vital"
      aria-hidden="true"
      viewBox="0 0 1200 200"
      preserveAspectRatio="none"
      fill="none"
      stroke="url(#ecg)"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <defs>
        <linearGradient id="ecg">
          <stop stopColor="#d8e0ee" />
          <stop offset="1" stopColor="#e4b85f" />
        </linearGradient>
      </defs>
      <path d={ECG} vectorEffect="non-scaling-stroke" strokeWidth="2.5" />
      <path d={ECG} vectorEffect="non-scaling-stroke" strokeWidth="4" pathLength="100" strokeDasharray="12 88" />
      <style>{`
        .vital {
          position: fixed;
          top: 50%;
          left: 50%;
          translate: -50% -50%;
          width: 100vw;
          height: clamp(140px, 24vh, 240px);
          z-index: 2;
          pointer-events: none;
          overflow: visible;
          filter: drop-shadow(0 0 3px #f9ebc887) drop-shadow(0 0 10px #e4b85f66);
          mask-image: linear-gradient(90deg, #000 23%, #0002 33%, #0002 67%, #000 77%);
        }
        @media (max-width: 680px) {
          .vital { mask-image: linear-gradient(90deg, #000 19%, #0002 24%, #0002 76%, #000 81%); }
        }
        @media (prefers-reduced-motion: no-preference) {
          .vital { animation: vitalIn .3s .3s both; }
          .vital > path:last-of-type { animation: vitalScan 1.35s .3s both; }
        }
        @keyframes vitalIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes vitalScan { from { stroke-dashoffset: 12; } to { stroke-dashoffset: -88; } }
      `}</style>
    </svg>
  );
}

const PARTICLES = 5000;
const DURATION = 2400;
const OPACITY = 0.28;

function sampleHelmet(images: HTMLImageElement[]) {
  const stamp = document.createElement("canvas");
  const size = 320;
  stamp.width = stamp.height = size;
  const scan = stamp.getContext("2d");
  if (!scan) return [];
  images.forEach((img, i) => scan.drawImage(img, i * size / 2, 0, size / 2, size));

  // 두 PNG 모두 배경까지 불투명하다. 어두운 바이저의 금속 윤곽과 반사광을 남긴다.
  const pixels = scan.getImageData(0, 0, size, size).data;
  const halves: number[][] = [[], []];
  for (let i = 0; i < pixels.length; i += 4) {
    const n = i / 4;
    const half = n % size < size / 2 ? 0 : 1;
    const light = (pixels[i] + pixels[i + 1] + pixels[i + 2]) / 3;
    if (pixels[i + 3] > 128 && light > (half ? 33 : 55)) halves[half].push(n);
  }

  return halves.flatMap((mask, half) => {
    if (!mask.length) return [];
    const count = PARTICLES / 2;
    return Array.from({ length: count }, (_, i) => {
      const n = mask[Math.floor((i + Math.random()) * mask.length / count)];
      return {
        x: (n % size + 0.5) / size - 0.5,
        y: (Math.floor(n / size) + 0.5) / size - 0.5,
        fromX: Math.random() - 0.5,
        fromY: Math.random() - 0.5,
        delay: Math.random() * 0.14,
        radius: 1 + Math.random() * 1.5,
        color: half ? "#e4b85f" : "#d8e0ee",
        alpha: 0.35 + 0.65 * pixels[n * 4] / 255,
      };
    });
  });
}

function smooth(t: number) {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

export function Dust() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const markRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const mark = markRef.current;
    if (!canvas || !mark) return;
    const media = matchMedia(REDUCED_MOTION);
    const curtain = document.querySelector(".helmetCurtain");
    let frame = 0;
    let stopped = false;

    const finish = () => {
      if (stopped) return;
      stopped = true;
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      media.removeEventListener("change", finish);
      canvas.width = canvas.height = 0;
      mark.style.opacity = String(OPACITY);
    };

    let width = 0, height = 0, size = 0;
    const resize = () => {
      const dpr = Math.min(devicePixelRatio, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      size = mark.getBoundingClientRect().width;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.getContext("2d")?.setTransform(dpr, 0, 0, dpr, width * dpr / 2, height * dpr / 2);
    };

    const begin = async () => {
      if (curtain?.isConnected && getComputedStyle(curtain).visibility !== "hidden") return;
      observer.disconnect();
      const images = Array.from(mark.querySelectorAll("img"));
      try {
        await Promise.all(images.map((img) => img.decode()));
      } catch {
        finish();
        return;
      }
      if (stopped) return;
      const ctx = canvas.getContext("2d");
      const points = sampleHelmet(images);
      if (!ctx || !points.length) return finish();
      resize();
      window.addEventListener("resize", resize);
      const start = performance.now();
      const paint = (now: number) => {
        const t = (now - start) / DURATION;
        if (t >= 1) return finish();
        const fade = smooth((t - 0.68) / 0.32);
        mark.style.opacity = String(OPACITY * fade);
        ctx.clearRect(-width / 2, -height / 2, width, height);
        for (const point of points) {
          const p = smooth((t - point.delay) / 0.68);
          const dx = point.fromX * width - point.x * size;
          const dy = point.fromY * height - point.y * size;
          const turn = p * (1 - p) * 0.55;
          const x = point.x * size + dx * (1 - p) - dy * turn;
          const y = point.y * size + dy * (1 - p) + dx * turn;
          ctx.globalAlpha = point.alpha * (1 - fade);
          ctx.fillStyle = point.color;
          ctx.fillRect(x, y, point.radius, point.radius);
        }
        frame = requestAnimationFrame(paint);
      };
      frame = requestAnimationFrame(paint);
    };

    const observer = new MutationObserver(begin);
    if (media.matches) return finish();
    mark.style.opacity = "0";
    media.addEventListener("change", finish);
    if (curtain) {
      observer.observe(curtain, { attributes: true, attributeFilter: ["style"] });
      if (curtain.parentNode) observer.observe(curtain.parentNode, { childList: true });
    }
    begin();
    return finish;
  }, []);

  return (
    <div className="helmetDust" aria-hidden="true">
      <div className="helmetMark" ref={markRef}>
        <img src="/helmet-left.png" alt="" />
        <img src="/helmet-right.png" alt="" />
      </div>
      <canvas ref={canvasRef} />
      <style>{`
        .helmetDust {
          position: fixed;
          inset: 0;
          z-index: 0;
          pointer-events: none;
          overflow: hidden;
        }
        .helmetDust + .pageReveal { position: relative; z-index: 1; background: transparent; }
        .helmetDust + .pageReveal main { background: transparent; }
        .helmetDust + .pageReveal .ticket.quiz {
          background: linear-gradient(180deg, rgb(24 29 40 / 78%), rgb(15 18 26 / 84%));
          -webkit-backdrop-filter: blur(10px);
          backdrop-filter: blur(10px);
        }
        .helmetDust canvas { position: absolute; inset: 0; width: 100%; height: 100%; opacity: .64; }
        .helmetMark {
          position: absolute;
          left: 50%;
          top: 50%;
          translate: -50% -50%;
          display: flex;
          width: min(146vw, 108vh, 1200px);
          aspect-ratio: 1;
          opacity: 0;
          mask-image: radial-gradient(ellipse 40% 49%, black 65%, transparent 100%);
        }
        .helmetMark img { width: 50%; height: 100%; }
        .helmetMark img:last-child { filter: brightness(1.55) saturate(1.35); }
        @media (prefers-reduced-motion: reduce) {
          .helmetMark { opacity: ${OPACITY}; }
          .helmetDust canvas { display: none; }
        }
      `}</style>
    </div>
  );
}
