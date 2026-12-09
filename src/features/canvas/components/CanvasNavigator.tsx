import React, { useRef, useEffect, useCallback, useState } from 'react';
import { useDocumentStore } from '@/stores/documentStore';
import { useEditorStore } from '@/stores/editorStore';
import { useShallow } from 'zustand/react/shallow';
import { FlipHorizontal2, Maximize2, ZoomIn, ZoomOut } from 'lucide-react';
import { Tooltip } from '@/components/ui/Tooltip';
import { formatPercentage } from '@/utils/formatters';

const PREVIEW_W = 240;
const PREVIEW_H = 128;

export const CanvasNavigator: React.FC = React.memo(() => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const draggingRef = useRef(false);
  const [viewportSize, setViewportSize] = useState({ w: 900, h: 600 });

  useEffect(() => {
    const mainEl = typeof document !== 'undefined' ? document.querySelector('main') : null;
    if (!mainEl) return;
    const update = () =>
      setViewportSize({ w: mainEl.clientWidth || 900, h: mainEl.clientHeight || 600 });
    update();
    const observer = new ResizeObserver(update);
    observer.observe(mainEl);
    return () => observer.disconnect();
  }, []);

  const { doc, canvasRevision, rustSyncRevision } = useDocumentStore(
    useShallow((s) => ({
      doc: s.doc,
      canvasRevision: s.canvasRevision,
      rustSyncRevision: s.rustSyncRevision,
    }))
  );

  const { zoom, pan, setZoom, setPan, requestFitView, canvasFlippedH, toggleCanvasFlipH } =
    useEditorStore(
      useShallow((s) => ({
        zoom: s.zoom,
        pan: s.pan,
        setZoom: s.setZoom,
        setPan: s.setPan,
        requestFitView: s.requestFitView,
        canvasFlippedH: s.canvasFlippedH,
        toggleCanvasFlipH: s.toggleCanvasFlipH,
      }))
    );

  // Render live downsampled composite of visible layers
  useEffect(() => {
    if (!doc) return;
    const timer = setTimeout(() => {
      const target = canvasRef.current;
      const ctx = target?.getContext('2d');
      if (!target || !ctx) return;

      const scale = Math.min((PREVIEW_W - 8) / doc.width, (PREVIEW_H - 8) / doc.height);
      const drawW = Math.max(1, doc.width * scale);
      const drawH = Math.max(1, doc.height * scale);
      const offX = (PREVIEW_W - drawW) / 2;
      const offY = (PREVIEW_H - drawH) / 2;

      ctx.clearRect(0, 0, PREVIEW_W, PREVIEW_H);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(offX, offY, drawW, drawH);

      for (const layer of doc.layers) {
        if (!layer.visible || layer.opacity <= 0) continue;
        const src = document.getElementById(`layer-canvas-${layer.id}`) as HTMLCanvasElement | null;
        if (!src || src.width === 0 || src.height === 0) continue;
        ctx.save();
        ctx.globalAlpha = layer.opacity;
        ctx.drawImage(src, 0, 0, src.width, src.height, offX, offY, drawW, drawH);
        ctx.restore();
      }
    }, 120);
    return () => clearTimeout(timer);
  }, [doc, canvasRevision, rustSyncRevision]);

  const panToPointer = useCallback(
    (clientX: number, clientY: number) => {
      if (!doc || !canvasRef.current) return;
      const rect = canvasRef.current.getBoundingClientRect();
      const scale = Math.min((rect.width - 8) / doc.width, (rect.height - 8) / doc.height);
      const drawW = doc.width * scale;
      const drawH = doc.height * scale;
      const offX = (rect.width - drawW) / 2;
      const offY = (rect.height - drawH) / 2;

      const relX = (clientX - rect.left - offX) / drawW;
      const relY = (clientY - rect.top - offY) / drawH;
      const clampedX = Math.max(0, Math.min(1, relX));
      const clampedY = Math.max(0, Math.min(1, relY));

      // Pan places the chosen document point at viewport center
      const docX = (clampedX - 0.5) * doc.width;
      const docY = (clampedY - 0.5) * doc.height;
      setPan({ x: -docX * zoom, y: -docY * zoom });
    },
    [doc, setPan, zoom]
  );

  if (!doc) return null;

  // Calculate red viewport box overlay in navigator coordinates
  const scale = Math.min((PREVIEW_W - 8) / doc.width, (PREVIEW_H - 8) / doc.height);
  const drawW = doc.width * scale;
  const drawH = doc.height * scale;
  const offX = (PREVIEW_W - drawW) / 2;
  const offY = (PREVIEW_H - drawH) / 2;

  const viewW = viewportSize.w / zoom;
  const viewH = viewportSize.h / zoom;
  const centerDocX = doc.width / 2 - pan.x / zoom;
  const centerDocY = doc.height / 2 - pan.y / zoom;

  const boxW = Math.min(drawW, viewW * scale);
  const boxH = Math.min(drawH, viewH * scale);
  const boxLeft = Math.max(
    offX,
    Math.min(offX + drawW - boxW, offX + (centerDocX - viewW / 2) * scale)
  );
  const boxTop = Math.max(
    offY,
    Math.min(offY + drawH - boxH, offY + (centerDocY - viewH / 2) * scale)
  );

  return (
    <div className="p-2.5 space-y-2 select-none">
      <div
        className="relative w-full h-[128px] rounded border border-ps-border bg-ps-bg overflow-hidden cursor-crosshair"
        onPointerDown={(e) => {
          draggingRef.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          panToPointer(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (draggingRef.current) panToPointer(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          draggingRef.current = false;
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
          }
        }}
        onPointerCancel={(e) => {
          draggingRef.current = false;
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
          }
        }}
      >
        <canvas
          ref={canvasRef}
          width={PREVIEW_W}
          height={PREVIEW_H}
          className="w-full h-full block"
        />
        <div
          style={{
            left: `${(boxLeft / PREVIEW_W) * 100}%`,
            top: `${(boxTop / PREVIEW_H) * 100}%`,
            width: `${(boxW / PREVIEW_W) * 100}%`,
            height: `${(boxH / PREVIEW_H) * 100}%`,
          }}
          className="absolute border-[1.5px] border-red-500 bg-red-500/10 pointer-events-none"
        />
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(0.05, z / 1.25))}
          className="p-1 rounded text-ps-muted hover:text-ps-text hover:bg-ps-hover transition-colors"
          title="Zoom Out"
        >
          <ZoomOut size={12} />
        </button>
        <input
          type="range"
          min={Math.log(0.1)}
          max={Math.log(16)}
          step={0.02}
          value={Math.log(Math.max(0.1, Math.min(16, zoom)))}
          onChange={(e) => setZoom(Math.exp(Number(e.target.value)))}
          className="flex-1"
          aria-label="Zoom level"
        />
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(32, z * 1.25))}
          className="p-1 rounded text-ps-muted hover:text-ps-text hover:bg-ps-hover transition-colors"
          title="Zoom In"
        >
          <ZoomIn size={12} />
        </button>
        <span className="font-mono text-[10px] text-ps-muted w-9 text-right">
          {formatPercentage(zoom)}
        </span>
      </div>

      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={requestFitView}
          className="flex-1 h-6 rounded-[4px] bg-ps-surface border border-ps-border hover:bg-ps-hover text-[10px] font-medium text-ps-text flex items-center justify-center gap-1 transition-colors"
        >
          <Maximize2 size={10} />
          <span>Fit</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setZoom(1);
            setPan({ x: 0, y: 0 });
          }}
          className="flex-1 h-6 rounded-[4px] bg-ps-surface border border-ps-border hover:bg-ps-hover text-[10px] font-medium text-ps-text transition-colors"
        >
          100%
        </button>
        <Tooltip content="Mirror Canvas View (Shift+F)" position="top">
          <button
            type="button"
            onClick={toggleCanvasFlipH}
            className={`h-6 px-2 rounded-[4px] border text-[10px] font-medium flex items-center gap-1 transition-colors ${
              canvasFlippedH
                ? 'bg-ps-active border-ps-active text-white'
                : 'bg-ps-surface border-ps-border hover:bg-ps-hover text-ps-text'
            }`}
          >
            <FlipHorizontal2 size={11} />
          </button>
        </Tooltip>
      </div>
    </div>
  );
});
