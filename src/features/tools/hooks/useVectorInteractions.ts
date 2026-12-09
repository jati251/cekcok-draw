import { persistCanvas } from '@/features/canvas/utils/persistCanvas';
import { clipSelection } from '@/utils/selection';
import { useState, useRef, useCallback } from 'react';
import { useEditorStore } from '@/stores/editorStore';
import { useShallow } from 'zustand/react/shallow';
import { useDocumentStore } from '@/stores/documentStore';
import { DocumentInfo } from '@/types';
import { hexToRgba, rgbaToHex } from '@/utils/color';
import { floodFill } from '@/features/tools/utils/floodFill';
import { toast } from '@/stores/toastStore';
import * as bridge from '@/services/tauriBridge';

interface UseVectorInteractionsProps {
  doc: DocumentInfo | null;
  layerCanvasesRef: React.RefObject<Map<string, HTMLCanvasElement>>;
}

type DragState = { start: { x: number; y: number }; current: { x: number; y: number } } | null;

export const useVectorInteractions = ({ doc, layerCanvasesRef }: UseVectorInteractionsProps) => {
  const {
    activeTool,
    brushSettings,
    shapeSettings,
    gradientType,
    primaryColor,
    secondaryColor,
    setPrimaryColor,
    selection,
    setSelection,
    setActiveTextNode,
    bucketTolerance,
    bucketContiguous,
  } = useEditorStore(
    useShallow((s) => ({
      activeTool: s.activeTool,
      brushSettings: s.brushSettings,
      shapeSettings: s.shapeSettings,
      gradientType: s.gradientType,
      primaryColor: s.primaryColor,
      secondaryColor: s.secondaryColor,
      setPrimaryColor: s.setPrimaryColor,
      selection: s.selection,
      setSelection: s.setSelection,
      setActiveTextNode: s.setActiveTextNode,
      bucketTolerance: s.bucketTolerance,
      bucketContiguous: s.bucketContiguous,
    }))
  );

  const bumpCanvasRevision = useDocumentStore((s) => s.bumpCanvasRevision);

  const [gradientDrag, setGradientDrag] = useState<DragState>(null);
  const [shapeDrag, setShapeDrag] = useState<DragState>(null);

  const selectionStartRef = useRef<{ x: number; y: number } | null>(null);
  const gradientStartRef = useRef<{ x: number; y: number } | null>(null);
  const shapeStartRef = useRef<{ x: number; y: number } | null>(null);
  const moveStartRef = useRef<{ x: number; y: number } | null>(null);
  const moveDragRef = useRef<DragState>(null);
  const moveBufferRef = useRef<HTMLCanvasElement | null>(null);
  const originalBaseBufferRef = useRef<HTMLCanvasElement | null>(null);

  // Composited Eyedropper: samples the visible pixel stack bottom-to-top using a 1x1 canvas
  const sampleColorAt = useCallback(
    (pos: { x: number; y: number }) => {
      if (!doc) return;
      const px = Math.floor(pos.x);
      const py = Math.floor(pos.y);
      if (px < 0 || px >= doc.width || py < 0 || py >= doc.height) return;

      try {
        const sampleCanvas = document.createElement('canvas');
        sampleCanvas.width = 1;
        sampleCanvas.height = 1;
        const sCtx = sampleCanvas.getContext('2d');
        if (!sCtx) return;

        let sampledAny = false;
        for (const layer of doc.layers) {
          if (!layer.visible || layer.opacity <= 0) continue;
          const layerCanvas = layerCanvasesRef.current?.get(layer.id);
          if (!layerCanvas) continue;
          sCtx.save();
          sCtx.globalAlpha = layer.opacity;
          sCtx.drawImage(layerCanvas, px, py, 1, 1, 0, 0, 1, 1);
          sCtx.restore();
          sampledAny = true;
        }

        if (!sampledAny) return;
        const pixel = sCtx.getImageData(0, 0, 1, 1).data;
        if (pixel[3] === 0) return;
        setPrimaryColor(rgbaToHex(pixel[0], pixel[1], pixel[2]));
      } catch {
        // ignore transient readback errors
      }
    },
    [doc, layerCanvasesRef, setPrimaryColor]
  );

  const handlePaintBucket = useCallback(
    (pos: { x: number; y: number }) => {
      if (!doc || !doc.active_layer_id) return;
      const canvas =
        layerCanvasesRef.current?.get(doc.active_layer_id) ||
        (document.getElementById(
          `layer-canvas-${doc.active_layer_id}`
        ) as HTMLCanvasElement | null);
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const fillColor = hexToRgba(primaryColor, Math.round(brushSettings.opacity * 255));
      const filled = floodFill(
        ctx,
        doc.width,
        doc.height,
        pos.x,
        pos.y,
        fillColor,
        bucketTolerance ?? 32,
        selection,
        bucketContiguous ?? true
      );

      if (!filled) return;

      bumpCanvasRevision();
      void persistCanvas(canvas, doc, doc.active_layer_id, 'Paint Bucket Fill');
    },
    [
      brushSettings.opacity,
      bucketContiguous,
      bucketTolerance,
      bumpCanvasRevision,
      doc,
      layerCanvasesRef,
      primaryColor,
      selection,
    ]
  );

  const applyGradient = useCallback(
    (start: { x: number; y: number }, end: { x: number; y: number }) => {
      if (!doc || !doc.active_layer_id) return;
      const canvas = layerCanvasesRef.current?.get(doc.active_layer_id);
      const ctx = canvas?.getContext('2d');
      if (!canvas || !ctx) return;

      ctx.save();
      clipSelection(ctx, selection);
      const radius = Math.max(1, Math.hypot(end.x - start.x, end.y - start.y));
      const grad =
        gradientType === 'radial'
          ? ctx.createRadialGradient(start.x, start.y, 0, start.x, start.y, radius)
          : ctx.createLinearGradient(start.x, start.y, end.x, end.y);
      grad.addColorStop(0, primaryColor);
      grad.addColorStop(1, secondaryColor);
      ctx.fillStyle = grad;
      ctx.globalAlpha = brushSettings.opacity;
      ctx.fillRect(0, 0, doc.width, doc.height);
      ctx.restore();
      bumpCanvasRevision();
      const label = gradientType === 'radial' ? 'Radial Gradient' : 'Linear Gradient';
      void persistCanvas(canvas, doc, doc.active_layer_id, label);
    },
    [
      brushSettings.opacity,
      bumpCanvasRevision,
      doc,
      gradientType,
      layerCanvasesRef,
      primaryColor,
      secondaryColor,
      selection,
    ]
  );

  const startMove = useCallback(
    (pos: { x: number; y: number }) => {
      if (!doc || !doc.active_layer_id) return;
      const canvas = layerCanvasesRef.current?.get(doc.active_layer_id);
      if (!canvas) return;

      moveStartRef.current = { x: pos.x, y: pos.y };
      moveDragRef.current = { start: pos, current: pos };

      if (!moveBufferRef.current) moveBufferRef.current = document.createElement('canvas');
      if (!originalBaseBufferRef.current) {
        originalBaseBufferRef.current = document.createElement('canvas');
      }
      const buf = moveBufferRef.current;
      const baseBuf = originalBaseBufferRef.current;
      buf.width = canvas.width;
      buf.height = canvas.height;
      baseBuf.width = canvas.width;
      baseBuf.height = canvas.height;

      const bCtx = buf.getContext('2d');
      const baseCtx = baseBuf.getContext('2d');
      const ctx = canvas.getContext('2d');

      if (bCtx && baseCtx && ctx) {
        bCtx.clearRect(0, 0, buf.width, buf.height);
        bCtx.save();

        if (selection && selection.active) {
          const hist = useDocumentStore.getState().history;
          if (hist.length > 0) {
            useDocumentStore.getState().recordHistorySelection(hist[hist.length - 1].id, selection);
          }
          clipSelection(bCtx, selection);
          bCtx.drawImage(canvas, 0, 0);

          ctx.save();
          clipSelection(ctx, selection);
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.restore();
        } else {
          bCtx.drawImage(canvas, 0, 0);
          ctx.clearRect(0, 0, canvas.width, canvas.height);
        }
        bCtx.restore();

        baseCtx.clearRect(0, 0, baseBuf.width, baseBuf.height);
        baseCtx.drawImage(canvas, 0, 0);
      }
    },
    [doc, layerCanvasesRef, selection]
  );

  const updateMove = useCallback(
    (pos: { x: number; y: number }) => {
      if (
        !doc ||
        !doc.active_layer_id ||
        !moveStartRef.current ||
        !moveBufferRef.current ||
        !originalBaseBufferRef.current
      ) {
        return;
      }
      const canvas = layerCanvasesRef.current?.get(doc.active_layer_id);
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dx = Math.round(pos.x - moveStartRef.current.x);
      const dy = Math.round(pos.y - moveStartRef.current.y);

      moveDragRef.current = { start: moveStartRef.current, current: pos };

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(originalBaseBufferRef.current, 0, 0);
      ctx.drawImage(moveBufferRef.current, dx, dy);

      if (selection && selection.active) {
        const marchingAnts = document.getElementById('react-marching-ants');
        if (marchingAnts) {
          marchingAnts.style.transform = `translate(${dx}px, ${dy}px)`;
        }
      }
    },
    [doc, layerCanvasesRef, selection]
  );

  const endMove = useCallback(() => {
    const activeDrag = moveDragRef.current;
    if (!moveStartRef.current || !doc?.active_layer_id) return;
    const dx = activeDrag ? Math.round(activeDrag.current.x - activeDrag.start.x) : 0;
    const dy = activeDrag ? Math.round(activeDrag.current.y - activeDrag.start.y) : 0;
    moveStartRef.current = null;
    moveDragRef.current = null;
    const canvas = layerCanvasesRef.current.get(doc.active_layer_id);
    const ctx = canvas?.getContext('2d');
    const baseBuf = originalBaseBufferRef.current;
    const moveBuf = moveBufferRef.current;
    if (canvas && ctx && baseBuf && moveBuf) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(baseBuf, 0, 0);
      ctx.drawImage(moveBuf, dx, dy);
    }
    // Release full-document offscreen buffers immediately to avoid retaining 100MB+ on 4K canvases
    if (baseBuf) {
      baseBuf.width = 0;
      baseBuf.height = 0;
    }
    if (moveBuf) {
      moveBuf.width = 0;
      moveBuf.height = 0;
    }
    const ants = document.getElementById('react-marching-ants');
    if (ants) ants.style.transform = '';
    if (!canvas || !ctx || (dx === 0 && dy === 0)) return;
    bumpCanvasRevision();

    if (selection?.active) {
      const origX = Math.round(selection.x);
      const origY = Math.round(selection.y);
      const origW = Math.round(selection.width);
      const origH = Math.round(selection.height);
      const dirtyMinX = Math.max(0, Math.min(origX, origX + dx));
      const dirtyMinY = Math.max(0, Math.min(origY, origY + dy));
      const dirtyMaxX = Math.min(doc.width, Math.max(origX + origW, origX + dx + origW));
      const dirtyMaxY = Math.min(doc.height, Math.max(origY + origH, origY + dy + origH));
      const dirtyW = dirtyMaxX - dirtyMinX;
      const dirtyH = dirtyMaxY - dirtyMinY;

      useEditorStore.getState().setSelection({
        ...selection,
        x: selection.x + dx,
        y: selection.y + dy,
        path: selection.path?.map((p) => ({ x: p.x + dx, y: p.y + dy })),
      });

      if (dirtyW > 0 && dirtyH > 0) {
        const dirtyPixels = ctx.getImageData(dirtyMinX, dirtyMinY, dirtyW, dirtyH).data;
        void bridge
          .writeLayerPixels(
            dirtyMinX,
            dirtyMinY,
            dirtyW,
            dirtyH,
            dirtyPixels,
            doc.active_layer_id,
            'Move Selection'
          )
          .then(() => useDocumentStore.getState().refreshHistory())
          .catch((err) => {
            useDocumentStore.setState({ isDirty: true, error: String(err) });
            toast.error('Could not move selection', String(err));
          });
      }
    } else {
      void bridge
        .moveLayerContent(doc.active_layer_id, dx, dy)
        .then(() => useDocumentStore.getState().refreshHistory())
        .catch((err) => {
          useDocumentStore.setState({ isDirty: true, error: String(err) });
          toast.error('Could not move layer', String(err));
        });

      const text = useEditorStore.getState().textLayersData[doc.active_layer_id];
      if (text) {
        useEditorStore
          .getState()
          .setTextLayerData(doc.active_layer_id, { ...text, x: text.x + dx, y: text.y + dy });
      }
    }
  }, [bumpCanvasRevision, doc, selection, layerCanvasesRef]);

  const bakeShapeToCanvas = useCallback(
    async (start: { x: number; y: number }, end: { x: number; y: number }) => {
      if (!doc || !doc.active_layer_id) return;

      let targetLayerId = doc.active_layer_id;
      const prefix = shapeSettings.type.charAt(0).toUpperCase() + shapeSettings.type.slice(1);
      const existingCount = doc.layers.filter((l) => l.name.startsWith(prefix)).length;
      const shapeLayerName = `${prefix} ${existingCount + 1}`;
      try {
        await useDocumentStore.getState().addNewLayer(shapeLayerName, 'shape');
        const currentDoc = useDocumentStore.getState().doc;
        if (currentDoc?.active_layer_id) targetLayerId = currentDoc.active_layer_id;
      } catch {
        // Fallback to current layer if add fails
      }

      const strokeRgba = hexToRgba(secondaryColor, 255);
      const fillRgba = hexToRgba(primaryColor, 255);

      bridge
        .applyShape(
          shapeSettings.type,
          start.x,
          start.y,
          end.x,
          end.y,
          strokeRgba,
          fillRgba,
          shapeSettings.strokeWidth,
          shapeSettings.radius,
          shapeSettings.fill,
          shapeSettings.stroke,
          targetLayerId
        )
        .then(() => {
          useDocumentStore.getState().refreshHistory();
          useDocumentStore.getState().syncLayersFromRust();
        })
        .catch((err) => {
          toast.error('Could not draw shape', String(err));
        });
    },
    [doc, primaryColor, secondaryColor, shapeSettings]
  );

  return {
    gradientDrag,
    setGradientDrag,
    shapeDrag,
    setShapeDrag,
    moveDragRef,
    selectionStartRef,
    gradientStartRef,
    shapeStartRef,
    sampleColorAt,
    handlePaintBucket,
    applyGradient,
    startMove,
    updateMove,
    endMove,
    bakeShapeToCanvas,
    activeTool,
    shapeSettings,
    selection,
    setSelection,
    setActiveTextNode,
  };
};
