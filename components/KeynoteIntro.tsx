"use client";

import { useEffect, useRef, useState } from "react";

interface FlapStep {
  ch: string;
  orange: boolean;
}

const INTRO_SEQS: FlapStep[][] = [
  [{ ch: "?", orange: false }, { ch: "M", orange: true }, { ch: "A", orange: true }, { ch: "W", orange: false }],
  [{ ch: "?", orange: false }, { ch: "I", orange: true }, { ch: "Y", orange: true }, { ch: "I", orange: false }],
  [{ ch: "?", orange: false }, { ch: "G", orange: true }, { ch: "B", orange: true }, { ch: "L", orange: false }],
  [{ ch: "?", orange: false }, { ch: "H", orange: true }, { ch: "E", orange: true }, { ch: "L", orange: false }],
];

// Carefully timed choreography — brisk, continuous motion with zero dead pause!
const DRUM_START_BASE = 1.02;
const DRUM_STAGGER = 0.13;
const FLIP_DUR = 0.24; // silky mechanical drum cadence
const FINAL_SLAM_AT = DRUM_START_BASE + 3 * DRUM_STAGGER + 3 * FLIP_DUR; // 2.13s exact!
const EXIT_AT_SEC = 3.05; // fades straight into live site as sheen finishes (zero 1s freeze!)
const UNMOUNT_DELAY_MS = 560;
/** The picture is drawn frame by frame, so a slow phone could stretch it to a minute. The clock ends it. */
const LONGEST_MS = 4200;
const FONT = '"Public Sans Variable", "Public Sans", "Segoe UI", system-ui, sans-serif';

/** Plays once per full page load (F5 plays it again; SPA navigation stays instant). */
let introPlayedThisLoad = false;

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const inv = (v: number, a: number, b: number) => clamp((v - a) / (b - a));
const easeOutQuint = (x: number) => 1 - Math.pow(1 - x, 5);
const easeOutCubic = (x: number) => 1 - Math.pow(1 - x, 3);
const easeExpoOut = (x: number) => (x === 1 ? 1 : 1 - Math.pow(2, -10 * x));
const easeExpoInOut = (x: number) =>
  x === 0 ? 0 : x === 1 ? 1 : x < 0.5 ? Math.pow(2, 20 * x - 10) / 2 : (2 - Math.pow(2, -20 * x + 10)) / 2;

function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  c.beginPath();
  c.moveTo(x + rad, y);
  c.arcTo(x + w, y, x + w, y + h, rad);
  c.arcTo(x + w, y + h, x, y + h, rad);
  c.arcTo(x, y + h, x, y, rad);
  c.arcTo(x, y, x + w, y, rad);
  c.closePath();
}

interface Props {
  onRevealStart?: () => void;
}

export function KeynoteIntro({ onRevealStart }: Props = {}) {
  // "waiting" is in the page the server sends, so the first thing on screen is the intro and not the page behind it.
  const [phase, setPhase] = useState<"waiting" | "hidden" | "playing" | "leaving">(introPlayedThisLoad ? "hidden" : "waiting");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const leavingRef = useRef(false);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const leaveTimerRef = useRef<number | null>(null);
  const revealCbRef = useRef(onRevealStart);
  revealCbRef.current = onRevealStart;

  const ensureAudio = () => {
    const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!audioCtxRef.current && AudioCtor) audioCtxRef.current = new AudioCtor();
    if (audioCtxRef.current && audioCtxRef.current.state === "suspended") {
      audioCtxRef.current.resume().catch(() => {});
    }
  };

  const playClack = (pitch = 1, isHeavy = false) => {
    const ac = audioCtxRef.current;
    if (!ac) return;
    if (ac.state === "suspended") ac.resume().catch(() => {});
    const now = ac.currentTime;
    const len = Math.floor(ac.sampleRate * 0.048);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ac.sampleRate * (isHeavy ? 0.011 : 0.0052)));
    }
    const src = ac.createBufferSource();
    src.buffer = buf;
    const filter = ac.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = (isHeavy ? 410 : 1320) * pitch;
    filter.Q.value = isHeavy ? 1.8 : 2.6;
    const gain = ac.createGain();
    gain.gain.setValueAtTime(isHeavy ? 0.3 : 0.13, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.048);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    src.start(now);

    if (isHeavy) {
      const osc = ac.createOscillator();
      const og = ac.createGain();
      osc.frequency.setValueAtTime(116, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.1);
      og.gain.setValueAtTime(0.22, now);
      og.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(og);
      og.connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.13);
    }
  };

  const finish = () => {
    if (leavingRef.current) return;
    leavingRef.current = true;
    introPlayedThisLoad = true;
    revealCbRef.current?.();
    setPhase("leaving");
    leaveTimerRef.current = window.setTimeout(() => setPhase("hidden"), UNMOUNT_DELAY_MS);
  };

  useEffect(() => {
    if (introPlayedThisLoad || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      introPlayedThisLoad = true;
      revealCbRef.current?.();
      setPhase("hidden");
      return;
    }
    setPhase("playing");
  }, []);

  useEffect(() => {
    if (phase === "hidden" || phase === "waiting") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === "Enter" || e.key === " ") finish();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase]);

  useEffect(() => {
    if (phase !== "playing") return;
    // Start with sound always on; if browser autoplay policy suspends Web Audio, resume on first gesture.
    ensureAudio();
    const unlock = () => ensureAudio();
    window.addEventListener("pointerdown", unlock, { passive: true, once: true });
    window.addEventListener("keydown", unlock, { passive: true, once: true });
    const canvas = canvasRef.current;
    if (!canvas) {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      return;
    }
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      return;
    }

    // Pre-bake brushed anodized metal grain (higher detail for macro realism!)
    const brushCanvas = document.createElement("canvas");
    brushCanvas.width = 240;
    brushCanvas.height = 320;
    const bc = brushCanvas.getContext("2d");
    if (bc) {
      for (let y = 0; y < 320; y++) {
        const a = 0.012 + Math.random() * 0.042;
        bc.fillStyle = Math.random() > 0.5 ? `rgba(255,246,235,${a})` : `rgba(0,0,0,${a * 1.45})`;
        bc.fillRect(0, y, 240, 1);
      }
      // Faint micro satin sheen speckles
      for (let i = 0; i < 420; i++) {
        bc.fillStyle = `rgba(255,248,238,${Math.random() * 0.025})`;
        bc.fillRect(Math.random() * 240, Math.random() * 320, 2, 1);
      }
    }

    // Pre-bake subtle 35mm cinema grain (anti-banding)
    const grainCanvas = document.createElement("canvas");
    grainCanvas.width = 220;
    grainCanvas.height = 220;
    const gx = grainCanvas.getContext("2d");
    if (gx) {
      const gi = gx.createImageData(220, 220);
      for (let i = 0; i < gi.data.length; i += 4) {
        const v = 128 + (Math.random() - 0.5) * 58;
        gi.data[i] = v;
        gi.data[i + 1] = v * 0.97;
        gi.data[i + 2] = v * 0.92;
        gi.data[i + 3] = 9;
      }
      gx.putImageData(gi, 0, 0);
    }
    const grainPat = ctx.createPattern(grainCanvas, "repeat");

    let vw = window.innerWidth;
    let vh = window.innerHeight;
    const resize = () => {
      vw = window.innerWidth;
      vh = window.innerHeight;
      // Cap DPR at 1.75 for locked 60fps smoothness on 4K/Retina laptops
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      canvas.width = Math.round(vw * dpr);
      canvas.height = Math.round(vh * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const drawMaskedText = (
      text: string,
      x: number,
      y: number,
      font: string,
      color: string,
      p: number,
      align: CanvasTextAlign = "left",
      travel = 24,
    ) => {
      if (p <= 0.01) return;
      ctx.save();
      ctx.font = font;
      const metrics = ctx.measureText(text);
      const fh = (metrics.actualBoundingBoxAscent || 36) + (metrics.actualBoundingBoxDescent || 12) + 16;
      ctx.beginPath();
      ctx.rect(0, y - fh + 8, vw, fh + 6);
      ctx.clip();
      ctx.globalAlpha = clamp(p * 1.4);
      ctx.fillStyle = color;
      ctx.textAlign = align;
      ctx.textBaseline = "alphabetic";
      ctx.fillText(text, x, y + (1 - p) * travel);
      ctx.restore();
    };

    const drawHalfGlyph = (w: number, h: number, char: string, isTop: boolean, isOrange: boolean, shadeMult: number) => {
      const r = w * 0.128;
      ctx.save();
      ctx.beginPath();
      if (isTop) ctx.rect(-w / 2, -h / 2, w, h / 2 - 1.2);
      else ctx.rect(-w / 2, 1.2, w, h / 2 - 1.2);
      ctx.clip();

      const fg = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
      if (isOrange) {
        fg.addColorStop(0, "#ff9d47");
        fg.addColorStop(0.47, "#fb7c1c");
        fg.addColorStop(0.51, "#e15e05");
        fg.addColorStop(1, "#c44b02");
      } else {
        fg.addColorStop(0, "#3c4657");
        fg.addColorStop(0.46, "#232b38");
        fg.addColorStop(0.51, "#121823");
        fg.addColorStop(1, "#2c3543");
      }
      ctx.fillStyle = fg;
      rr(ctx, -w / 2, -h / 2, w, h, r);
      ctx.fill();

      // Brushed anodized aluminum micro-grain
      ctx.globalAlpha = 0.58;
      ctx.drawImage(brushCanvas, -w / 2, -h / 2, w, h);
      ctx.globalAlpha = 1;

      // Subtle glossy top-flap specular catch
      if (isTop) {
        const gloss = ctx.createLinearGradient(0, -h / 2, 0, -2);
        gloss.addColorStop(0, isOrange ? "rgba(255,244,228,0.28)" : "rgba(236,243,255,0.16)");
        gloss.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = gloss;
        rr(ctx, -w / 2 + 2, -h / 2 + 2, w - 4, h / 2 - 4, r * 0.85);
        ctx.fill();
      }

      // Precision chamfer bevel rim
      ctx.strokeStyle = isOrange ? "rgba(255,238,218,0.4)" : "rgba(226,236,252,0.18)";
      ctx.lineWidth = 1.5;
      rr(ctx, -w / 2 + 1, -h / 2 + 1, w - 2, h - 2, r * 0.94);
      ctx.stroke();

      // Engraved letter with subtle recessed shadow
      ctx.font = `900 ${Math.round(h * 0.55)}px ${FONT}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = isOrange ? "rgba(80,28,0,0.32)" : "rgba(0,0,0,0.48)";
      ctx.fillText(char, 0, h * 0.025 + 2);
      ctx.fillStyle = isOrange ? "#241000" : "#f7f9fd";
      ctx.fillText(char, 0, h * 0.025);

      // Cosine lighting as flap swings through studio key light
      if (shadeMult < 1) {
        ctx.fillStyle = `rgba(6,10,17,${(1 - shadeMult) * 0.72})`;
        ctx.fillRect(-w / 2, -h / 2, w, h);
      } else if (shadeMult > 1) {
        ctx.fillStyle = `rgba(255,246,232,${(shadeMult - 1) * 0.44})`;
        ctx.fillRect(-w / 2, -h / 2, w, h);
      }
      ctx.restore();
    };

    const lastFlapStep = [-1, -1, -1, -1];
    const drawSplitFlapDrum = (
      cx: number,
      cy: number,
      w: number,
      h: number,
      seq: FlapStep[],
      drumT: number,
      keyShift: number,
      shadowA: number,
      orangeGlow: number,
      idx: number,
    ) => {
      const total = seq.length - 1;
      const clamped = clamp(drumT / FLIP_DUR, 0, total);
      const step = Math.min(total - 1, Math.floor(clamped));
      const frac = drumT <= 0 ? 0 : clamped >= total ? 1 : clamped - step;

      const firedStep = Math.floor(clamped + 0.05);
      if (drumT > 0 && firedStep !== lastFlapStep[idx]) {
        if (lastFlapStep[idx] !== -1) playClack(0.92 + idx * 0.09, firedStep === total);
        lastFlapStep[idx] = firedStep;
      }

      const cur = seq[drumT <= 0 ? 0 : clamped >= total ? total : step];
      const nxt = seq[drumT <= 0 ? 0 : clamped >= total ? total : step + 1];

      // Crisp micro squash detent right as final letter locks home!
      const lockT = drumT - total * FLIP_DUR;
      let detentX = 1;
      let detentY = 1;
      if (lockT >= 0 && lockT < 0.16) {
        const s = Math.sin((lockT / 0.16) * Math.PI);
        detentX = 1 + 0.022 * s;
        detentY = 1 - 0.028 * s;
      }

      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(detentX, detentY);

      const r = w * 0.128;

      // Multi-layer slate-tinted ambient occlusion shadows (never muddy pure black!)
      if (shadowA > 0.01) {
        ctx.fillStyle = `rgba(16,23,36,${shadowA * 0.10})`;
        rr(ctx, -w / 2 + 6, -h / 2 + 30, w, h, r * 1.25);
        ctx.fill();
        ctx.fillStyle = `rgba(16,23,36,${shadowA * 0.16})`;
        rr(ctx, -w / 2 + 2, -h / 2 + 15, w, h, r * 1.12);
        ctx.fill();
        ctx.fillStyle = `rgba(16,23,36,${shadowA * 0.24})`;
        rr(ctx, -w / 2, -h / 2 + 7, w, h, r * 1.04);
        ctx.fill();
      }

      // Machined anodized slate outer housing thickness
      const chG = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
      chG.addColorStop(0, "#0f141d");
      chG.addColorStop(0.5, "#364152");
      chG.addColorStop(1, "#090d14");
      ctx.fillStyle = chG;
      rr(ctx, -w / 2 - 2.5, -h / 2 + 8, w + 5, h + 1, r * 1.08);
      ctx.fill();

      // Inner dark mechanical cavity
      ctx.fillStyle = "#04070c";
      rr(ctx, -w / 2, -h / 2, w, h, r);
      ctx.fill();

      // Static top/bottom halves
      const topStep = frac > 0.001 ? nxt : cur;
      const botStep = frac >= 0.999 ? nxt : cur;
      drawHalfGlyph(w, h, topStep.ch, true, topStep.orange, 1.04);
      drawHalfGlyph(w, h, botStep.ch, false, botStep.orange, 0.93);

      // Physically rotating split-half flap with smooth gravity curve + cast shadow
      if (frac > 0.001 && frac < 0.999) {
        if (frac < 0.5) {
          const p = frac * 2;
          const easeG = p * p * (3 - 2 * p) * 0.4 + p * p * 0.6;
          // Deepening shadow cast onto bottom half directly underneath falling flap!
          const shG = ctx.createLinearGradient(0, 0, 0, h / 2);
          shG.addColorStop(0, `rgba(0,0,0,${easeG * 0.62})`);
          shG.addColorStop(1, `rgba(0,0,0,${easeG * 0.16})`);
          ctx.fillStyle = shG;
          ctx.fillRect(-w / 2 + 2, 1.5, w - 4, h / 2 - 3);
          ctx.save();
          ctx.scale(1, Math.max(0.03, Math.cos(easeG * Math.PI * 0.5)));
          drawHalfGlyph(w, h, cur.ch, true, cur.orange, 1 - easeG * 0.56);
          ctx.restore();
        } else {
          const p = (frac - 0.5) * 2;
          const e = 1 - Math.pow(1 - p, 2.8);
          ctx.save();
          ctx.scale(1, Math.max(0.03, Math.cos((1 - e) * Math.PI * 0.5)));
          drawHalfGlyph(w, h, nxt.ch, false, nxt.orange, 0.62 + e * 0.48);
          ctx.restore();
        }
      }

      // Warm tangerine rim glow + center progress line while spinning
      if (orangeGlow > 0.02) {
        ctx.strokeStyle = `rgba(251,124,28,${orangeGlow * 0.68})`;
        ctx.lineWidth = 2;
        rr(ctx, -w / 2, -h / 2, w, h, r);
        ctx.stroke();
        ctx.fillStyle = `rgba(251,124,28,${orangeGlow * 0.85})`;
        ctx.fillRect(-w / 2 + 8, -1.5, (w - 16) * (clamped / total), 3);
      }

      // Recessed center hinge seam
      ctx.fillStyle = "rgba(0,0,0,0.88)";
      ctx.fillRect(-w / 2 + 1, -1.6, w - 2, 3.2);
      ctx.fillStyle = "rgba(226,236,252,0.18)";
      ctx.fillRect(-w / 2 + 1, 1.6, w - 2, 0.9);

      // Machined corner hex screws
      const screwOff = Math.max(9, w * 0.085);
      [
        [-w / 2 + screwOff, -h / 2 + screwOff],
        [w / 2 - screwOff, -h / 2 + screwOff],
        [-w / 2 + screwOff, h / 2 - screwOff],
        [w / 2 - screwOff, h / 2 - screwOff],
      ].forEach(([sx, sy]) => {
        ctx.fillStyle = "rgba(226,236,252,0.2)";
        ctx.beginPath();
        ctx.arc(sx, sy, 2.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(6,10,17,0.68)";
        ctx.beginPath();
        ctx.arc(sx, sy, 1.15, 0, Math.PI * 2);
        ctx.fill();
      });

      // Dual-rivet brushed stainless hinge pins
      const pinH = Math.max(16, h * 0.115);
      [-w / 2 + 4.5, w / 2 - 4.5].forEach((hx) => {
        const pg = ctx.createLinearGradient(hx - 3, -pinH / 2, hx + 3, pinH / 2);
        pg.addColorStop(0, "#77828f");
        pg.addColorStop(0.42, "#dfe6ef");
        pg.addColorStop(1, "#262e3b");
        ctx.fillStyle = pg;
        rr(ctx, hx - 3, -pinH / 2, 6, pinH, 3);
        ctx.fill();
        ctx.fillStyle = "#151b26";
        ctx.beginPath();
        ctx.arc(hx, -pinH * 0.24, 1.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(hx, pinH * 0.24, 1.2, 0, Math.PI * 2);
        ctx.fill();
      });

      // Silky overhead studio softbox sheen
      const sx = keyShift * w;
      if (sx > -w * 1.1 && sx < w * 1.1) {
        ctx.save();
        rr(ctx, -w / 2, -h / 2, w, h, r);
        ctx.clip();
        const sg = ctx.createLinearGradient(sx - 64, -h / 2, sx + 64, h / 2);
        sg.addColorStop(0, "rgba(255,250,242,0)");
        sg.addColorStop(0.48, "rgba(255,250,242,0.18)");
        sg.addColorStop(0.52, "rgba(255,252,248,0.26)");
        sg.addColorStop(1, "rgba(255,250,242,0)");
        ctx.fillStyle = sg;
        ctx.fillRect(-w / 2, -h / 2, w, h);
        ctx.restore();
      }
      ctx.restore();
    };

    // Smooth delta-clamped timeline so frame 1 never jumps!
    let elapsed = 0;
    let lastNow = performance.now();
    let raf = 0;

    const dark = document.documentElement.dataset.theme === "dark";
    const from = dark ? [13, 19, 29] : [19, 26, 38];
    const frame = (now: number) => {
      const dt = Math.min(elapsed < 0.1 ? 0.034 : 0.1, Math.max(0, (now - lastNow) / 1000));
      lastNow = now;
      elapsed += dt;
      const t = elapsed;

      // Seamless lighting transition: deep slate macro studio -> the page's own stage colour
      const dayP = easeExpoInOut(inv(t, 1.35, 2.75));
      // It ends on the same stage colour as the page behind it, in light or dark.
      const [r, g, b] = dark ? [17, 23, 34] : [232, 235, 240];
      ctx.fillStyle = `rgb(${Math.round(lerp(from[0], r, dayP))},${Math.round(lerp(from[1], g, dayP))},${Math.round(lerp(from[2], b, dayP))})`;
      ctx.fillRect(0, 0, vw, vh);

      const cxCenter = vw / 2;
      const cyCenter = vh / 2;

      // Cool studio key light behind drums
      const keyG = ctx.createRadialGradient(cxCenter, cyCenter, 30, cxCenter, cyCenter, Math.max(vw, vh) * 0.54);
      keyG.addColorStop(0, `rgba(243,248,255,${lerp(0.24, dark ? 0.1 : 0.58, dayP)})`);
      keyG.addColorStop(0.48, `rgba(122,150,196,${lerp(0.11, 0.035, dayP)})`);
      keyG.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = keyG;
      ctx.fillRect(0, 0, vw, vh);

      // Soft studio edge vignette (matches reference video)
      if (dayP < 0.98) {
        const vg = ctx.createRadialGradient(cxCenter, cyCenter, Math.min(vw, vh) * 0.22, cxCenter, cyCenter, Math.max(vw, vh) * 0.65);
        vg.addColorStop(0, "rgba(0,0,0,0)");
        vg.addColorStop(1, `rgba(${dark ? "0,0,0" : "6,10,17"},${(1 - dayP) * 0.66})`);
        ctx.fillStyle = vg;
        ctx.fillRect(0, 0, vw, vh);
      } else {
        const floorVig = ctx.createRadialGradient(cxCenter, cyCenter, Math.min(vw, vh) * 0.28, cxCenter, cyCenter, Math.max(vw, vh) * 0.65);
        floorVig.addColorStop(0, "rgba(0,0,0,0)");
        floorVig.addColorStop(1, dark ? "rgba(0,0,0,0.24)" : "rgba(122,136,162,0.16)");
        ctx.fillStyle = floorVig;
        ctx.fillRect(0, 0, vw, vh);
      }

      // Responsive tile geometry — never clips on narrow or wide screens!
      const maxGroupW = Math.min(vw * 0.78, 620);
      const tileGap = Math.max(10, Math.round(maxGroupW * 0.022));
      const tileW = Math.min(138, Math.max(60, (maxGroupW - tileGap * 3) / 4));
      const tileH = Math.round(tileW * 1.5);
      const groupW = tileW * 4 + tileGap * 3;
      const groupLeft = cxCenter - groupW / 2;

      // Smooth 100mm macro pullback (2.55x on W hinge -> 1.0x full composition!)
      // Zero ctx.filter blur -> locked silky 60fps!
      const pullP = easeExpoInOut(inv(t, 0.55, 2.38));
      const camZoom = lerp(2.55, 1.0, pullP);
      const focusX = lerp(groupLeft + tileW * 0.16, cxCenter, pullP);
      const focusY = cyCenter;

      // Perfectly synced desk recoil right when Drum 4 ("L") locks flat!
      const slamDt = t - FINAL_SLAM_AT;
      const microDip = slamDt >= 0 && slamDt < 0.24 ? Math.sin((slamDt / 0.24) * Math.PI) * 2.5 : 0;

      ctx.save();
      ctx.translate(cxCenter, cyCenter);
      ctx.scale(camZoom, camZoom);
      ctx.translate(-focusX, -focusY);

      for (let i = 0; i < 4; i++) {
        const tx = groupLeft + i * (tileW + tileGap) + tileW / 2;
        const drumT = Math.max(0, t - (DRUM_START_BASE + i * DRUM_STAGGER));
        const activeSpin = drumT > 0 && drumT < 3 * FLIP_DUR ? Math.sin((drumT / (3 * FLIP_DUR)) * Math.PI) : 0;
        // Continuous smooth studio softbox pass: macro graze -> flip highlight -> daylight sheen hold!
        const keyShift =
          t < 1.3
            ? lerp(-1.15, 1.25, inv(t, 0, 1.3)) - i * 0.18
            : lerp(-1.25, 1.45, easeOutCubic(inv(t, 2.0, 3.05))) - i * 0.24;

        drawSplitFlapDrum(
          tx,
          cyCenter + microDip,
          tileW,
          tileH,
          INTRO_SEQS[i],
          drumT,
          keyShift,
          lerp(0.32, 1.0, dayP),
          activeSpin,
          i,
        );
      }
      ctx.restore();

      // Exact matching video typography (baseline-masked reveals, zero clipping!)
      const topY = cyCenter - tileH * 0.5;
      const botY = cyCenter + tileH * 0.5;

      // Small BriefReady header mark above composition
      const brP = easeOutQuint(inv(t, 1.98, 2.55));
      if (brP > 0.01) {
        ctx.save();
        ctx.globalAlpha = brP;
        const badgeX = cxCenter - 58;
        const badgeY = Math.max(46, topY - 82);
        ctx.fillStyle = "#fb7c1c";
        ctx.beginPath();
        ctx.arc(badgeX, badgeY, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#241000";
        ctx.font = `900 14.5px ${FONT}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("B", badgeX, badgeY + 1);
        ctx.fillStyle = dark ? "#eef4fd" : "#1c1d1f";
        ctx.font = `800 16.5px ${FONT}`;
        ctx.textAlign = "left";
        ctx.fillText("BriefReady", badgeX + 20, badgeY + 0.5);
        ctx.restore();
      }

      // Full exact editorial line: "We" [W][I][L][L] "take deposits later." / "An assumption became a promise."
      const weSize = Math.round(clamp(tileW * 0.3, 24, 38));
      const postSize = Math.round(clamp(tileW * 0.32, 26, 40));
      drawMaskedText("We", groupLeft, topY - 22, `800 ${weSize}px ${FONT}`, dark ? "#eef4fd" : "#1c1d1f", easeOutQuint(inv(t, 1.92, 2.48)), "left", 24);
      drawMaskedText(
        "take deposits later.",
        groupLeft,
        botY + postSize + 18,
        `800 ${postSize}px ${FONT}`,
        dark ? "#eef4fd" : "#1c1d1f",
        easeOutQuint(inv(t, 2.04, 2.62)),
        "left",
        26,
      );
      drawMaskedText(
        "An assumption became a promise.",
        groupLeft,
        botY + postSize + 50,
        `800 ${Math.round(clamp(tileW * 0.14, 14, 18))}px ${FONT}`,
        dark ? "#f5ab71" : "#9f4312",
        easeOutQuint(inv(t, 2.2, 2.78)),
        "left",
        18,
      );

      // Soft optical veil fade at very start (replaces jerky ctx.filter blur for locked 60fps!)
      const openVeil = 1 - easeOutCubic(inv(t, 0, 0.58));
      if (openVeil > 0.01) {
        ctx.fillStyle = `rgba(10,15,24,${openVeil * 0.55})`;
        ctx.fillRect(0, 0, vw, vh);
      }

      // Subtle 35mm grain finish
      if (grainPat) {
        ctx.fillStyle = grainPat;
        ctx.fillRect(0, 0, vw, vh);
      }

      if (t >= EXIT_AT_SEC) {
        finish();
        return;
      }
      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    const limit = window.setTimeout(finish, LONGEST_MS);
    return () => {
      window.clearTimeout(limit);
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, [phase]);

  useEffect(() => {
    return () => {
      if (leaveTimerRef.current) clearTimeout(leaveTimerRef.current);
      if (audioCtxRef.current) audioCtxRef.current.close().catch(() => {});
    };
  }, []);

  if (phase === "hidden") return null;
  const waiting = phase === "waiting";

  return (
    <div
      className={`keynote-intro${waiting ? " is-waiting" : phase === "leaving" ? " is-leaving" : ""}`}
      data-testid="keynote-intro"
      aria-label="BriefReady intro animation"
      onClick={finish}
    >
      <canvas ref={canvasRef} className="keynote-canvas" aria-hidden="true" />
      {!waiting && (
        <div className="keynote-controls" onClick={(e) => e.stopPropagation()}>
          <button type="button" className="keynote-pill" onClick={finish}>
            Skip intro →
          </button>
        </div>
      )}
    </div>
  );
}
