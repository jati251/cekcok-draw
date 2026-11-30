import React, { useRef, useEffect } from 'react';
import { useDocumentStore } from '@/stores/documentStore';

interface Props {
  layerId: string;
}

export const LayerThumbnail: React.FC<Props> = ({ layerId }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const activeLayerId = useDocumentStore((s) => s.doc?.active_layer_id);
  const isLoading = useDocumentStore((s) => s.isLoading);
  const canvasRevision = useDocumentStore((s) => s.canvasRevision);
  const rustSyncRevision = useDocumentStore((s) => s.rustSyncRevision);

  const revision = layerId === activeLayerId ? canvasRevision : rustSyncRevision;

  useEffect(() => {
    if (isLoading) return;
    const timer = setTimeout(() => {
      const thumbCanvas = canvasRef.current;
      if (!thumbCanvas) return;
      const thumbCtx = thumbCanvas.getContext('2d');
      if (!thumbCtx) return;

      const sourceCanvas = document.getElementById(
        `layer-canvas-${layerId}`
      ) as HTMLCanvasElement | null;

      thumbCtx.clearRect(0, 0, thumbCanvas.width, thumbCanvas.height);

      if (sourceCanvas && sourceCanvas.width > 0 && sourceCanvas.height > 0) {
        try {
          // Preserve document aspect ratio inside the thumbnail frame
          const scale = Math.min(
            thumbCanvas.width / sourceCanvas.width,
            thumbCanvas.height / sourceCanvas.height
          );
          const drawW = Math.max(1, sourceCanvas.width * scale);
          const drawH = Math.max(1, sourceCanvas.height * scale);
          const offsetX = (thumbCanvas.width - drawW) / 2;
          const offsetY = (thumbCanvas.height - drawH) / 2;
          thumbCtx.drawImage(
            sourceCanvas,
            0,
            0,
            sourceCanvas.width,
            sourceCanvas.height,
            offsetX,
            offsetY,
            drawW,
            drawH
          );
        } catch {
          // ignore transient error
        }
      }
    }, 100);

    return () => clearTimeout(timer);
  }, [layerId, revision, isLoading]);

  return (
    <div className="w-8 h-7 rounded-[3px] border border-ps-border bg-transparency-grid overflow-hidden flex-shrink-0 flex items-center justify-center">
      <canvas ref={canvasRef} width={36} height={32} className="w-full h-full block" />
    </div>
  );
};
