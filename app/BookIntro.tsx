"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import s from "./page.module.css";

type Pen = CanvasRenderingContext2D;
const clamp = (n: number) => Math.min(1, Math.max(0, n));
const ease = (n: number) => 1 - (1 - clamp(n)) ** 3;

// Project the two page blocks around the spine. The inner leaves trail
// the covers, bending less as they settle. Units match the 1536 × 1024 art.
function openBook(ctx: Pen, ms: number) {
  ctx.save();
  ctx.translate(755, 884);
  ctx.save();
  ctx.scale(480 + 260 * ease(ms / 800), 42);
  const shadow = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  shadow.addColorStop(0, "#54270e55");
  shadow.addColorStop(1, "#54270e00");
  ctx.fillStyle = shadow;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    for (let i = 6; i >= 0; i--) {
      const t = ease((ms - i * 32) / 825);
      const angle = (1 - t) * (0.85 + i * 0.052);
      const width = (753 - i * 6) * Math.cos(angle);
      const lift = 365 * Math.sin(angle) + i * 8;
      const bow = 22 + i * 10 + Math.sin(Math.PI * t) * 36;
      ctx.beginPath();
      ctx.moveTo(-2, -i * 6);
      ctx.bezierCurveTo(width * .21, -bow, width * .72, -lift - bow, width, -lift);
      ctx.lineTo(width * .89, -lift - 428);
      ctx.bezierCurveTo(width * .7, -lift - bow - 428, width * .2, -bow - 422, -2, -422);
      ctx.closePath();
      const shade = ctx.createLinearGradient(0, 0, width, 0);
      shade.addColorStop(0, "#bc8051");
      shade.addColorStop(.18, "#fae4bf");
      shade.addColorStop(.7, "#fff9e9");
      shade.addColorStop(1, "#edcba0");
      ctx.fillStyle = i ? shade : "#a8321e";
      ctx.strokeStyle = i ? "#b07843" : "#862c1a";
      ctx.lineWidth = i ? 2 : 19;
      ctx.lineJoin = "round";
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
}

// Sky regions around each printed crane and the stagger before takeoff.
const flock = [
  [1317, 11, 196, 145, 0],
  [1180, 92, 135, 88, 115],
  [1278, 182, 104, 69, 220],
  [1086, 141, 99, 76, 305],
  [1033, 203, 64, 51, 390],
];

function hidePrintedBirds(ctx: Pen, ms: number) {
  for (const [x, y, w, h, delay] of flock) {
    const t = clamp((ms - 570 - delay) / 1240);
    const blend = clamp((t - .76) / .24);
    ctx.save();
    ctx.globalAlpha = 1 - blend;
    ctx.fillStyle = "white";
    ctx.fillRect(x, y, w, h);
    ctx.restore();
  }
}

function fly(ctx: Pen, ms: number) {
  for (const [x, y, w, h, delay] of flock) {
    const t = clamp((ms - 570 - delay) / 1240);
    if (!t || t === 1) continue;
    const p = 1 - (1 - t) ** 2;
    const flap = Math.sin(t * Math.PI * 4) * (1 - t);
    ctx.save();
    ctx.globalAlpha = clamp(t * 6) * clamp((1 - t) / .24);
    ctx.translate(780 + (x + w / 2 - 780) * p, 610 + (y + h * .63 - 610) * p - 80 * Math.sin(p * Math.PI));
    ctx.rotate(-.34 * (1 - p));
    const scale = w / 190 * (.34 + .66 * p);
    ctx.scale(scale, scale);
    // Paper folds share the wing root. Rotate the tips around it.
    const wing = .64 + flap * 1.6;
    const tipX = -30 - Math.cos(wing) * 75;
    const tipY = -22 - Math.sin(wing) * 101;
    function fold(color: string, ...points: number[]) {
      ctx.fillStyle = color;
      ctx.beginPath();
      for (let j = 0; j < points.length; j += 2) ctx.lineTo(points[j], points[j + 1]);
      ctx.closePath();
      ctx.fill();
    }
    fold("#931b10", -26, 9, 0, -46 + 42 * flap, 30, 18);
    fold("#b22211", -90, 50, 21, -20, 30, 18, -11, 20);
    fold("#e24521", 20, -11, 57, -67, 30, 18);
    fold("#8f150d", 57, -67, 91, -51, 54, -57);
    fold("#ca3116", -21, 15, tipX, tipY, 1, -44);
    fold("#981709", -21, 15, 1, -44, 22, -13);
    ctx.restore();
  }
}

function frame(ctx: Pen, image: HTMLImageElement, ms: number) {
  ctx.clearRect(0, 0, 1536, 1024);
  ctx.drawImage(image, 0, 0);
  hidePrintedBirds(ctx, ms);
  if (ms < 1100) {
    const reveal = clamp((ms - 360) / 740);
    const edge = 1060 - 1510 * reveal;
    const mask = ctx.createLinearGradient(0, edge, 0, edge + 450);
    mask.addColorStop(0, "transparent");
    mask.addColorStop(1, "white");
    ctx.globalCompositeOperation = "destination-in";
    ctx.fillStyle = mask;
    ctx.fillRect(0, 0, 1536, 1024);
    ctx.globalCompositeOperation = "destination-over";
    ctx.globalAlpha = clamp((960 - ms) / 350);
    openBook(ctx, ms);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }
  fly(ctx, ms);
}

export default function BookIntro() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const image = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const art = image.current!;
    const layer = canvas.current!;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const ctx = layer.getContext("2d");
    if (!ctx || motion.matches) return;
    let stopped = false;
    let id = 0;
    function finish() {
      stopped = true;
      cancelAnimationFrame(id);
      layer.hidden = true;
      art.style.visibility = "visible";
    }
    motion.addEventListener("change", finish);
    art.decode().then(() => {
      if (stopped || document.hidden || art.getBoundingClientRect().bottom < 0) return;
      const pen = ctx;
      const width = Math.min(1536, Math.ceil(art.clientWidth * devicePixelRatio));
      layer.width = width;
      layer.height = Math.round(width * 2 / 3);
      ctx.scale(width / 1536, layer.height / 1024);
      const start = performance.now();
      layer.hidden = false;
      art.style.visibility = "hidden";
      function draw(now: number) {
        if (now - start >= 2200) return finish();
        frame(pen, art, now - start);
        id = requestAnimationFrame(draw);
      }
      draw(start);
    }).catch(finish);
    return () => {
      finish();
      motion.removeEventListener("change", finish);
    };
  }, []);

  return <div className={s.book}>
    <Image ref={image} src="/images/himalaya.webp" alt="A Himalayan village, river and paper birds rising from an open book" width={1536} height={1024} preload unoptimized />
    <canvas ref={canvas} hidden aria-hidden="true" />
  </div>;
}
