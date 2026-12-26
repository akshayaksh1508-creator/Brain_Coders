"use client";

import { useEffect, useRef } from "react";

interface Mote {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  phase: number;
  twinkle: number;
}

/**
 * Full-bleed moving studio backdrop behind the frosted-glass Paste screen.
 * Uses pure GPU-composited Ken Burns crossfade + warm sunlit sweep + retina bokeh motes.
 */
export function StudioBackdrop() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (motionQuery.matches) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let raf = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let running = !document.hidden;
    let motes: Mote[] = [];

    const seedMotes = (w: number, h: number) => {
      const count = Math.min(44, Math.max(20, Math.round((w * h) / 28000)));
      motes = Array.from({ length: count }, (_, i) => ({
        x: ((i * 173.3) % 1000) / 1000 * w,
        y: ((i * 97.7) % 1000) / 1000 * h,
        r: 1.4 + (i % 5) * 0.95,
        vx: 8 + (i % 4) * 3.8,
        vy: -5 - (i % 3) * 2.6,
        phase: i * 0.85,
        twinkle: 0.9 + (i % 4) * 0.35,
      }));
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seedMotes(width, height);
    };

    const tick = (now: number) => {
      if (!running) return;
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      elapsed += dt;

      ctx.clearRect(0, 0, width, height);
      for (const m of motes) {
        m.x = (m.x + m.vx * dt + width) % width;
        m.y = (m.y + m.vy * dt + Math.sin(elapsed * 0.45 + m.phase) * 3.5 * dt + height) % height;
        const alpha = 0.14 + 0.2 * (0.5 + 0.5 * Math.sin(elapsed * m.twinkle + m.phase));
        const radius = m.r * 3.2;
        const grad = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, radius);
        grad.addColorStop(0, `rgba(255, 249, 232, ${alpha.toFixed(3)})`);
        grad.addColorStop(1, "rgba(255, 249, 232, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(m.x, m.y, radius, 0, Math.PI * 2);
        ctx.fill();
      }
      raf = requestAnimationFrame(tick);
    };

    const start = () => {
      if (running) return;
      running = true;
      lastTime = performance.now();
      raf = requestAnimationFrame(tick);
    };
    const stop = () => {
      running = false;
      cancelAnimationFrame(raf);
      ctx.clearRect(0, 0, width, height);
    };

    const onVisibility = () => {
      if (document.hidden || motionQuery.matches) stop();
      else start();
    };
    const onMotion = () => {
      if (motionQuery.matches) stop();
      else if (!document.hidden) start();
    };

    resize();
    if (running) raf = requestAnimationFrame(tick);
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", onVisibility);
    motionQuery.addEventListener("change", onMotion);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibility);
      motionQuery.removeEventListener("change", onMotion);
    };
  }, []);

  return (
    <div className="studio-backdrop" aria-hidden="true">
      <img
        className="studio-layer studio-pottery"
        src="/backgrounds/pottery.jpg"
        alt=""
        decoding="async"
      />
      <img
        className="studio-layer studio-agency"
        src="/backgrounds/agency.jpg"
        alt=""
        decoding="async"
      />
      <div className="studio-sun-sweep" />
      <canvas ref={canvasRef} className="studio-motes" />
    </div>
  );
}
