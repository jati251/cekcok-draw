import React, { useEffect, useRef } from 'react';
import { ToolType, BrushSettings } from '@/types';

interface Props {
  isHovering: boolean;
  activeTool: ToolType;
  brushSettings: BrushSettings;
  zoom: number;
}

export const BrushCursorRing: React.FC<Props> = React.memo(
  ({ isHovering, activeTool, brushSettings, zoom }) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const lastClientPosRef = useRef({ x: -1000, y: -1000 });

    // Zero-latency direct DOM cursor tracking (zero React re-renders on pointermove)
    useEffect(() => {
      const handlePointerMove = (e: PointerEvent) => {
        lastClientPosRef.current.x = e.clientX;
        lastClientPosRef.current.y = e.clientY;
        if (containerRef.current) {
          containerRef.current.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0) translate(-50%, -50%)`;
        }
      };

      window.addEventListener('pointermove', handlePointerMove, { passive: true });
      return () => window.removeEventListener('pointermove', handlePointerMove);
    }, []);

    useEffect(() => {
      if (isHovering && containerRef.current) {
        containerRef.current.style.transform = `translate3d(${lastClientPosRef.current.x}px, ${lastClientPosRef.current.y}px, 0) translate(-50%, -50%)`;
      }
    }, [isHovering]);

    const isDrawingTools =
      activeTool === 'brush' ||
      activeTool === 'eraser' ||
      activeTool === 'dodge' ||
      activeTool === 'burn' ||
      activeTool === 'smudge' ||
      activeTool === 'blur';

    if (!isHovering || !isDrawingTools) {
      return null;
    }

    const baseRadius = brushSettings.size * 0.5;
    const brushScreenRadius = Math.max(1.5, baseRadius * zoom);
    const brushInnerRadius = brushScreenRadius * brushSettings.hardness;
    const brushType = brushSettings.type || 'round_soft';
    const angle = brushSettings.angle ?? 45;

    const borderColor =
      activeTool === 'dodge'
        ? 'border-amber-300'
        : activeTool === 'burn'
          ? 'border-purple-400'
          : activeTool === 'smudge'
            ? 'border-orange-400'
            : activeTool === 'blur'
              ? 'border-cyan-400'
              : 'border-white';

    return (
      <div
        ref={containerRef}
        style={{
          position: 'fixed',
          left: 0,
          top: 0,
          transform: `translate3d(${lastClientPosRef.current.x}px, ${lastClientPosRef.current.y}px, 0) translate(-50%, -50%)`,
          width: `${brushScreenRadius * 2}px`,
          height: `${brushScreenRadius * 2}px`,
        }}
        className="pointer-events-none z-50 transition-none flex items-center justify-center will-change-transform"
      >
        {brushType === 'pixel' && activeTool === 'brush' ? (
          <div
            style={{ width: `${brushScreenRadius * 2}px`, height: `${brushScreenRadius * 2}px` }}
            className={`border shadow-[0_0_0_1px_rgba(0,0,0,0.8)] ${borderColor}`}
          />
        ) : brushType === 'calligraphy' && activeTool === 'brush' ? (
          <div
            style={{
              width: `${brushScreenRadius * 2}px`,
              height: `${brushScreenRadius * 0.5}px`,
              transform: `rotate(${angle}deg)`,
            }}
            className={`rounded-full border shadow-[0_0_0_1px_rgba(0,0,0,0.8)] ${borderColor}`}
          />
        ) : brushType === 'marker' && activeTool === 'brush' ? (
          <div
            style={{
              width: `${brushScreenRadius * 2}px`,
              height: `${brushScreenRadius * 0.7}px`,
              transform: `rotate(${angle}deg)`,
            }}
            className={`rounded-sm border shadow-[0_0_0_1px_rgba(0,0,0,0.8)] ${borderColor}`}
          />
        ) : brushType === 'spray' && activeTool === 'brush' ? (
          <div
            style={{ width: `${brushScreenRadius * 2}px`, height: `${brushScreenRadius * 2}px` }}
            className={`rounded-full border border-dashed shadow-[0_0_0_1px_rgba(0,0,0,0.8)] ${borderColor}`}
          />
        ) : (
          <>
            <div
              style={{ width: `${brushScreenRadius * 2}px`, height: `${brushScreenRadius * 2}px` }}
              className={`rounded-full border shadow-[0_0_0_1px_rgba(0,0,0,0.8)] ${borderColor}`}
            />
            {brushSettings.hardness < 0.95 && activeTool !== 'smudge' && (
              <div
                style={{
                  position: 'absolute',
                  left: '50%',
                  top: '50%',
                  width: `${brushInnerRadius * 2}px`,
                  height: `${brushInnerRadius * 2}px`,
                  transform: 'translate(-50%, -50%)',
                }}
                className="rounded-full border border-dashed border-white/60 shadow-[0_0_0_1px_rgba(0,0,0,0.4)]"
              />
            )}
          </>
        )}

        <div className="absolute left-1/2 top-1/2 w-1 h-1 bg-white border border-black transform -translate-x-1/2 -translate-y-1/2 rounded-full" />
      </div>
    );
  }
);
