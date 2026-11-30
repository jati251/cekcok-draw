import { invalidateCanvasPreview } from '@/features/canvas/utils/previewInvalidation';
import { useCallback, useRef } from 'react';
import { BrushPoint, ToolType, BrushSettings, DocumentInfo } from '@/types';
import { StrokeStabilizer } from '@/features/canvas/utils/tablet';
import { useEditorStore } from '@/stores/editorStore';
import { useStrokeRenderer } from '@/features/canvas/hooks/useStrokeRenderer';
import { useStrokeBaker } from '@/features/canvas/hooks/useStrokeBaker';
import { clipSelection } from '@/utils/selection';

interface UseCanvasDrawingProps {
  doc: DocumentInfo | null;
  activeTool: ToolType;
  brushSettings: BrushSettings;
  zoom: number;
  liveStrokeCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  layerCanvasesRef: React.RefObject<Map<string, HTMLCanvasElement>>;
}

export const useCanvasDrawing = ({
  doc,
  activeTool,
  brushSettings,
  zoom,
  liveStrokeCanvasRef,
  layerCanvasesRef,
}: UseCanvasDrawingProps) => {
  const strokePointsRef = useRef<BrushPoint[]>([]);
  const isDrawingRef = useRef(false);
  const selection = useEditorStore((s) => s.selection);
  const strokeBoundingBoxRef = useRef<{
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
  } | null>(null);
  const stabilizerRef = useRef<StrokeStabilizer>(new StrokeStabilizer());

  const applySelectionClip = useCallback(
    (ctx: CanvasRenderingContext2D) => {
      clipSelection(ctx, selection);
    },
    [selection]
  );

  const { bakeStrokeToLayer } = useStrokeBaker({
    doc,
    activeTool,
    brushSettings,
    liveStrokeCanvasRef,
    layerCanvasesRef,
    strokePointsRef,
    strokeBoundingBoxRef,
    applySelectionClip,
  });

  const expandBoundingBox = useCallback((x: number, y: number, radius: number) => {
    const pad = radius + 4;
    const box = strokeBoundingBoxRef.current;
    if (!box) {
      strokeBoundingBoxRef.current = {
        minX: x - pad,
        minY: y - pad,
        maxX: x + pad,
        maxY: y + pad,
      };
    } else {
      if (x - pad < box.minX) box.minX = x - pad;
      if (y - pad < box.minY) box.minY = y - pad;
      if (x + pad > box.maxX) box.maxX = x + pad;
      if (y + pad > box.maxY) box.maxY = y + pad;
    }
  }, []);

  const getToolColor = useCallback((): [number, number, number, number] => {
    if (activeTool === 'eraser') return [0, 0, 0, 255];
    if (activeTool === 'dodge') return [255, 255, 255, 255];
    if (activeTool === 'burn') return [0, 0, 0, 255];
    return brushSettings.color;
  }, [activeTool, brushSettings.color]);

  const { drawStrokeSegment: rawDrawStrokeSegment, drawInitialDot } = useStrokeRenderer({
    doc,
    activeTool,
    brushSettings,
    liveStrokeCanvasRef,
    layerCanvasesRef,
    expandBoundingBox,
    applySelectionClip,
    getToolColor,
  });

  const drawStrokeSegment = useCallback(
    (...args: Parameters<typeof rawDrawStrokeSegment>) => {
      rawDrawStrokeSegment(...args);
      invalidateCanvasPreview();
    },
    [rawDrawStrokeSegment]
  );

  const processSmoothPoint = useCallback(
    (rawPoint: BrushPoint): BrushPoint => {
      const smoothing = brushSettings.smoothing ?? 0.15;
      return stabilizerRef.current.processPoint(rawPoint, smoothing, zoom);
    },
    [brushSettings.smoothing, zoom]
  );

  const startStroke = useCallback(
    (rawPoint: BrushPoint) => {
      stabilizerRef.current.reset(rawPoint);
      isDrawingRef.current = true;
      strokePointsRef.current = [rawPoint];
      drawInitialDot(rawPoint);
      invalidateCanvasPreview();
    },
    [drawInitialDot]
  );

  const endStroke = useCallback(() => {
    isDrawingRef.current = false;
    stabilizerRef.current.reset();
    bakeStrokeToLayer();
    invalidateCanvasPreview();
  }, [bakeStrokeToLayer]);

  return {
    strokePointsRef,
    isDrawingRef,
    startStroke,
    endStroke,
    drawInitialDot,
    drawStrokeSegment,
    processSmoothPoint,
    bakeStrokeToLayer,
  };
};
