import React from 'react';
import { SymmetryMode } from '@/features/canvas/utils/symmetry';

interface Props {
  mode: SymmetryMode | undefined;
  zoom: number;
}

export const SymmetryGuides: React.FC<Props> = ({ mode, zoom }) => {
  if (!mode || mode === 'none') return null;

  const thickness = Math.max(1, 1.25 / zoom);
  const showVertical = mode === 'vertical' || mode === 'quadrant';
  const showHorizontal = mode === 'horizontal' || mode === 'quadrant';

  return (
    <div className="absolute inset-0 pointer-events-none z-30" aria-hidden="true">
      {showVertical && (
        <div
          style={{
            left: '50%',
            width: `${thickness}px`,
            transform: 'translateX(-50%)',
            backgroundImage: `repeating-linear-gradient(to bottom, rgba(10, 132, 255, 0.85) 0, rgba(10, 132, 255, 0.85) ${6 / zoom}px, transparent ${6 / zoom}px, transparent ${11 / zoom}px)`,
          }}
          className="absolute top-0 bottom-0"
        />
      )}
      {showHorizontal && (
        <div
          style={{
            top: '50%',
            height: `${thickness}px`,
            transform: 'translateY(-50%)',
            backgroundImage: `repeating-linear-gradient(to right, rgba(10, 132, 255, 0.85) 0, rgba(10, 132, 255, 0.85) ${6 / zoom}px, transparent ${6 / zoom}px, transparent ${11 / zoom}px)`,
          }}
          className="absolute left-0 right-0"
        />
      )}
    </div>
  );
};
