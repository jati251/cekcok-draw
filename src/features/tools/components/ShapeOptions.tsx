import React from 'react';
import { ShapeSettings } from '@/types';
import { Square, Circle, Minus, MoveRight } from 'lucide-react';

interface Props {
  shapeSettings: ShapeSettings;
  setShapeSettings: (settings: Partial<ShapeSettings>) => void;
}

export const ShapeOptions: React.FC<Props> = ({ shapeSettings, setShapeSettings }) => {
  return (
    <div className="flex items-center gap-1.5 flex-shrink-0">
      <div className="flex items-center bg-ps-bg border border-ps-border rounded-[5px] p-0.5 gap-0.5 h-6">
        {(
          [
            { type: 'rectangle', icon: <Square size={12} />, title: 'Rectangle' },
            { type: 'ellipse', icon: <Circle size={12} />, title: 'Ellipse' },
            { type: 'line', icon: <Minus size={12} />, title: 'Line' },
            { type: 'arrow', icon: <MoveRight size={12} />, title: 'Arrow' },
          ] as const
        ).map((item) => (
          <button
            key={item.type}
            type="button"
            onClick={() => setShapeSettings({ type: item.type })}
            className={`px-1.5 h-full rounded-[3px] flex items-center justify-center transition-colors ${
              shapeSettings.type === item.type
                ? 'bg-ps-active text-white'
                : 'text-ps-muted hover:text-ps-text hover:bg-ps-hover'
            }`}
            title={item.title}
          >
            {item.icon}
          </button>
        ))}
      </div>

      <button
        type="button"
        onClick={() => setShapeSettings({ fill: !shapeSettings.fill })}
        className={`px-2 h-6 rounded-[5px] text-[10px] font-medium flex items-center gap-1 border transition-colors ${
          shapeSettings.fill
            ? 'bg-ps-active/15 border-ps-active text-ps-active'
            : 'bg-ps-surface border-ps-border text-ps-muted hover:text-ps-text'
        }`}
      >
        <Square size={10} className={shapeSettings.fill ? 'fill-current' : ''} />
        <span>Fill</span>
      </button>

      <button
        type="button"
        onClick={() => setShapeSettings({ stroke: !shapeSettings.stroke })}
        className={`px-2 h-6 rounded-[5px] text-[10px] font-medium flex items-center gap-1 border transition-colors ${
          shapeSettings.stroke
            ? 'bg-ps-active/15 border-ps-active text-ps-active'
            : 'bg-ps-surface border-ps-border text-ps-muted hover:text-ps-text'
        }`}
      >
        <Square size={10} className="stroke-current fill-none stroke-2" />
        <span>Stroke</span>
      </button>

      <div className="flex items-center gap-2 bg-ps-surface border border-ps-border rounded-[5px] px-2.5 h-6">
        <span className="text-ps-muted text-[10px] font-medium">Width</span>
        <input
          type="range"
          min="1"
          max="50"
          value={shapeSettings.strokeWidth}
          onChange={(e) => setShapeSettings({ strokeWidth: Number(e.target.value) })}
          className="w-14"
        />
        <span className="font-mono text-[11px] w-7 text-ps-text text-right">
          {shapeSettings.strokeWidth}px
        </span>
      </div>

      {shapeSettings.type === 'rectangle' && (
        <div className="flex items-center gap-2 bg-ps-surface border border-ps-border rounded-[5px] px-2.5 h-6">
          <span className="text-ps-muted text-[10px] font-medium">Radius</span>
          <input
            type="range"
            min="0"
            max="50"
            value={shapeSettings.radius}
            onChange={(e) => setShapeSettings({ radius: Number(e.target.value) })}
            className="w-14"
          />
          <span className="font-mono text-[11px] w-7 text-ps-text text-right">
            {shapeSettings.radius}px
          </span>
        </div>
      )}
    </div>
  );
};
