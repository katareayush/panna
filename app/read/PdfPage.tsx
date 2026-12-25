"use client";

import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import s from "./reader.module.css";

export default function PdfPage({ url, pageNumber, title, loading, unavailable, zoomIn, zoomOut, pageLabel }: { url: string; pageNumber: number; title: string; loading: string; unavailable: string; zoomIn: string; zoomOut: string; pageLabel: string }) {
  const host = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [width, setWidth] = useState(0);
  const [document, setDocument] = useState<PDFDocumentProxy | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    if (!host.current) return;
    const observer = new ResizeObserver(entries => setWidth(Math.floor(entries[0]?.contentRect.width || 0)));
    observer.observe(host.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let active = true;
    let loadingTask: ReturnType<typeof import("pdfjs-dist")["getDocument"]> | null = null;
    setDocument(null);
    setStatus("loading");
    void (async () => {
      try {
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
        loadingTask = pdfjs.getDocument({ url });
        const loaded = await loadingTask.promise;
        if (active) setDocument(loaded);
      } catch { if (active) setStatus("error"); }
    })();
    return () => { active = false; if (loadingTask) void loadingTask.destroy().catch(() => {}); };
  }, [url]);

  useEffect(() => {
    if (!document || !width || !canvas.current) return;
    let active = true;
    let renderTask: ReturnType<Awaited<ReturnType<PDFDocumentProxy["getPage"]>>["render"]> | null = null;
    setStatus("loading");
    void (async () => {
      try {
        const page = await document.getPage(pageNumber);
        if (!active || !canvas.current) return;
        const base = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({ scale: Math.min(3, (width / base.width) * zoom) });
        const ratio = Math.min(window.devicePixelRatio || 1, 2);
        const element = canvas.current;
        element.width = Math.round(viewport.width * ratio);
        element.height = Math.round(viewport.height * ratio);
        element.style.width = `${viewport.width}px`;
        element.style.height = `${viewport.height}px`;
        const context = element.getContext("2d");
        if (!context) throw new Error("Canvas unavailable");
        renderTask = page.render({ canvas: element, canvasContext: context, viewport, transform: ratio === 1 ? undefined : [ratio, 0, 0, ratio, 0, 0] });
        await renderTask.promise;
        if (active) setStatus("ready");
      } catch { if (active) setStatus("error"); }
    })();
    return () => { active = false; renderTask?.cancel(); };
  }, [document, pageNumber, width, zoom]);

  return <div className={s.pdfReader}>
    <div className={s.pdfZoom}><button aria-label={zoomOut} disabled={zoom <= 0.75} onClick={() => setZoom(value => Math.max(0.75, value - 0.25))}>−</button><span>{Math.round(zoom * 100)}%</span><button aria-label={zoomIn} disabled={zoom >= 2} onClick={() => setZoom(value => Math.min(2, value + 0.25))}>+</button></div>
    <div className={s.pdfCanvasHost} ref={host}>
      {status === "loading" && <p role="status">{loading}</p>}
      {status === "error" && <p role="alert">{unavailable}</p>}
      <canvas ref={canvas} role="img" aria-label={`${title}, ${pageLabel} ${pageNumber}`} hidden={status !== "ready"} />
    </div>
  </div>;
}
