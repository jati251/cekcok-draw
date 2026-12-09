import { needsCompositePreview } from '@/utils/layerCompositor';
import React, { useMemo, useRef, useState } from 'react';
import { useEditorStore } from '@/stores/editorStore';
import { useShallow } from 'zustand/react/shallow';
import { useDocumentStore } from '@/stores/documentStore';
import { ToolType, SelectionArea } from '@/types';
import { LayerStack } from '@/features/layers/components/LayerStack';
import { PixelGrid } from '@/features/canvas/components/PixelGrid';
import { MarchingAntsSelection } from '@/features/canvas/components/MarchingAntsSelection';
import { GradientVector } from '@/features/canvas/components/GradientVector';
import { ShapeOverlay } from '@/features/canvas/components/ShapeOverlay';
import { TextLayerOverlay } from '@/features/canvas/components/TextLayerOverlay';
import { BrushCursorRing } from '@/features/canvas/components/BrushCursorRing';
import { ContextMenu } from '@/features/layers/components/ContextMenu';
import { TransformOverlay } from '@/features/canvas/components/TransformOverlay';
import { CropOverlay } from '@/features/canvas/components/CropOverlay';
import { DragDropOverlay } from '@/features/canvas/components/DragDropOverlay';
import { RulersOverlay } from '@/features/canvas/components/RulersOverlay';
import { SymmetryGuides } from '@/features/canvas/components/SymmetryGuides';
import { useCanvasDrawing } from '@/features/canvas/hooks/useCanvasDrawing';
import { useCanvasViewport } from '@/features/canvas/hooks/useCanvasViewport';
import { useVectorInteractions } from '@/features/tools/hooks/useVectorInteractions';
import { useCanvasInteractions } from '@/features/canvas/hooks/useCanvasInteractions';
import { useCanvasDropZone } from '@/features/canvas/hooks/useCanvasDropZone';
import { useClipboardLayer } from '@/features/canvas/hooks/useClipboardLayer';

export const CanvasViewport: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewportBoxRef = useRef<HTMLDivElement>(null);
  const liveStrokeCanvasRef = useRef<HTMLCanvasElement>(null);
  const selectionDragRef = useRef<SelectionArea | null>(null);
  const layerCanvasesRef = useRef<Map<string, HTMLCanvasElement>>(new Map());
  const [contextMenuPos, setContextMenuPos] = useState<{ x: number; y: number } | null>(null);
  const [containerSize, setContainerSize] = useState({ width: 0, height: 0 });
  const previousToolBeforeEraserRef = useRef<ToolType | null>(null);

  const doc = useDocumentStore((s) => s.doc);
  const {
    activeTool,
    setActiveTool,
    brushSettings,
    shapeSettings,
    primaryColor,
    secondaryColor,
    pan,
    showGrid,
    theme,
    pasteboardShade,
    canvasFlippedH,
    setTabletTelemetry,
  } = useEditorStore(
    useShallow((s) => ({
      activeTool: s.activeTool,
      setActiveTool: s.setActiveTool,
      brushSettings: s.brushSettings,
      shapeSettings: s.shapeSettings,
      primaryColor: s.primaryColor,
      secondaryColor: s.secondaryColor,
      pan: s.pan,
      showGrid: s.showGrid,
      theme: s.theme,
      pasteboardShade: s.pasteboardShade,
      canvasFlippedH: s.canvasFlippedH,
      setTabletTelemetry: s.setTabletTelemetry,
    }))
  );

  const {
    isPanning,
    isHoveringCanvas,
    setIsHoveringCanvas,
    screenToCanvas,
    zoomAtPoint,
    handleWheel,
    startPanning,
    updatePanning,
    stopPanning,
    isPanningRef,
    zoom,
    setCursorPos,
  } = useCanvasViewport({ doc, containerRef, viewportBoxRef });

  const {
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
    setActiveTextNode,
  } = useVectorInteractions({ doc, layerCanvasesRef });

  const {
    isDrawingRef,
    strokePointsRef,
    startStroke,
    endStroke,
    drawStrokeSegment,
    processSmoothPoint,
  } = useCanvasDrawing({
    doc,
    activeTool,
    brushSettings,
    zoom,
    liveStrokeCanvasRef,
    layerCanvasesRef,
  });

  const { handlePointerDown, handlePointerMove, handlePointerUp } = useCanvasInteractions({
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
  });

  React.useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const updateSize = () =>
      setContainerSize({ width: container.clientWidth, height: container.clientHeight });
    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  const nativeViewport = useMemo(() => {
    const width = Math.min(doc?.width || 0, Math.ceil(containerSize.width / zoom) + 2);
    const height = Math.min(doc?.height || 0, Math.ceil(containerSize.height / zoom) + 2);
    const x = Math.max(
      0,
      Math.min(
        (doc?.width || 0) - width,
        Math.floor((doc?.width || 0) / 2 - (containerSize.width / 2 + pan.x) / zoom)
      )
    );
    const y = Math.max(
      0,
      Math.min(
        (doc?.height || 0) - height,
        Math.floor((doc?.height || 0) / 2 - (containerSize.height / 2 + pan.y) / zoom)
      )
    );
    return { x, y, width, height };
  }, [containerSize, doc?.height, doc?.width, pan.x, pan.y, zoom]);

  const { isDraggingFile, handleDragOver, handleDragLeave, handleDrop } = useCanvasDropZone();
  useClipboardLayer();

  if (!doc) return null;

  const isLightTheme =
    theme === 'light' ||
    (theme === 'system' &&
      typeof window !== 'undefined' &&
      !window.matchMedia('(prefers-color-scheme: dark)').matches);

  const pasteboardBgClass =
    pasteboardShade === 'dark'
      ? 'bg-[#1a1b1f]'
      : pasteboardShade === 'light'
        ? 'bg-[#dde1e8]'
        : 'bg-ps-pasteboard';

  const liveStrokeBlendMode: React.CSSProperties['mixBlendMode'] =
    activeTool === 'dodge'
      ? 'screen'
      : activeTool === 'burn' || (activeTool === 'brush' && brushSettings.type === 'marker')
        ? 'multiply'
        : 'normal';

  const cursorClass = isPanning
    ? 'cursor-grabbing'
    : activeTool === 'hand'
      ? 'cursor-grab'
      : activeTool === 'move'
        ? 'cursor-move'
        : activeTool === 'zoom'
          ? 'cursor-zoom-in'
          : 'cursor-crosshair';

  return (
    <main
      ref={containerRef}
      onWheel={handleWheel}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onPointerEnter={() => setIsHoveringCanvas(true)}
      onPointerLeave={() => setIsHoveringCanvas(false)}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onContextMenu={(e) => {
        e.preventDefault();
        setContextMenuPos({ x: e.clientX, y: e.clientY });
      }}
      className={`flex-1 relative overflow-hidden ${pasteboardBgClass} select-none touch-none ${cursorClass}`}
    >
      <RulersOverlay />

      {canvasFlippedH && (
        <div className="absolute top-7 left-1/2 -translate-x-1/2 z-30 pointer-events-none px-2.5 py-0.5 rounded bg-ps-surface/90 border border-ps-border text-[10px] font-medium text-ps-active shadow-studio-subtle">
          Mirrored View (Shift+F to reset)
        </div>
      )}

      <div
        ref={viewportBoxRef}
        style={{
          position: 'absolute',
          left: '50%',
          top: '50%',
          width: `${doc.width}px`,
          height: `${doc.height}px`,
          transform: `translate3d(calc(-50% + ${pan.x}px), calc(-50% + ${pan.y}px), 0) scale(${canvasFlippedH ? -zoom : zoom}, ${zoom})`,
          transformOrigin: 'center center',
          boxShadow: isLightTheme
            ? '0 10px 30px -6px rgba(0,0,0,0.16), 0 0 0 1px rgba(0,0,0,0.12)'
            : '0 20px 50px -12px rgba(0,0,0,0.75), 0 0 0 1px rgba(255,255,255,0.08)',
          willChange: isPanning || zoom !== 1 ? 'transform' : 'auto',
        }}
        className="transition-none"
      >
        <div
          className="absolute inset-0 viewport-checkerboard"
          aria-hidden="true"
          style={{
            backgroundSize: `${16 / zoom}px ${16 / zoom}px`,
            backgroundPosition: `0 0, 0 ${8 / zoom}px, ${8 / zoom}px -${8 / zoom}px, -${8 / zoom}px 0px`,
          }}
        />
        <LayerStack
          doc={doc}
          layerCanvasesRef={layerCanvasesRef}
          viewport={nativeViewport}
          liveStrokeCanvasRef={liveStrokeCanvasRef}
        />

        <canvas
          ref={liveStrokeCanvasRef}
          width={doc.width}
          height={doc.height}
          style={{
            opacity: brushSettings.opacity,
            mixBlendMode: liveStrokeBlendMode,
            visibility: needsCompositePreview(doc) ? 'hidden' : 'visible',
          }}
          className="absolute inset-0 pointer-events-none z-10"
        />

        <div
          id="fast-selection-marquee"
          className="absolute pointer-events-none z-40 bg-ps-active/10 border border-dashed border-white shadow-[0_0_0_1px_rgba(0,0,0,0.7)]"
          style={{ display: 'none' }}
        />

        <svg
          id="fast-lasso-svg"
          className="absolute inset-0 w-full h-full pointer-events-none z-40"
          style={{ display: 'none' }}
        >
          <polygon
            id="fast-lasso-path"
            fill="rgba(10, 132, 255, 0.12)"
            stroke="#000000"
            strokeWidth="1.5"
            strokeDasharray="4 4"
            className="animate-marching-ants"
          />
          <polygon
            id="fast-lasso-path-2"
            fill="none"
            stroke="#ffffff"
            strokeWidth="1.5"
            strokeDasharray="4 4"
            strokeDashoffset="4"
            className="animate-marching-ants"
          />
        </svg>

        <SymmetryGuides mode={brushSettings.symmetry} zoom={zoom} />
        <PixelGrid showGrid={showGrid} zoom={zoom} />
        <MarchingAntsSelection />
        <GradientVector gradientDrag={gradientDrag} zoom={zoom} />
        <ShapeOverlay
          shapeDrag={shapeDrag}
          shapeSettings={shapeSettings}
          primaryColor={primaryColor}
          secondaryColor={secondaryColor}
        />
        <TextLayerOverlay />
        <TransformOverlay zoom={zoom} />
        <CropOverlay zoom={zoom} />
      </div>

      <DragDropOverlay isDraggingOver={isDraggingFile} hasDocument={true} />

      <BrushCursorRing
        isHovering={isHoveringCanvas}
        activeTool={activeTool}
        brushSettings={brushSettings}
        zoom={zoom}
      />

      {contextMenuPos && (
        <ContextMenu
          x={contextMenuPos.x}
          y={contextMenuPos.y}
          onClose={() => setContextMenuPos(null)}
        />
      )}
    </main>
  );
};
