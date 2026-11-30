import React from 'react';

interface Props {
  showGrid: boolean;
  zoom: number;
}

export const PixelGrid: React.FC<Props> = ({ showGrid, zoom }) => {
  if (!showGrid || zoom <= 0) return null;

  const targetScreenDistance = 60;
  const rawDocStep = targetScreenDistance / zoom;
  const power = Math.pow(10, Math.floor(Math.log10(rawDocStep)));
  const fraction = rawDocStep / power;

  let calculatedStep = power;
  if (fraction >= 5) {
    calculatedStep = 5 * power;
  } else if (fraction >= 2) {
    calculatedStep = 2 * power;
  }

  const majorStep = Math.max(1, calculatedStep);
  const minorStep = Math.max(1, majorStep / 5);

  // At high zoom (>= 400%), draw crisp 1 screen-pixel gridlines around every document pixel
  // using 1/zoom thickness so the line never fills the entire 1x1 document cell.
  if (zoom >= 4) {
    const lineThickness = `${1 / zoom}px`;
    return (
      <div
        className="absolute inset-0 pointer-events-none z-40"
        style={{
          backgroundImage: `
            linear-gradient(to right, rgba(128, 128, 128, 0.38) ${lineThickness}, transparent ${lineThickness}),
            linear-gradient(to bottom, rgba(128, 128, 128, 0.38) ${lineThickness}, transparent ${lineThickness})
          `,
          backgroundSize: '1px 1px',
        }}
      />
    );
  }

  const lineW = `${Math.max(0.5, 1 / zoom)}px`;

  return (
    <div
      className="absolute inset-0 pointer-events-none z-40 transition-none"
      style={{
        backgroundImage: `
          linear-gradient(to right, rgba(10, 132, 255, 0.42) ${lineW}, transparent ${lineW}),
          linear-gradient(to bottom, rgba(10, 132, 255, 0.42) ${lineW}, transparent ${lineW}),
          linear-gradient(to right, rgba(148, 163, 184, 0.2) ${lineW}, transparent ${lineW}),
          linear-gradient(to bottom, rgba(148, 163, 184, 0.2) ${lineW}, transparent ${lineW})
        `,
        backgroundSize: `${majorStep}px ${majorStep}px, ${majorStep}px ${majorStep}px, ${minorStep}px ${minorStep}px, ${minorStep}px ${minorStep}px`,
      }}
    />
  );
};
