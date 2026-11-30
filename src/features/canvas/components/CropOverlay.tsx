import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useEditorStore } from '@/stores/editorStore';
import { useShallow } from 'zustand/react/shallow';
import { useDocumentStore } from '@/stores/documentStore';
import { Check, X } from 'lucide-react';

interface Props {
  zoom: number;
}

type CropHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'inside';

const HANDLES: { mode: CropHandle; left: number | string; top: number | string; cursor: string }[] =
  [
    { mode: 'nw', left: 0, top: 0, cursor: 'cursor-nwse-resize' },
    { mode: 'n', left: '50%', top: 0, cursor: 'cursor-ns-resize' },
    { mode: 'ne', left: '100%', top: 0, cursor: 'cursor-nesw-resize' },
    { mode: 'e', left: '100%', top: '50%', cursor: 'cursor-ew-resize' },
    { mode: 'se', left: '100%', top: '100%', cursor: 'cursor-nwse-resize' },
    { mode: 's', left: '50%', top: '100%', cursor: 'cursor-ns-resize' },
    { mode: 'sw', left: 0, top: '100%', cursor: 'cursor-nesw-resize' },
    { mode: 'w', left: 0, top: '50%', cursor: 'cursor-ew-resize' },
  ];

export const CropOverlay: React.FC<Props> = ({ zoom }) => {
  const { activeTool, setActiveTool, cropBounds, setCropBounds } = useEditorStore(
    useShallow((s) => ({
      activeTool: s.activeTool,
      setActiveTool: s.setActiveTool,
      cropBounds: s.cropBounds,
      setCropBounds: s.setCropBounds,
    }))
  );
  const { doc, cropCanvas } = useDocumentStore(
    useShallow((s) => ({ doc: s.doc, cropCanvas: s.cropCanvas }))
  );

  const [dragHandle, setDragHandle] = useState<CropHandle | null>(null);
  const dragStartRef = useRef<{
    clientX: number;
    clientY: number;
    initialBounds: { x: number; y: number; width: number; height: number };
  } | null>(null);

  // Derive default full-document bounds without a syncing useEffect
  const bounds = useMemo(
    () =>
      activeTool === 'crop' && doc
        ? (cropBounds ?? { x: 0, y: 0, width: doc.width, height: doc.height })
        : null,
    [activeTool, cropBounds, doc]
  );

  const handleApply = useCallback(() => {
    if (!bounds || !doc) return;
    cropCanvas(bounds.x, bounds.y, bounds.width, bounds.height);
    setCropBounds(null);
    setActiveTool('move');
  }, [bounds, cropCanvas, doc, setActiveTool, setCropBounds]);

  const handleCancel = useCallback(() => {
    setCropBounds(null);
    setActiveTool('move');
  }, [setActiveTool, setCropBounds]);

  useEffect(() => {
    if (activeTool !== 'crop') return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleApply();
      } else if (e.key === 'Escape') {
        handleCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeTool, handleApply, handleCancel]);

  const handlePointerDown = (e: React.PointerEvent, handle: CropHandle) => {
    e.stopPropagation();
    if (!bounds) return;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    setDragHandle(handle);
    dragStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      initialBounds: { ...bounds },
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragHandle || !dragStartRef.current || !doc) return;
    e.stopPropagation();

    const dx = (e.clientX - dragStartRef.current.clientX) / zoom;
    const dy = (e.clientY - dragStartRef.current.clientY) / zoom;
    const init = dragStartRef.current.initialBounds;

    let newX = init.x;
    let newY = init.y;
    let newW = init.width;
    let newH = init.height;

    if (dragHandle === 'inside') {
      newX = Math.max(0, Math.min(doc.width - init.width, init.x + dx));
      newY = Math.max(0, Math.min(doc.height - init.height, init.y + dy));
    } else {
      if (dragHandle.includes('e')) {
        newW = Math.max(20, Math.min(doc.width - init.x, init.width + dx));
      }
      if (dragHandle.includes('s')) {
        newH = Math.max(20, Math.min(doc.height - init.y, init.height + dy));
      }
      if (dragHandle.includes('w')) {
        const maxLeft = init.x + init.width - 20;
        newX = Math.max(0, Math.min(maxLeft, init.x + dx));
        newW = init.x + init.width - newX;
      }
      if (dragHandle.includes('n')) {
        const maxTop = init.y + init.height - 20;
        newY = Math.max(0, Math.min(maxTop, init.y + dy));
        newH = init.y + init.height - newY;
      }
    }

    setCropBounds({
      x: Math.round(newX),
      y: Math.round(newY),
      width: Math.round(newW),
      height: Math.round(newH),
    });
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (!dragHandle) return;
    try {
      (e.target as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    setDragHandle(null);
    dragStartRef.current = null;
  };

  if (!bounds || !doc) return null;

  const handleStyle =
    'w-2.5 h-2.5 bg-white border border-black/80 rounded-[1px] absolute shadow hover:scale-125 transition-transform z-40';

  return (
    <div
      className="absolute inset-0 pointer-events-auto z-30 select-none"
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
    >
      <div
        className="absolute inset-0 bg-black/55 pointer-events-none"
        style={{
          clipPath: `polygon(
            0% 0%, 0% 100%, 100% 100%, 100% 0%, 0% 0%,
            ${bounds.x}px ${bounds.y}px,
            ${bounds.x + bounds.width}px ${bounds.y}px,
            ${bounds.x + bounds.width}px ${bounds.y + bounds.height}px,
            ${bounds.x}px ${bounds.y + bounds.height}px,
            ${bounds.x}px ${bounds.y}px
          )`,
        }}
      />

      <div
        style={{
          position: 'absolute',
          left: `${bounds.x}px`,
          top: `${bounds.y}px`,
          width: `${bounds.width}px`,
          height: `${bounds.height}px`,
          borderWidth: `${Math.max(1, 1.5 / zoom)}px`,
        }}
        className="border-white border-solid pointer-events-auto"
      >
        <div
          className="absolute inset-0 cursor-move"
          onPointerDown={(e) => handlePointerDown(e, 'inside')}
          onDoubleClick={(e) => {
            e.stopPropagation();
            handleApply();
          }}
        >
          <div
            style={{ width: `${Math.max(1, 1 / zoom)}px` }}
            className="absolute left-1/3 top-0 bottom-0 bg-white/35 pointer-events-none"
          />
          <div
            style={{ width: `${Math.max(1, 1 / zoom)}px` }}
            className="absolute left-2/3 top-0 bottom-0 bg-white/35 pointer-events-none"
          />
          <div
            style={{ height: `${Math.max(1, 1 / zoom)}px` }}
            className="absolute top-1/3 left-0 right-0 bg-white/35 pointer-events-none"
          />
          <div
            style={{ height: `${Math.max(1, 1 / zoom)}px` }}
            className="absolute top-2/3 left-0 right-0 bg-white/35 pointer-events-none"
          />
        </div>

        {HANDLES.map((h) => (
          <div
            key={h.mode}
            style={{
              left: h.left,
              top: h.top,
              transform: `translate(-50%, -50%) scale(${1 / zoom})`,
            }}
            className={`${handleStyle} ${h.cursor}`}
            onPointerDown={(e) => handlePointerDown(e, h.mode)}
          />
        ))}

        <div
          style={{
            left: '50%',
            top: 0,
            transform: `translate(-50%, calc(-100% - ${20 / zoom}px)) scale(${1 / zoom})`,
            transformOrigin: 'bottom center',
          }}
          className="absolute bg-ps-surface border border-ps-border px-2 py-1 rounded-md shadow-popover flex items-center gap-1.5 text-[11px] text-ps-text z-40 whitespace-nowrap"
        >
          <span className="font-mono text-ps-muted">
            {bounds.width} × {bounds.height} px
          </span>
          <span className="w-px h-3 bg-ps-border" />
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={handleCancel}
            title="Cancel Crop (Esc)"
            className="p-1 rounded hover:bg-ps-hover text-ps-muted hover:text-red-500 transition-colors"
          >
            <X size={13} />
          </button>
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={handleApply}
            title="Apply Crop (Enter)"
            className="px-2 py-0.5 rounded bg-ps-active hover:bg-ps-active-hover text-white text-[11px] font-medium flex items-center gap-1 transition-colors"
          >
            <Check size={12} />
            <span>Crop</span>
          </button>
        </div>
      </div>
    </div>
  );
};
