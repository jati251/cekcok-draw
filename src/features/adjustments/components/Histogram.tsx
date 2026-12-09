import React, { useRef, useEffect, useCallback } from 'react';
import * as filters from '@/features/adjustments/utils/filters';
import { SlidersHorizontal } from 'lucide-react';
import { useDocumentStore } from '@/stores/documentStore';
import { useEditorStore } from '@/stores/editorStore';
import { useShallow } from 'zustand/react/shallow';

interface HistogramProps {
  inBlack: number;
  inWhite: number;
  onAutoLevels: () => void;
  shouldRender: boolean;
}

export const Histogram: React.FC<HistogramProps> = ({
  inBlack,
  inWhite,
  onAutoLevels,
  shouldRender,
}) => {
  const { doc, canvasRevision } = useDocumentStore(
    useShallow((s) => ({ doc: s.doc, canvasRevision: s.canvasRevision }))
  );
  const theme = useEditorStore((s) => s.theme);
  const canvasHistRef = useRef<HTMLCanvasElement>(null);
  const histogramRef = useRef<number[]>([]);
  const lastSignatureRef = useRef<string>('');

  const renderHistogram = useCallback(() => {
    const canvas = canvasHistRef.current;
    if (!canvas || !doc) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const sig = `${doc.active_layer_id ?? ''}|${canvasRevision}`;
    if (lastSignatureRef.current !== sig && doc.active_layer_id) {
      lastSignatureRef.current = sig;
      const sourceCanvas = document.getElementById(
        `layer-canvas-${doc.active_layer_id}`
      ) as HTMLCanvasElement | null;
      const sCtx = sourceCanvas?.getContext('2d');
      if (sCtx) {
        histogramRef.current = filters.computeHistogram(sCtx, doc.width, doc.height);
      }
    }

    const hist = histogramRef.current;
    const w = canvas.width;
    const h = canvas.height;
    const isDark =
      typeof document !== 'undefined' ? document.documentElement.classList.contains('dark') : true;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = isDark ? '#18191c' : '#f3f4f6';
    ctx.fillRect(0, 0, w, h);

    if (hist.length > 0) {
      const maxVal = Math.max(1, ...hist.slice(1, 255));
      ctx.fillStyle = isDark ? 'rgba(10, 132, 255, 0.72)' : 'rgba(0, 122, 255, 0.65)';
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let i = 0; i < 256; i++) {
        const x = (i / 255) * w;
        const barH = Math.min(h, (hist[i] / maxVal) * (h - 4));
        ctx.lineTo(x, h - barH);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
    }

    const blackX = (inBlack / 255) * w;
    const whiteX = (inWhite / 255) * w;

    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(blackX, 0);
    ctx.lineTo(blackX, h);
    ctx.stroke();

    ctx.strokeStyle = '#10b981';
    ctx.beginPath();
    ctx.moveTo(whiteX, 0);
    ctx.lineTo(whiteX, h);
    ctx.stroke();
  }, [doc, canvasRevision, inBlack, inWhite]);

  useEffect(() => {
    if (!shouldRender) return;
    const timer = window.setTimeout(renderHistogram, 120);
    return () => window.clearTimeout(timer);
  }, [shouldRender, renderHistogram, theme]);

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-[10px] text-ps-muted uppercase font-semibold tracking-wider">
        <span>Luminance</span>
        <button
          type="button"
          onClick={onAutoLevels}
          className="flex items-center gap-1 text-ps-active hover:underline font-medium cursor-pointer"
        >
          <SlidersHorizontal size={10} />
          <span>Auto Tone</span>
        </button>
      </div>
      <div className="rounded border border-ps-border overflow-hidden bg-ps-bg">
        <canvas ref={canvasHistRef} width={250} height={64} className="w-full h-16 block" />
      </div>
    </div>
  );
};
