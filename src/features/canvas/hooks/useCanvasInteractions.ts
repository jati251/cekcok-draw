import { useRef } from 'react';
import { BrushPoint, ToolType } from '@/types';
import { extractPointerDetails } from '@/features/canvas/utils/tablet';
import { toast } from '@/stores/toastStore';
import { useEditorStore } from '@/stores/editorStore';
import { useDocumentStore } from '@/stores/documentStore';
import { handleCanvasTextInteraction } from '@/features/canvas/utils/canvasTextSelection';
import { UseCanvasInteractionsProps } from '@/features/canvas/types/interactionTypes';

const MODIFYING_TOOLS = new Set<ToolType>([
  'brush',
  'eraser',
  'dodge',
  'burn',
  'smudge',
  'blur',
  'paint_bucket',
  'gradient',
  'move',
  'shape',
  'text',
]);

const STROKE_TOOLS = new Set<ToolType>(['brush', 'eraser', 'dodge', 'burn', 'smudge', 'blur']);

export const useCanvasInteractions = (props: UseCanvasInteractionsProps) => {
  const {
    doc,
    activeTool,
    setActiveTool,
    setContextMenuPos,
    setTabletTelemetry,
    startPanning,
    screenToCanvas,
    startMove,
    zoomAtPoint,
    sampleColorAt,
    handlePaintBucket,
    setActiveTextNode,
    gradientStartRef,
    setGradientDrag,
    shapeStartRef,
    setShapeDrag,
    selectionStartRef,
    selectionDragRef,
    startStroke,
    isPanningRef,
    updatePanning,
    isDrawingRef,
    strokePointsRef,
    processSmoothPoint,
    drawStrokeSegment,
    setCursorPos,
    moveDragRef,
    updateMove,
    gradientDrag,
    applyGradient,
    shapeDrag,
    bakeShapeToCanvas,
    stopPanning,
    endMove,
    endStroke,
    previousToolBeforeEraserRef,
  } = props;

  const lassoPointsStrRef = useRef('');

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (useDocumentStore.getState().isLoading || !doc) return;
    setContextMenuPos(null);

    if (e.button === 2) return;

    const { point: rawPointData, telemetry } = extractPointerDetails(e);
    setTabletTelemetry(telemetry);

    // Resolve effective tool immediately so stylus physical eraser works on the very first stroke
    let effectiveTool: ToolType = activeTool;
    if (telemetry.isEraser && activeTool !== 'eraser') {
      previousToolBeforeEraserRef.current = activeTool;
      setActiveTool('eraser');
      effectiveTool = 'eraser';
    }

    if (effectiveTool !== 'text') {
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ignore capture errors
      }
    }

    if (e.button === 1 || effectiveTool === 'hand' || e.buttons === 4) {
      startPanning(e.clientX, e.clientY);
      return;
    }

    const pos = screenToCanvas(e.clientX, e.clientY);
    const activeLayer = doc.layers.find((l) => l.id === doc.active_layer_id);

    if (MODIFYING_TOOLS.has(effectiveTool) && activeLayer) {
      if (activeLayer.locked) {
        toast.warning('Layer Locked', 'Unlock the layer to edit.');
        return;
      }
      if (!activeLayer.visible) {
        toast.warning('Layer Hidden', 'Make the layer visible to edit.');
        return;
      }
    }

    if (effectiveTool === 'move') {
      startMove(pos);
      return;
    }

    if (effectiveTool === 'zoom') {
      zoomAtPoint(e.clientX, e.clientY, e.altKey ? 1 / 1.4 : 1.4);
      return;
    }

    if (effectiveTool === 'eyedropper') {
      sampleColorAt(pos);
      return;
    }

    if (effectiveTool === 'paint_bucket') {
      handlePaintBucket(pos);
      return;
    }

    if (effectiveTool === 'text') {
      handleCanvasTextInteraction(pos, doc, setActiveTextNode);
      return;
    }

    if (effectiveTool === 'gradient') {
      gradientStartRef.current = { x: pos.x, y: pos.y };
      setGradientDrag({ start: pos, current: pos });
      return;
    }

    if (effectiveTool === 'shape') {
      shapeStartRef.current = { x: pos.x, y: pos.y };
      setShapeDrag({ start: pos, current: pos });
      return;
    }

    if (effectiveTool === 'selection') {
      selectionStartRef.current = { x: pos.x, y: pos.y };
      selectionDragRef.current = { x: pos.x, y: pos.y, width: 0, height: 0, active: true };
      useEditorStore.getState().setSelection(null);
      return;
    }

    if (effectiveTool === 'lasso') {
      lassoPointsStrRef.current = `${pos.x},${pos.y}`;
      selectionDragRef.current = {
        x: pos.x,
        y: pos.y,
        width: 0,
        height: 0,
        active: true,
        path: [{ x: pos.x, y: pos.y }],
      };
      useEditorStore.getState().setSelection(null);
      return;
    }

    if (STROKE_TOOLS.has(effectiveTool)) {
      startStroke({
        x: pos.x,
        y: pos.y,
        pressure: rawPointData.pressure,
        tiltX: rawPointData.tiltX,
        tiltY: rawPointData.tiltY,
        twist: rawPointData.twist,
        pointerType: rawPointData.pointerType,
      });
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!doc) return;

    if (isPanningRef.current) {
      updatePanning(e.clientX, e.clientY);
      return;
    }

    if (isDrawingRef.current) {
      let coalescedEvents =
        typeof e.nativeEvent.getCoalescedEvents === 'function'
          ? e.nativeEvent.getCoalescedEvents()
          : [e.nativeEvent];
      if (!coalescedEvents.length) coalescedEvents = [e.nativeEvent];

      let lastPt =
        strokePointsRef.current.length > 0
          ? strokePointsRef.current[strokePointsRef.current.length - 1]
          : null;

      for (const rawEv of coalescedEvents) {
        const subDetails = extractPointerDetails(rawEv);
        const subCanvasPos = screenToCanvas(subDetails.point.x, subDetails.point.y);

        if (e.shiftKey && strokePointsRef.current.length > 0) {
          const originPt = strokePointsRef.current[0];
          if (Math.abs(subCanvasPos.x - originPt.x) > Math.abs(subCanvasPos.y - originPt.y)) {
            subCanvasPos.y = originPt.y;
          } else {
            subCanvasPos.x = originPt.x;
          }
        }

        const smoothed = processSmoothPoint({
          x: subCanvasPos.x,
          y: subCanvasPos.y,
          pressure: subDetails.point.pressure,
          tiltX: subDetails.point.tiltX,
          tiltY: subDetails.point.tiltY,
          twist: subDetails.point.twist,
          pointerType: subDetails.point.pointerType,
        });

        if (lastPt) {
          const len = strokePointsRef.current.length;
          const pPrev2 = len >= 2 ? strokePointsRef.current[len - 2] : null;
          drawStrokeSegment(lastPt, smoothed, pPrev2);
        }
        lastPt = smoothed;
        strokePointsRef.current.push(smoothed);
      }
      return;
    }

    const { telemetry } = extractPointerDetails(e);
    setTabletTelemetry(telemetry);

    const pos = screenToCanvas(e.clientX, e.clientY);
    setCursorPos({ x: Math.round(pos.x), y: Math.round(pos.y) });

    if (activeTool === 'move' && moveDragRef.current) {
      updateMove(pos);
      return;
    }

    if (gradientStartRef.current && activeTool === 'gradient') {
      setGradientDrag({ start: gradientStartRef.current, current: pos });
      return;
    }

    if (shapeStartRef.current && activeTool === 'shape') {
      setShapeDrag({ start: shapeStartRef.current, current: pos });
      return;
    }

    if (selectionStartRef.current && activeTool === 'selection') {
      const sx = selectionStartRef.current.x;
      const sy = selectionStartRef.current.y;
      const newSel = {
        x: Math.min(sx, pos.x),
        y: Math.min(sy, pos.y),
        width: Math.abs(pos.x - sx),
        height: Math.abs(pos.y - sy),
        active: true,
      };
      selectionDragRef.current = newSel;

      const marquee = document.getElementById('fast-selection-marquee');
      if (marquee) {
        marquee.style.left = `${newSel.x}px`;
        marquee.style.top = `${newSel.y}px`;
        marquee.style.width = `${newSel.width}px`;
        marquee.style.height = `${newSel.height}px`;
        marquee.style.display = 'block';
      }
      return;
    }

    if (activeTool === 'lasso' && selectionDragRef.current?.path) {
      selectionDragRef.current.path.push({ x: pos.x, y: pos.y });
      lassoPointsStrRef.current += ` ${pos.x},${pos.y}`;
      const pathEl = document.getElementById('fast-lasso-path');
      const pathEl2 = document.getElementById('fast-lasso-path-2');
      if (pathEl && pathEl2) {
        pathEl.setAttribute('points', lassoPointsStrRef.current);
        pathEl2.setAttribute('points', lassoPointsStrRef.current);
        pathEl.parentElement!.style.display = 'block';
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    setTabletTelemetry({ pressure: 0 });

    if (previousToolBeforeEraserRef.current) {
      setActiveTool(previousToolBeforeEraserRef.current);
      previousToolBeforeEraserRef.current = null;
    }

    if (isPanningRef.current) {
      stopPanning();
      return;
    }

    if (moveDragRef.current) {
      endMove();
      return;
    }

    if (gradientDrag) {
      if (activeTool === 'gradient') applyGradient(gradientDrag.start, gradientDrag.current);
      setGradientDrag(null);
      gradientStartRef.current = null;
      return;
    }

    if (shapeDrag) {
      if (activeTool === 'shape') bakeShapeToCanvas(shapeDrag.start, shapeDrag.current);
      setShapeDrag(null);
      shapeStartRef.current = null;
      return;
    }

    if (selectionStartRef.current) {
      selectionStartRef.current = null;
      const marquee = document.getElementById('fast-selection-marquee');
      if (marquee) marquee.style.display = 'none';

      const finalSel = selectionDragRef.current;
      if (finalSel && finalSel.width > 5 && finalSel.height > 5) {
        useEditorStore.getState().setSelection(finalSel);
      }
      selectionDragRef.current = null;
      return;
    }

    if (selectionDragRef.current?.path) {
      const svgEl = document.getElementById('fast-lasso-svg');
      if (svgEl) svgEl.style.display = 'none';
      lassoPointsStrRef.current = '';

      const finalSel = selectionDragRef.current;
      if (finalSel.path && finalSel.path.length > 5) {
        let minX = Infinity,
          minY = Infinity,
          maxX = -Infinity,
          maxY = -Infinity;
        for (const point of finalSel.path) {
          if (point.x < minX) minX = point.x;
          if (point.y < minY) minY = point.y;
          if (point.x > maxX) maxX = point.x;
          if (point.y > maxY) maxY = point.y;
        }
        finalSel.x = minX;
        finalSel.y = minY;
        finalSel.width = maxX - minX;
        finalSel.height = maxY - minY;
        useEditorStore.getState().setSelection(finalSel);
      }
      selectionDragRef.current = null;
      return;
    }

    if (isDrawingRef.current) {
      const { point: rawPointData } = extractPointerDetails(e);
      const finalCanvasPos = screenToCanvas(rawPointData.x, rawPointData.y);
      const points = strokePointsRef.current;
      if (points.length > 0 && e.type === 'pointerup') {
        const lastPt = points[points.length - 1];
        if (e.shiftKey) {
          const origin = points[0];
          if (Math.abs(finalCanvasPos.x - origin.x) > Math.abs(finalCanvasPos.y - origin.y)) {
            finalCanvasPos.y = origin.y;
          } else {
            finalCanvasPos.x = origin.x;
          }
        }
        if (Math.hypot(finalCanvasPos.x - lastPt.x, finalCanvasPos.y - lastPt.y) > 1.5) {
          const finalPt: BrushPoint = {
            ...lastPt,
            x: finalCanvasPos.x,
            y: finalCanvasPos.y,
            pressure: lastPt.pointerType === 'pen' ? 0 : lastPt.pressure,
          };
          const len = points.length;
          drawStrokeSegment(lastPt, finalPt, len >= 2 ? points[len - 2] : null);
          points.push(finalPt);
        }
      }
      endStroke();
    }
  };

  return {
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
  };
};
