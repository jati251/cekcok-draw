import React from 'react';
import { useEditorStore } from '@/stores/editorStore';

export const MarchingAntsSelection: React.FC = () => {
  const selection = useEditorStore((s) => s.selection);
  const zoom = useEditorStore((s) => s.zoom);

  if (!selection || !selection.active) return null;

  const strokeW = Math.max(0.75, 1.25 / zoom);
  const dash = `${4 / zoom} ${4 / zoom}`;
  const offset = 4 / zoom;

  // Freehand Lasso Path
  if (selection.path && selection.path.length > 2) {
    const pointsStr = selection.path.map((p) => `${p.x},${p.y}`).join(' ');
    return (
      <svg
        id="react-marching-ants"
        className="absolute inset-0 w-full h-full pointer-events-none z-40 overflow-visible"
      >
        <polygon
          points={pointsStr}
          fill="rgba(10, 132, 255, 0.1)"
          stroke="#000000"
          strokeWidth={strokeW}
          strokeDasharray={dash}
          className="animate-marching-ants"
        />
        <polygon
          points={pointsStr}
          fill="none"
          stroke="#ffffff"
          strokeWidth={strokeW}
          strokeDasharray={dash}
          strokeDashoffset={offset}
          className="animate-marching-ants"
        />
      </svg>
    );
  }

  // Rectangular Marquee — SVG rect ensures genuine marching-ants stroke-dashoffset animation
  if (selection.width <= 0 || selection.height <= 0) return null;

  return (
    <svg
      id="react-marching-ants"
      className="absolute inset-0 w-full h-full pointer-events-none z-40 overflow-visible"
    >
      <rect
        x={selection.x}
        y={selection.y}
        width={selection.width}
        height={selection.height}
        fill="rgba(10, 132, 255, 0.08)"
        stroke="#000000"
        strokeWidth={strokeW}
        strokeDasharray={dash}
        className="animate-marching-ants"
      />
      <rect
        x={selection.x}
        y={selection.y}
        width={selection.width}
        height={selection.height}
        fill="none"
        stroke="#ffffff"
        strokeWidth={strokeW}
        strokeDasharray={dash}
        strokeDashoffset={offset}
        className="animate-marching-ants"
      />
    </svg>
  );
};
