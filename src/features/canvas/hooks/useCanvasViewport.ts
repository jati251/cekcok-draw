import { useState, useRef, useCallback, useEffect } from 'react';
import { useEditorStore } from '@/stores/editorStore';
import { useShallow } from 'zustand/react/shallow';
import { screenToCanvasCoord } from '@/utils/coordinates';
import { DocumentInfo } from '@/types';

interface UseCanvasViewportProps {
  doc: DocumentInfo | null;
  containerRef: React.RefObject<HTMLDivElement | null>;
  viewportBoxRef: React.RefObject<HTMLDivElement | null>;
}

export const computeFitZoom = (
  containerWidth: number,
  containerHeight: number,
  docWidth: number,
  docHeight: number,
  padding = 56
): number => {
  if (containerWidth <= 0 || containerHeight <= 0 || docWidth <= 0 || docHeight <= 0) {
    return 1;
  }
  const availW = Math.max(64, containerWidth - padding * 2);
  const availH = Math.max(64, containerHeight - padding * 2);
  const fit = Math.min(availW / docWidth, availH / docHeight);
  return Math.min(32, Math.max(0.05, Number(fit.toFixed(4))));
};

export const useCanvasViewport = ({
  doc,
  containerRef,
  viewportBoxRef,
}: UseCanvasViewportProps) => {
  const { zoom, setZoom, setPan, setCursorPos, activeTool, fitViewTrigger, canvasFlippedH } =
    useEditorStore(
      useShallow((s) => ({
        zoom: s.zoom,
        setZoom: s.setZoom,
        setPan: s.setPan,
        setCursorPos: s.setCursorPos,
        activeTool: s.activeTool,
        fitViewTrigger: s.fitViewTrigger,
        canvasFlippedH: s.canvasFlippedH,
      }))
    );

  const [isPanning, setIsPanning] = useState(false);
  const [isHoveringCanvas, setIsHoveringCanvas] = useState(false);

  const isPanningRef = useRef(false);
  const lastMousePosRef = useRef({ x: 0, y: 0 });
  const lastDocIdRef = useRef<string | null>(null);

  const docId = doc?.id ?? null;
  const docWidth = doc?.width ?? 0;
  const docHeight = doc?.height ?? 0;

  // Auto-fit when opening a new document (depends only on primitive id/dimensions so layer updates cannot cancel the RAF)
  useEffect(() => {
    if (!docId || docWidth <= 0 || docHeight <= 0 || docId === lastDocIdRef.current) return;

    const applyInitialFit = () => {
      const container = containerRef.current;
      if (!container || container.clientWidth <= 0 || container.clientHeight <= 0) return;
      lastDocIdRef.current = docId;
      const fitZoom = computeFitZoom(
        container.clientWidth,
        container.clientHeight,
        docWidth,
        docHeight
      );
      setZoom(Math.min(1, fitZoom));
      setPan({ x: 0, y: 0 });
    };

    const raf = requestAnimationFrame(applyInitialFit);
    return () => cancelAnimationFrame(raf);
  }, [containerRef, docHeight, docId, docWidth, setPan, setZoom]);

  // Respond to explicit Fit-to-Screen requests (⌘0 / toolbar button / Command Palette)
  useEffect(() => {
    if (fitViewTrigger === 0 || docWidth <= 0 || docHeight <= 0) return;
    const container = containerRef.current;
    if (!container) return;
    const fitZoom = computeFitZoom(
      container.clientWidth,
      container.clientHeight,
      docWidth,
      docHeight
    );
    setZoom(fitZoom);
    setPan({ x: 0, y: 0 });
  }, [fitViewTrigger, containerRef, docHeight, docWidth, setPan, setZoom]);

  const screenToCanvas = useCallback(
    (clientX: number, clientY: number) => {
      const pt = screenToCanvasCoord(
        clientX,
        clientY,
        viewportBoxRef.current,
        doc?.width || 1920,
        zoom
      );
      if (canvasFlippedH && doc) {
        return { x: doc.width - pt.x, y: pt.y };
      }
      return pt;
    },
    [canvasFlippedH, doc, viewportBoxRef, zoom]
  );

  // Cursor-anchored zoom: keeps the pixel under the pointer stationary while zooming
  const zoomAtPoint = useCallback(
    (clientX: number, clientY: number, factor: number) => {
      const container = containerRef.current;
      const { zoom: prevZoom, pan: prevPan } = useEditorStore.getState();
      const nextZoom = Math.min(32, Math.max(0.05, prevZoom * factor));
      if (!container || nextZoom === prevZoom) {
        setZoom(nextZoom);
        return;
      }
      const rect = container.getBoundingClientRect();
      const pointerOffsetX = clientX - (rect.left + rect.width / 2);
      const pointerOffsetY = clientY - (rect.top + rect.height / 2);
      const ratio = nextZoom / prevZoom;
      setZoom(nextZoom);
      setPan({
        x: pointerOffsetX - (pointerOffsetX - prevPan.x) * ratio,
        y: pointerOffsetY - (pointerOffsetY - prevPan.y) * ratio,
      });
    },
    [containerRef, setPan, setZoom]
  );

  const handleWheel = useCallback(
    (e: React.WheelEvent<HTMLDivElement>) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
        zoomAtPoint(e.clientX, e.clientY, factor);
      } else {
        setPan((prevPan) => ({
          x: prevPan.x - e.deltaX,
          y: prevPan.y - e.deltaY,
        }));
      }
    },
    [setPan, zoomAtPoint]
  );

  const startPanning = useCallback((clientX: number, clientY: number) => {
    isPanningRef.current = true;
    setIsPanning(true);
    lastMousePosRef.current = { x: clientX, y: clientY };
  }, []);

  const updatePanning = useCallback(
    (clientX: number, clientY: number) => {
      if (!isPanningRef.current) return false;
      const dx = clientX - lastMousePosRef.current.x;
      const dy = clientY - lastMousePosRef.current.y;
      lastMousePosRef.current = { x: clientX, y: clientY };
      setPan((prev) => ({ x: prev.x + dx, y: prev.y + dy }));
      return true;
    },
    [setPan]
  );

  const stopPanning = useCallback(() => {
    isPanningRef.current = false;
    setIsPanning(false);
  }, []);

  return {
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
    setZoom,
    setCursorPos,
    activeTool,
  };
};
