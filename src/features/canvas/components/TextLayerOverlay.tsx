import React, { useRef, useEffect } from 'react';
import { useEditorStore } from '@/stores/editorStore';
import { useShallow } from 'zustand/react/shallow';
import { useDocumentStore } from '@/stores/documentStore';
import { Check, X } from 'lucide-react';
import * as bridge from '@/services/tauriBridge';

export const TextLayerOverlay: React.FC = () => {
  const {
    activeTool,
    activeTextNode,
    setActiveTextNode,
    textSettings,
    primaryColor,
    zoom,
    setTextLayerData,
  } = useEditorStore(
    useShallow((s) => ({
      activeTool: s.activeTool,
      activeTextNode: s.activeTextNode,
      setActiveTextNode: s.setActiveTextNode,
      textSettings: s.textSettings,
      primaryColor: s.primaryColor,
      zoom: s.zoom,
      setTextLayerData: s.setTextLayerData,
    }))
  );
  const { doc, bumpCanvasRevision, addNewLayer, clearLayer, renameLayer } = useDocumentStore(
    useShallow((s) => ({
      doc: s.doc,
      bumpCanvasRevision: s.bumpCanvasRevision,
      addNewLayer: s.addNewLayer,
      clearLayer: s.clearLayer,
      renameLayer: s.renameLayer,
    }))
  );
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (activeTextNode && activeTool === 'text' && textareaRef.current) {
      textareaRef.current.focus();
    }
  }, [activeTextNode, activeTool]);

  if (!activeTextNode || !doc || activeTool !== 'text') return null;

  const invZoom = 1 / zoom;

  const commitTextToCanvas = async () => {
    const trimmedText = activeTextNode.text.trim();
    if (!trimmedText) {
      setActiveTextNode(null);
      return;
    }

    const firstLine = trimmedText.split('\n')[0].trim();
    const layerName = firstLine.slice(0, 24) || 'Text Layer';

    let targetLayerId = activeTextNode.layerId;
    const existingLayer = targetLayerId ? doc.layers.find((l) => l.id === targetLayerId) : null;

    if (!existingLayer) {
      const activeLayer = doc.layers.find((l) => l.id === doc.active_layer_id);
      const isCurrentLayerText =
        activeLayer && (activeLayer.layer_type === 'text' || activeLayer.name.startsWith('Text'));

      if (isCurrentLayerText && activeLayer) {
        targetLayerId = activeLayer.id;
        void renameLayer(targetLayerId, layerName);
        await clearLayer(targetLayerId);
      } else {
        await addNewLayer(layerName, 'text');
        const updatedDoc = useDocumentStore.getState().doc;
        targetLayerId =
          updatedDoc?.active_layer_id || updatedDoc?.layers[updatedDoc.layers.length - 1]?.id;
      }
    } else if (targetLayerId) {
      void renameLayer(targetLayerId, layerName);
      await clearLayer(targetLayerId);
    }

    if (!targetLayerId) {
      setActiveTextNode(null);
      return;
    }

    setTextLayerData(targetLayerId, {
      text: activeTextNode.text,
      x: activeTextNode.x,
      y: activeTextNode.y,
      fontSize: textSettings.fontSize,
      fontFamily: textSettings.fontFamily,
      fontWeight: textSettings.fontWeight,
      color: primaryColor,
      align: textSettings.align,
    });

    const offscreen = document.createElement('canvas');
    offscreen.width = doc.width;
    offscreen.height = doc.height;
    const ctx = offscreen.getContext('2d');
    if (ctx) {
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1.0;
      ctx.font = `${textSettings.fontWeight} ${textSettings.fontSize}px ${textSettings.fontFamily}`;
      ctx.fillStyle = primaryColor;
      ctx.textAlign = textSettings.align || 'left';
      ctx.textBaseline = 'top';

      const lines = activeTextNode.text.split('\n');
      const lineHeight = textSettings.fontSize * 1.25;
      lines.forEach((line, index) => {
        ctx.fillText(line, activeTextNode.x, activeTextNode.y + index * lineHeight);
      });
      const maxWidth = Math.ceil(Math.max(...lines.map((line) => ctx.measureText(line).width)));
      const height = Math.ceil(lineHeight * lines.length);
      ctx.restore();

      let minX = activeTextNode.x;
      if (textSettings.align === 'center') minX = activeTextNode.x - maxWidth / 2;
      else if (textSettings.align === 'right') minX = activeTextNode.x - maxWidth;

      const x = Math.max(0, Math.floor(minX - 8));
      const y = Math.max(0, Math.floor(activeTextNode.y - 8));
      const width = Math.min(doc.width - x, maxWidth + 16);
      const clippedHeight = Math.min(doc.height - y, height + 16);

      if (width > 0 && clippedHeight > 0) {
        const pixels = ctx.getImageData(x, y, width, clippedHeight);
        await bridge.writeLayerPixels(
          x,
          y,
          width,
          clippedHeight,
          pixels.data,
          targetLayerId,
          'Text Layer'
        );
        await useDocumentStore.getState().refreshHistory();
      }

      const domCanvas = document.getElementById(
        `layer-canvas-${targetLayerId}`
      ) as HTMLCanvasElement | null;
      const domCtx = domCanvas?.getContext('2d');
      if (domCanvas && domCtx) {
        domCtx.clearRect(0, 0, domCanvas.width, domCanvas.height);
        domCtx.drawImage(offscreen, 0, 0);
      }
      bumpCanvasRevision();
    }

    setActiveTextNode(null);
  };

  return (
    <div
      style={{ left: `${activeTextNode.x}px`, top: `${activeTextNode.y}px` }}
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      className="absolute z-50 pointer-events-auto flex flex-col items-start"
    >
      <textarea
        ref={textareaRef}
        value={activeTextNode.text}
        onChange={(e) => setActiveTextNode({ ...activeTextNode, text: e.target.value })}
        onPointerDown={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            void commitTextToCanvas();
          } else if (e.key === 'Escape') {
            setActiveTextNode(null);
          }
        }}
        placeholder="Type text..."
        style={{
          fontFamily: textSettings.fontFamily,
          fontSize: `${textSettings.fontSize}px`,
          fontWeight: textSettings.fontWeight,
          textAlign: textSettings.align,
          color: primaryColor,
          minWidth: `${Math.max(160, 160 * invZoom)}px`,
          minHeight: `${Math.max(48, 48 * invZoom)}px`,
          borderWidth: `${Math.max(1.5, 2 * invZoom)}px`,
        }}
        className="bg-black/45 border-ps-active border-dashed rounded p-1.5 outline-none resize-both shadow-popover cursor-text block"
      />

      <div
        style={{ transform: `scale(${invZoom})`, transformOrigin: 'top left' }}
        className="flex items-center gap-1.5 mt-1 bg-ps-surface border border-ps-border px-2 py-1 rounded-md shadow-popover text-ps-text"
      >
        <button
          type="button"
          onClick={() => void commitTextToCanvas()}
          className="flex items-center gap-1 bg-ps-active hover:bg-ps-active-hover text-white text-[11px] font-medium px-2 py-0.5 rounded transition-colors"
          title="Commit Text (Enter)"
        >
          <Check size={12} />
          <span>Done</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTextNode(null)}
          className="flex items-center gap-1 bg-ps-panel hover:bg-ps-hover border border-ps-border text-ps-text text-[11px] px-2 py-0.5 rounded transition-colors"
          title="Cancel (Esc)"
        >
          <X size={12} />
          <span>Cancel</span>
        </button>
        <span className="text-[10px] text-ps-muted font-mono ml-1 whitespace-nowrap">
          Enter: Commit · Shift+Enter: Line
        </span>
      </div>
    </div>
  );
};
