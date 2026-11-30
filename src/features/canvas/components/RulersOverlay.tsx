import React, { useRef, useEffect, useCallback } from 'react';
import { useEditorStore } from '@/stores/editorStore';
import { useShallow } from 'zustand/react/shallow';
import { useDocumentStore } from '@/stores/documentStore';

const RULER_SIZE = 20;

const getRulerStep = (zoom: number): number => {
  if (zoom >= 8) return 5;
  if (zoom >= 4) return 10;
  if (zoom >= 2) return 25;
  if (zoom >= 1) return 50;
  if (zoom >= 0.5) return 100;
  if (zoom >= 0.2) return 250;
  if (zoom >= 0.1) return 500;
  return 1000;
};

const ActiveRulersOverlay: React.FC = () => {
  const topRulerRef = useRef<HTMLCanvasElement>(null);
  const leftRulerRef = useRef<HTMLCanvasElement>(null);
  const topCursorRef = useRef<HTMLDivElement>(null);
  const leftCursorRef = useRef<HTMLDivElement>(null);
  const metricsRef = useRef({
    docLeftInTopRuler: 0,
    docTopInLeftRuler: 0,
    topWidth: 0,
    leftHeight: 0,
  });

  const doc = useDocumentStore((s) => s.doc);
  const { zoom, pan, isSidebarCollapsed, theme } = useEditorStore(
    useShallow((s) => ({
      zoom: s.zoom,
      pan: s.pan,
      isSidebarCollapsed: s.isSidebarCollapsed,
      theme: s.theme,
    }))
  );

  const updateCursorMarkers = useCallback(
    (cursorX: number, cursorY: number) => {
      const { docLeftInTopRuler, docTopInLeftRuler, topWidth, leftHeight } = metricsRef.current;
      if (topCursorRef.current) {
        const sx = docLeftInTopRuler + cursorX * zoom;
        if (sx >= 0 && sx <= topWidth) {
          topCursorRef.current.style.opacity = '1';
          topCursorRef.current.style.transform = `translate3d(${Math.round(sx)}px, 0, 0)`;
        } else {
          topCursorRef.current.style.opacity = '0';
        }
      }
      if (leftCursorRef.current) {
        const sy = docTopInLeftRuler + cursorY * zoom;
        if (sy >= 0 && sy <= leftHeight) {
          leftCursorRef.current.style.opacity = '1';
          leftCursorRef.current.style.transform = `translate3d(0, ${Math.round(sy)}px, 0)`;
        } else {
          leftCursorRef.current.style.opacity = '0';
        }
      }
    },
    [zoom]
  );

  const drawRulers = useCallback(() => {
    if (!doc) return;

    const topCanvas = topRulerRef.current;
    const leftCanvas = leftRulerRef.current;
    if (!topCanvas || !leftCanvas) return;

    const container = topCanvas.closest('main');
    if (!container) return;

    const containerWidth = container.clientWidth;
    const containerHeight = container.clientHeight;
    if (containerWidth <= 0 || containerHeight <= 0) return;

    const dpr = window.devicePixelRatio || 1;
    const step = getRulerStep(zoom);

    const docLeftInContainer = containerWidth / 2 + pan.x - (doc.width / 2) * zoom;
    const docTopInContainer = containerHeight / 2 + pan.y - (doc.height / 2) * zoom;
    const docLeftInTopRuler = docLeftInContainer - RULER_SIZE;
    const docTopInLeftRuler = docTopInContainer - RULER_SIZE;

    const topWidth = Math.max(1, containerWidth - RULER_SIZE);
    const leftHeight = Math.max(1, containerHeight - RULER_SIZE);

    metricsRef.current = { docLeftInTopRuler, docTopInLeftRuler, topWidth, leftHeight };

    const isDark =
      theme === 'dark' ||
      (theme === 'system' &&
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-color-scheme: dark)').matches);

    const rulerBg = isDark ? '#1a1b1e' : '#e8eaee';
    const rulerDocBg = isDark ? '#23252a' : '#f7f8fa';
    const rulerBorder = isDark ? '#353840' : '#ced2da';
    const rulerMajorTick = isDark ? '#5c6270' : '#7b8391';
    const rulerMinorTick = isDark ? '#3e424d' : '#b2b8c4';
    const rulerText = isDark ? '#8e95a3' : '#505866';

    // 1. Top Horizontal Ruler
    if (
      topCanvas.width !== Math.round(topWidth * dpr) ||
      topCanvas.height !== Math.round(RULER_SIZE * dpr)
    ) {
      topCanvas.width = Math.round(topWidth * dpr);
      topCanvas.height = Math.round(RULER_SIZE * dpr);
    }

    const topCtx = topCanvas.getContext('2d');
    if (topCtx) {
      topCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      topCtx.fillStyle = rulerBg;
      topCtx.fillRect(0, 0, topWidth, RULER_SIZE);

      const docStartX = Math.max(0, docLeftInTopRuler);
      const docEndX = Math.min(topWidth, docLeftInTopRuler + doc.width * zoom);
      if (docEndX > docStartX) {
        topCtx.fillStyle = rulerDocBg;
        topCtx.fillRect(docStartX, 0, docEndX - docStartX, RULER_SIZE);
      }

      topCtx.strokeStyle = rulerBorder;
      topCtx.lineWidth = 1;
      topCtx.beginPath();
      topCtx.moveTo(0, RULER_SIZE - 0.5);
      topCtx.lineTo(topWidth, RULER_SIZE - 0.5);
      topCtx.stroke();

      topCtx.font = '9px ui-monospace, SFMono-Regular, Menlo, monospace';
      topCtx.textAlign = 'left';
      topCtx.textBaseline = 'middle';

      const minDocX = Math.floor(-docLeftInTopRuler / zoom);
      const maxDocX = Math.ceil((topWidth - docLeftInTopRuler) / zoom);
      const startX = Math.floor(minDocX / step) * step;

      for (let x = startX; x <= maxDocX; x += step) {
        const screenX = docLeftInTopRuler + x * zoom;
        if (screenX < -20 || screenX > topWidth + 20) continue;

        topCtx.strokeStyle = rulerMajorTick;
        topCtx.beginPath();
        topCtx.moveTo(Math.round(screenX) + 0.5, RULER_SIZE - 8);
        topCtx.lineTo(Math.round(screenX) + 0.5, RULER_SIZE);
        topCtx.stroke();

        const subStep = step / 5;
        topCtx.strokeStyle = rulerMinorTick;
        for (let s = 1; s < 5; s++) {
          const subScreenX = screenX + subStep * s * zoom;
          if (subScreenX >= 0 && subScreenX <= topWidth) {
            topCtx.beginPath();
            topCtx.moveTo(Math.round(subScreenX) + 0.5, RULER_SIZE - 4);
            topCtx.lineTo(Math.round(subScreenX) + 0.5, RULER_SIZE);
            topCtx.stroke();
          }
        }

        topCtx.fillStyle = rulerText;
        topCtx.fillText(`${x}`, Math.round(screenX) + 3, 6);
      }
    }

    // 2. Left Vertical Ruler
    if (
      leftCanvas.width !== Math.round(RULER_SIZE * dpr) ||
      leftCanvas.height !== Math.round(leftHeight * dpr)
    ) {
      leftCanvas.width = Math.round(RULER_SIZE * dpr);
      leftCanvas.height = Math.round(leftHeight * dpr);
    }

    const leftCtx = leftCanvas.getContext('2d');
    if (leftCtx) {
      leftCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      leftCtx.fillStyle = rulerBg;
      leftCtx.fillRect(0, 0, RULER_SIZE, leftHeight);

      const docStartY = Math.max(0, docTopInLeftRuler);
      const docEndY = Math.min(leftHeight, docTopInLeftRuler + doc.height * zoom);
      if (docEndY > docStartY) {
        leftCtx.fillStyle = rulerDocBg;
        leftCtx.fillRect(0, docStartY, RULER_SIZE, docEndY - docStartY);
      }

      leftCtx.strokeStyle = rulerBorder;
      leftCtx.lineWidth = 1;
      leftCtx.beginPath();
      leftCtx.moveTo(RULER_SIZE - 0.5, 0);
      leftCtx.lineTo(RULER_SIZE - 0.5, leftHeight);
      leftCtx.stroke();

      leftCtx.font = '9px ui-monospace, SFMono-Regular, Menlo, monospace';
      leftCtx.textAlign = 'left';
      leftCtx.textBaseline = 'top';

      const minDocY = Math.floor(-docTopInLeftRuler / zoom);
      const maxDocY = Math.ceil((leftHeight - docTopInLeftRuler) / zoom);
      const startY = Math.floor(minDocY / step) * step;

      for (let y = startY; y <= maxDocY; y += step) {
        const screenY = docTopInLeftRuler + y * zoom;
        if (screenY < -20 || screenY > leftHeight + 20) continue;

        leftCtx.strokeStyle = rulerMajorTick;
        leftCtx.beginPath();
        leftCtx.moveTo(RULER_SIZE - 8, Math.round(screenY) + 0.5);
        leftCtx.lineTo(RULER_SIZE, Math.round(screenY) + 0.5);
        leftCtx.stroke();

        const subStep = step / 5;
        leftCtx.strokeStyle = rulerMinorTick;
        for (let s = 1; s < 5; s++) {
          const subScreenY = screenY + subStep * s * zoom;
          if (subScreenY >= 0 && subScreenY <= leftHeight) {
            leftCtx.beginPath();
            leftCtx.moveTo(RULER_SIZE - 4, Math.round(subScreenY) + 0.5);
            leftCtx.lineTo(RULER_SIZE, Math.round(subScreenY) + 0.5);
            leftCtx.stroke();
          }
        }

        leftCtx.fillStyle = rulerText;
        leftCtx.save();
        leftCtx.translate(2, Math.round(screenY) - 3);
        leftCtx.rotate(-Math.PI / 2);
        leftCtx.fillText(`${y}`, 0, 0);
        leftCtx.restore();
      }
    }

    const curr = useEditorStore.getState().cursorPos;
    updateCursorMarkers(curr.x, curr.y);
  }, [doc, zoom, pan, theme, updateCursorMarkers]);

  useEffect(() => {
    drawRulers();
    if (theme === 'system' && typeof window !== 'undefined') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      mq.addEventListener('change', drawRulers);
      return () => mq.removeEventListener('change', drawRulers);
    }
  }, [drawRulers, isSidebarCollapsed, theme]);

  // Direct store subscription updates only the 1px cursor hairlines — zero canvas redraws on pointermove!
  useEffect(() => {
    return useEditorStore.subscribe((state, prev) => {
      if (state.cursorPos !== prev.cursorPos) {
        updateCursorMarkers(state.cursorPos.x, state.cursorPos.y);
      }
    });
  }, [updateCursorMarkers]);

  useEffect(() => {
    const container = topRulerRef.current?.closest('main');
    if (!container) return;
    const ro = new ResizeObserver(() => drawRulers());
    ro.observe(container);
    return () => ro.disconnect();
  }, [drawRulers]);

  return (
    <>
      <div className="absolute top-0 left-5 right-0 h-5 z-20 pointer-events-none select-none overflow-hidden">
        <canvas ref={topRulerRef} className="w-full h-full block" />
        <div
          ref={topCursorRef}
          className="absolute top-0 left-0 w-px h-full bg-ps-active opacity-0 will-change-transform"
        />
      </div>

      <div className="absolute top-5 left-0 bottom-0 w-5 z-20 pointer-events-none select-none overflow-hidden">
        <canvas ref={leftRulerRef} className="w-full h-full block" />
        <div
          ref={leftCursorRef}
          className="absolute top-0 left-0 h-px w-full bg-ps-active opacity-0 will-change-transform"
        />
      </div>

      <div className="absolute top-0 left-0 w-5 h-5 bg-ps-header border-r border-b border-ps-border z-30 flex items-center justify-center text-[9px] text-ps-dim font-mono select-none">
        px
      </div>
    </>
  );
};

export const RulersOverlay: React.FC = () => {
  const showRulers = useEditorStore((s) => s.showRulers);
  if (!showRulers) return null;
  return <ActiveRulersOverlay />;
};
