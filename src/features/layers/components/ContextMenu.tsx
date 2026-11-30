import React from 'react';
import { useEditorStore } from '@/stores/editorStore';
import { useShallow } from 'zustand/react/shallow';
import { useDocumentStore } from '@/stores/documentStore';
import { BRUSH_TYPES, BrushDefinition } from '@/config/brushes';
import { BrushType } from '@/types';
import * as bridge from '@/services/tauriBridge';
import { useModalDismiss } from '@/hooks';
import { initiateFreeTransform } from '@/features/canvas/utils/transformUtils';
import { toast } from '@/stores/toastStore';

interface Props {
  x: number;
  y: number;
  onClose: () => void;
}

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPod|iPad/.test(navigator.userAgent);
const MOD = isMac ? '⌘' : 'Ctrl+';

export const ContextMenu: React.FC<Props> = ({ x, y, onClose }) => {
  const { activeTool, brushSettings, setBrushSettings, selection, setSelection } = useEditorStore(
    useShallow((s) => ({
      activeTool: s.activeTool,
      brushSettings: s.brushSettings,
      setBrushSettings: s.setBrushSettings,
      selection: s.selection,
      setSelection: s.setSelection,
    }))
  );
  const { doc, addNewLayer, bumpCanvasRevision } = useDocumentStore(
    useShallow((s) => ({
      doc: s.doc,
      addNewLayer: s.addNewLayer,
      bumpCanvasRevision: s.bumpCanvasRevision,
    }))
  );

  const menuRef = React.useRef<HTMLDivElement>(null);
  const [pos, setPos] = React.useState<{ left: number; top: number }>({
    left: Math.max(8, Math.min(window.innerWidth - 260, x)),
    top: Math.max(8, Math.min(window.innerHeight - 320, y)),
  });

  React.useLayoutEffect(() => {
    if (!menuRef.current) return;
    const rect = menuRef.current.getBoundingClientRect();
    const padding = 10;
    let targetLeft = x;
    let targetTop = y;

    if (targetLeft + rect.width > window.innerWidth - padding) targetLeft = x - rect.width;
    if (targetTop + rect.height > window.innerHeight - padding) targetTop = y - rect.height;

    setPos({
      left: Math.max(padding, Math.min(window.innerWidth - rect.width - padding, targetLeft)),
      top: Math.max(padding, Math.min(window.innerHeight - rect.height - padding, targetTop)),
    });
  }, [x, y]);

  useModalDismiss({ onClose });

  const isBrushLike = ['brush', 'eraser', 'smudge', 'blur', 'dodge', 'burn'].includes(activeTool);
  const isSelectionActive = Boolean(selection && selection.active);

  const handleDeselect = () => {
    setSelection(null);
    onClose();
  };

  const handleLayerViaCopy = async () => {
    if (!doc?.active_layer_id || !selection?.active) return;

    const canvas = document.getElementById(
      `layer-canvas-${doc.active_layer_id}`
    ) as HTMLCanvasElement | null;
    if (!canvas) return;

    let boundX = 0;
    let boundY = 0;
    let boundW = doc.width;
    let boundH = doc.height;

    if (!selection.path && selection.width > 0 && selection.height > 0) {
      boundX = Math.max(0, Math.floor(selection.x));
      boundY = Math.max(0, Math.floor(selection.y));
      boundW = Math.min(doc.width, Math.ceil(selection.x + selection.width)) - boundX;
      boundH = Math.min(doc.height, Math.ceil(selection.y + selection.height)) - boundY;
    }

    if (boundW <= 0 || boundH <= 0) {
      onClose();
      return;
    }

    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = boundW;
    tempCanvas.height = boundH;
    const tCtx = tempCanvas.getContext('2d');
    if (tCtx) {
      tCtx.save();
      if (selection.path && selection.path.length > 2) {
        tCtx.beginPath();
        tCtx.moveTo(selection.path[0].x - boundX, selection.path[0].y - boundY);
        for (let i = 1; i < selection.path.length; i++) {
          tCtx.lineTo(selection.path[i].x - boundX, selection.path[i].y - boundY);
        }
        tCtx.closePath();
        tCtx.clip();
      }
      tCtx.drawImage(canvas, -boundX, -boundY);
      tCtx.restore();

      const imgData = tCtx.getImageData(0, 0, boundW, boundH);
      try {
        const updatedDoc = await bridge.layerViaCopy(
          boundX,
          boundY,
          boundW,
          boundH,
          new Uint8Array(imgData.data.buffer)
        );
        const history = await bridge.getHistory();
        useDocumentStore.setState((state) => ({
          doc: updatedDoc,
          history,
          historyIndex: Math.max(0, history.length - 1),
          isDirty: true,
          rustSyncRevision: state.rustSyncRevision + 1,
          canvasRevision: state.canvasRevision + 1,
          selectedLayerIds: updatedDoc.active_layer_id ? [updatedDoc.active_layer_id] : [],
        }));
      } catch (err) {
        toast.error('Layer via Copy failed', String(err));
      }
    }
    onClose();
  };

  const handleClearSelection = () => {
    if (!doc?.active_layer_id || !selection?.active) return;
    const activeLayer = doc.layers.find((l) => l.id === doc.active_layer_id);
    if (activeLayer?.locked) {
      toast.warning('Layer Locked', 'Unlock the layer before clearing selection.');
      onClose();
      return;
    }

    const canvas = document.getElementById(
      `layer-canvas-${doc.active_layer_id}`
    ) as HTMLCanvasElement | null;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) {
      const boundX = Math.max(0, Math.floor(selection.x));
      const boundY = Math.max(0, Math.floor(selection.y));
      const boundW = Math.min(doc.width, Math.ceil(selection.x + selection.width)) - boundX;
      const boundH = Math.min(doc.height, Math.ceil(selection.y + selection.height)) - boundY;

      if (boundW > 0 && boundH > 0) {
        ctx.save();
        if (selection.path && selection.path.length > 2) {
          ctx.beginPath();
          ctx.moveTo(selection.path[0].x, selection.path[0].y);
          for (let i = 1; i < selection.path.length; i++) {
            ctx.lineTo(selection.path[i].x, selection.path[i].y);
          }
          ctx.closePath();
          ctx.clip();
          ctx.clearRect(boundX, boundY, boundW, boundH);
        } else {
          ctx.clearRect(boundX, boundY, boundW, boundH);
        }
        ctx.restore();
        bumpCanvasRevision();

        const imgData = ctx.getImageData(boundX, boundY, boundW, boundH);
        void bridge
          .writeLayerPixels(
            boundX,
            boundY,
            boundW,
            boundH,
            new Uint8Array(imgData.data.buffer),
            doc.active_layer_id,
            'Clear Selection'
          )
          .then(() => useDocumentStore.getState().refreshHistory())
          .catch(() => {});
      }
    }
    onClose();
  };

  const handleFreeTransform = () => {
    initiateFreeTransform();
    onClose();
  };

  const menuItemClass =
    'w-full text-left px-2 py-1 rounded-[4px] hover:bg-ps-active hover:text-white flex items-center justify-between text-[12px] text-ps-text transition-colors group';

  return (
    <>
      <div
        className="fixed inset-0 z-50"
        onPointerDown={(e) => {
          e.stopPropagation();
          onClose();
        }}
        onClick={onClose}
        onContextMenu={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onClose();
        }}
      />
      <div
        ref={menuRef}
        style={{ left: `${pos.left}px`, top: `${pos.top}px` }}
        onPointerDown={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        onContextMenu={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
        className="fixed z-50 w-60 max-h-[calc(100vh-24px)] overflow-y-auto bg-ps-surface border border-ps-border rounded-lg shadow-popover p-1.5 text-xs select-none text-ps-text"
      >
        {isBrushLike && (
          <div className="space-y-2 px-1.5 pt-1 pb-2 border-b border-ps-border mb-1">
            <div className="flex items-center justify-between text-[11px] font-medium text-ps-text">
              <span>Brush</span>
              <span className="text-[10px] font-mono capitalize text-ps-active">
                {brushSettings.type.replace('_', ' ')}
              </span>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[11px] text-ps-muted">
                <span>Size</span>
                <span className="font-mono text-ps-text">{brushSettings.size} px</span>
              </div>
              <input
                type="range"
                min="1"
                max="300"
                value={brushSettings.size}
                onChange={(e) => setBrushSettings({ size: Number(e.target.value) })}
                className="w-full"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[11px] text-ps-muted">
                <span>Hardness</span>
                <span className="font-mono text-ps-text">
                  {Math.round(brushSettings.hardness * 100)}%
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="1"
                step="0.01"
                value={brushSettings.hardness}
                onChange={(e) => setBrushSettings({ hardness: Number(e.target.value) })}
                className="w-full"
              />
            </div>

            <div className="grid grid-cols-3 gap-1 pt-0.5">
              {BRUSH_TYPES.slice(0, 6).map((preset: BrushDefinition) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setBrushSettings({ type: preset.id as BrushType });
                    onClose();
                  }}
                  className={`px-1.5 py-1 text-[10px] rounded-[4px] truncate text-left border transition-colors ${
                    brushSettings.type === preset.id
                      ? 'bg-ps-active border-ps-active text-white font-medium'
                      : 'bg-ps-panel border-ps-border text-ps-text hover:bg-ps-hover'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-0.5">
          <button type="button" onClick={handleFreeTransform} className={menuItemClass}>
            <span>Free Transform</span>
            <kbd className="text-ps-dim group-hover:text-white/80 text-[10px] font-mono">
              {MOD}T
            </kbd>
          </button>
        </div>

        <div className="border-t border-ps-border my-1" />

        {isSelectionActive ? (
          <div className="space-y-0.5">
            <button type="button" onClick={handleDeselect} className={menuItemClass}>
              <span>Deselect</span>
              <kbd className="text-ps-dim group-hover:text-white/80 text-[10px] font-mono">
                {MOD}D
              </kbd>
            </button>
            <button
              type="button"
              onClick={() => void handleLayerViaCopy()}
              className={menuItemClass}
            >
              <span>Layer via Copy</span>
              <kbd className="text-ps-dim group-hover:text-white/80 text-[10px] font-mono">
                {MOD}J
              </kbd>
            </button>
            <button
              type="button"
              onClick={handleClearSelection}
              className="w-full text-left px-2 py-1 rounded-[4px] hover:bg-red-600 hover:text-white flex items-center justify-between text-[12px] text-red-500 transition-colors group"
            >
              <span>Clear Selection</span>
              <kbd className="text-ps-dim group-hover:text-white/80 text-[10px] font-mono">Del</kbd>
            </button>
          </div>
        ) : (
          <div className="space-y-0.5">
            <button
              type="button"
              onClick={() => {
                if (doc) {
                  setSelection({ x: 0, y: 0, width: doc.width, height: doc.height, active: true });
                }
                onClose();
              }}
              className={menuItemClass}
            >
              <span>Select All</span>
              <kbd className="text-ps-dim group-hover:text-white/80 text-[10px] font-mono">
                {MOD}A
              </kbd>
            </button>
            <button
              type="button"
              onClick={() => {
                void addNewLayer();
                onClose();
              }}
              className={menuItemClass}
            >
              <span>New Layer</span>
              <kbd className="text-ps-dim group-hover:text-white/80 text-[10px] font-mono">
                {isMac ? '⇧⌘N' : 'Ctrl+Shift+N'}
              </kbd>
            </button>
          </div>
        )}
      </div>
    </>
  );
};
