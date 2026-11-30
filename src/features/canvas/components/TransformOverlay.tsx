import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useEditorStore } from '@/stores/editorStore';
import { useShallow } from 'zustand/react/shallow';
import { useDocumentStore } from '@/stores/documentStore';
import { RotateCw } from 'lucide-react';
import { TransformState, TransformMode } from '@/types';
import * as bridge from '@/services/tauriBridge';
import { renderWarpPreview } from '@/features/canvas/utils/warpPreview';
import { DEFAULT_WARP_CORNERS } from '@/features/canvas/utils/transformUtils';
import {
  computeTransformDrag,
  SCALE_HANDLES,
  TransformDragMode,
} from '@/features/canvas/utils/transformMath';
import { TransformControlsBar } from './TransformControlsBar';

interface Props {
  zoom: number;
}

export const TransformOverlay: React.FC<Props> = ({ zoom }) => {
  const { transformState, setTransformState } = useEditorStore(
    useShallow((s) => ({
      transformState: s.transformState,
      setTransformState: s.setTransformState,
    }))
  );
  const { doc, bumpCanvasRevision } = useDocumentStore(
    useShallow((s) => ({ doc: s.doc, bumpCanvasRevision: s.bumpCanvasRevision }))
  );

  const [keepAspect, setKeepAspect] = useState(true);
  const [dragMode, setDragMode] = useState<TransformDragMode | null>(null);
  const dragStartRef = useRef<{
    clientX: number;
    clientY: number;
    initialState: TransformState;
  } | null>(null);

  const overlayRef = useRef<HTMLDivElement>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!transformState || !transformState.sourceCanvas || !previewCanvasRef.current) return;
    const canvas = previewCanvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const animId = requestAnimationFrame(() => {
      if (transformState.mode === 'warp') {
        renderWarpPreview({
          ctx,
          sourceCanvas: transformState.sourceCanvas!,
          canvasWidth: canvas.width,
          canvasHeight: canvas.height,
          x: transformState.x,
          y: transformState.y,
          width: transformState.width,
          height: transformState.height,
          corners: transformState.warpCorners,
        });
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.save();
        ctx.translate(
          transformState.x + transformState.width / 2,
          transformState.y + transformState.height / 2
        );
        ctx.rotate((transformState.rotation * Math.PI) / 180);
        const tanSx = Math.tan((transformState.skewX * Math.PI) / 180);
        const tanSy = Math.tan((transformState.skewY * Math.PI) / 180);
        ctx.transform(1, tanSy, tanSx, 1, 0, 0);
        ctx.drawImage(
          transformState.sourceCanvas!,
          -transformState.width / 2,
          -transformState.height / 2,
          transformState.width,
          transformState.height
        );
        ctx.restore();
      }
    });

    return () => cancelAnimationFrame(animId);
  }, [transformState]);

  const handleApply = useCallback(async () => {
    if (!transformState || !transformState.sourceCanvas || !doc) {
      setTransformState(null);
      return;
    }

    try {
      if (
        transformState.isSelection &&
        transformState.baseLayerCanvas &&
        previewCanvasRef.current
      ) {
        const finalCanvas = document.createElement('canvas');
        finalCanvas.width = doc.width;
        finalCanvas.height = doc.height;
        const fCtx = finalCanvas.getContext('2d');
        if (fCtx) {
          fCtx.drawImage(transformState.baseLayerCanvas, 0, 0);
          const targetCanvas = document.getElementById(
            `layer-canvas-${transformState.layerId}`
          ) as HTMLCanvasElement | null;
          targetCanvas?.getContext('2d')?.drawImage(previewCanvasRef.current, 0, 0);

          fCtx.drawImage(previewCanvasRef.current, 0, 0);
          const fullData = fCtx.getImageData(0, 0, doc.width, doc.height);

          await bridge.writeLayerPixels(
            0,
            0,
            doc.width,
            doc.height,
            fullData.data,
            transformState.layerId,
            'Transform Selection'
          );
          const history = await bridge.getHistory();
          useDocumentStore.setState((state) => ({
            isDirty: true,
            history,
            historyIndex: Math.max(0, history.length - 1),
            canvasRevision: state.canvasRevision + 1,
          }));
        }
      } else {
        const updatedDoc = await bridge.transformLayer(
          transformState.layerId,
          transformState.x,
          transformState.y,
          transformState.width,
          transformState.height,
          transformState.rotation,
          transformState.skewX,
          transformState.skewY,
          transformState.mode === 'warp' ? transformState.warpCorners : undefined
        );
        const history = await bridge.getHistory();
        useDocumentStore.setState((state) => ({
          doc: updatedDoc,
          isDirty: true,
          rustSyncRevision: state.rustSyncRevision + 1,
          history,
          historyIndex: Math.max(0, history.length - 1),
          canvasRevision: state.canvasRevision + 1,
        }));
      }
    } catch (error) {
      console.error('Failed to transform layer:', error);
    }

    if (transformState.isSelection) {
      useEditorStore.getState().setSelection(null);
    }
    setTransformState(null);
  }, [doc, setTransformState, transformState]);

  const handleCancel = useCallback(() => {
    if (!transformState || !transformState.sourceCanvas) {
      setTransformState(null);
      return;
    }

    const targetCanvas = document.getElementById(
      `layer-canvas-${transformState.layerId}`
    ) as HTMLCanvasElement | null;
    const ctx = targetCanvas?.getContext('2d');
    if (targetCanvas && ctx) {
      ctx.clearRect(0, 0, targetCanvas.width, targetCanvas.height);
      ctx.drawImage(transformState.baseLayerCanvas || transformState.sourceCanvas, 0, 0);
      bumpCanvasRevision();
    }
    setTransformState(null);
  }, [bumpCanvasRevision, setTransformState, transformState]);

  useEffect(() => {
    if (!transformState) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        void handleApply();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        handleCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleApply, handleCancel, transformState]);

  const handleModeSwitch = (mode: TransformMode) => {
    if (!transformState) return;
    setTransformState({
      ...transformState,
      mode,
      skewX: 0,
      skewY: 0,
      warpCorners: { ...DEFAULT_WARP_CORNERS },
    });
  };

  const handlePointerDown = (e: React.PointerEvent, mode: TransformDragMode) => {
    e.stopPropagation();
    if (!transformState) return;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    setDragMode(mode);
    dragStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      initialState: { ...transformState },
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragMode || !dragStartRef.current || !transformState) return;
    e.stopPropagation();
    const rect = overlayRef.current?.getBoundingClientRect() ?? null;
    setTransformState(
      computeTransformDrag({
        dragMode,
        init: dragStartRef.current.initialState,
        current: transformState,
        clientX: e.clientX,
        clientY: e.clientY,
        startClientX: dragStartRef.current.clientX,
        startClientY: dragStartRef.current.clientY,
        zoom,
        viewportRect: rect ? { left: rect.left, top: rect.top } : null,
        keepAspect,
        shiftKey: e.shiftKey,
        ctrlOrMetaKey: e.ctrlKey || e.metaKey,
      })
    );
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (!dragMode) return;
    try {
      (e.target as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    setDragMode(null);
    dragStartRef.current = null;
  };

  if (!transformState || !doc) return null;

  const isWarp = transformState.mode === 'warp';
  const handleStyle =
    'w-2.5 h-2.5 bg-white border border-black/80 rounded-[1px] absolute shadow hover:scale-125 transition-transform z-40 pointer-events-auto';
  const warpPinStyle =
    'w-3 h-3 bg-amber-400 border-2 border-black rounded-full absolute shadow hover:scale-125 transition-transform z-40 pointer-events-auto cursor-crosshair';

  const warpPins = isWarp
    ? {
        tl: {
          left: transformState.warpCorners.topLeft.dx,
          top: transformState.warpCorners.topLeft.dy,
        },
        tr: {
          left: transformState.width + transformState.warpCorners.topRight.dx,
          top: transformState.warpCorners.topRight.dy,
        },
        bl: {
          left: transformState.warpCorners.bottomLeft.dx,
          top: transformState.height + transformState.warpCorners.bottomLeft.dy,
        },
        br: {
          left: transformState.width + transformState.warpCorners.bottomRight.dx,
          top: transformState.height + transformState.warpCorners.bottomRight.dy,
        },
      }
    : null;

  return (
    <div
      ref={overlayRef}
      className="absolute inset-0 pointer-events-auto z-40 select-none"
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
    >
      <canvas
        ref={previewCanvasRef}
        width={doc.width}
        height={doc.height}
        className="absolute inset-0 pointer-events-none z-20"
      />

      <div
        style={{
          position: 'absolute',
          left: `${transformState.x}px`,
          top: `${transformState.y}px`,
          width: `${transformState.width}px`,
          height: `${transformState.height}px`,
          transform: isWarp ? undefined : `rotate(${transformState.rotation}deg)`,
          transformOrigin: 'center center',
          borderWidth: `${Math.max(1, 1.5 / zoom)}px`,
        }}
        className="border-ps-active border-solid pointer-events-auto z-40 select-none shadow-[0_0_0_1px_rgba(255,255,255,0.75)]"
      >
        <div
          className="absolute inset-0 cursor-move"
          onPointerDown={(e) => handlePointerDown(e, 'move')}
        />

        {!isWarp && (
          <>
            <div
              style={{
                left: '50%',
                top: 0,
                transform: `translate(-50%, -100%) scale(${1 / zoom})`,
                transformOrigin: 'bottom center',
              }}
              className="absolute flex flex-col items-center pointer-events-auto"
            >
              <div
                className="w-4 h-4 rounded-full bg-ps-active text-white flex items-center justify-center cursor-grab active:cursor-grabbing shadow hover:scale-110 transition-transform"
                onPointerDown={(e) => handlePointerDown(e, 'rotate')}
                title="Rotate (Hold Shift for 15° steps)"
              >
                <RotateCw size={9} />
              </div>
              <div className="w-[1.5px] h-3 bg-ps-active" />
            </div>

            {SCALE_HANDLES.map((h) => (
              <div
                key={h.mode}
                style={{
                  left: h.left,
                  top: h.top,
                  transform: `translate(-50%, -50%) scale(${1 / zoom})`,
                }}
                className={`${handleStyle} ${h.cursor}`}
                onPointerDown={(e) => handlePointerDown(e, h.mode)}
                title={h.title}
              />
            ))}
          </>
        )}

        {isWarp && warpPins && (
          <>
            <svg
              className="absolute inset-0 pointer-events-none z-30 overflow-visible"
              width={transformState.width}
              height={transformState.height}
            >
              <polygon
                points={`${warpPins.tl.left},${warpPins.tl.top} ${warpPins.tr.left},${warpPins.tr.top} ${warpPins.br.left},${warpPins.br.top} ${warpPins.bl.left},${warpPins.bl.top}`}
                fill="none"
                stroke="#f59e0b"
                strokeWidth={Math.max(1, 1.5 / zoom)}
                strokeDasharray={`${4 / zoom} ${3 / zoom}`}
              />
            </svg>

            {(
              [
                { mode: 'warp-tl', pos: warpPins.tl },
                { mode: 'warp-tr', pos: warpPins.tr },
                { mode: 'warp-bl', pos: warpPins.bl },
                { mode: 'warp-br', pos: warpPins.br },
              ] as const
            ).map((pin) => (
              <div
                key={pin.mode}
                style={{
                  left: `${pin.pos.left}px`,
                  top: `${pin.pos.top}px`,
                  transform: `translate(-50%, -50%) scale(${1 / zoom})`,
                }}
                className={warpPinStyle}
                onPointerDown={(e) => handlePointerDown(e, pin.mode)}
                title="Drag corner"
              />
            ))}
          </>
        )}

        <TransformControlsBar
          transformState={transformState}
          zoom={zoom}
          keepAspect={keepAspect}
          onToggleAspect={() => setKeepAspect((v) => !v)}
          onModeSwitch={handleModeSwitch}
          onCancel={handleCancel}
          onApply={() => void handleApply()}
        />
      </div>
    </div>
  );
};
