import React from 'react';
import { BrushSettings } from '@/types';
import { GradientType, useEditorStore } from '@/stores/editorStore';
import { useDocumentStore } from '@/stores/documentStore';
import { initiateFreeTransform } from '@/features/canvas/utils/transformUtils';

const CONTROL_BOX =
  'flex items-center gap-2 bg-ps-surface border border-ps-border rounded-[5px] px-2.5 h-6';

interface EraserProps {
  brushSettings: BrushSettings;
  setBrushSettings: (settings: Partial<BrushSettings>) => void;
}

export const EraserOptions: React.FC<EraserProps> = ({ brushSettings, setBrushSettings }) => (
  <div className="flex items-center gap-1.5 flex-shrink-0">
    <div className={CONTROL_BOX}>
      <span className="text-ps-muted text-[10px] font-medium">Size</span>
      <input
        type="range"
        min="1"
        max="300"
        value={brushSettings.size}
        onChange={(e) => setBrushSettings({ size: Number(e.target.value) })}
        className="w-16"
      />
      <span className="font-mono text-[11px] w-8 text-ps-text text-right">
        {brushSettings.size}px
      </span>
    </div>

    <div className={CONTROL_BOX}>
      <span className="text-ps-muted text-[10px] font-medium">Hardness</span>
      <input
        type="range"
        min="0"
        max="1"
        step="0.05"
        value={brushSettings.hardness}
        onChange={(e) => setBrushSettings({ hardness: Number(e.target.value) })}
        className="w-14"
      />
      <span className="font-mono text-[11px] w-7 text-ps-text text-right">
        {Math.round(brushSettings.hardness * 100)}%
      </span>
    </div>

    <div className={CONTROL_BOX}>
      <span className="text-ps-muted text-[10px] font-medium">Opacity</span>
      <input
        type="range"
        min="0.05"
        max="1"
        step="0.05"
        value={brushSettings.opacity}
        onChange={(e) => setBrushSettings({ opacity: Number(e.target.value) })}
        className="w-14"
      />
      <span className="font-mono text-[11px] w-7 text-ps-text text-right">
        {Math.round(brushSettings.opacity * 100)}%
      </span>
    </div>
  </div>
);

interface SmudgeProps {
  brushSettings: BrushSettings;
  setBrushSettings: (settings: Partial<BrushSettings>) => void;
  smudgeStrength: number;
  setSmudgeStrength: (strength: number) => void;
}

export const SmudgeOptions: React.FC<SmudgeProps> = ({
  brushSettings,
  setBrushSettings,
  smudgeStrength,
  setSmudgeStrength,
}) => (
  <div className="flex items-center gap-1.5 flex-shrink-0">
    <div className={CONTROL_BOX}>
      <span className="text-ps-muted text-[10px] font-medium">Size</span>
      <input
        type="range"
        min="2"
        max="200"
        value={brushSettings.size}
        onChange={(e) => setBrushSettings({ size: Number(e.target.value) })}
        className="w-16"
      />
      <span className="font-mono text-[11px] w-8 text-ps-text text-right">
        {brushSettings.size}px
      </span>
    </div>

    <div className={CONTROL_BOX}>
      <span className="text-ps-muted text-[10px] font-medium">Strength</span>
      <input
        type="range"
        min="0.05"
        max="1"
        step="0.05"
        value={smudgeStrength}
        onChange={(e) => setSmudgeStrength(Number(e.target.value))}
        className="w-14"
      />
      <span className="font-mono text-[11px] w-7 text-ps-text text-right">
        {Math.round(smudgeStrength * 100)}%
      </span>
    </div>
  </div>
);

interface ToneToolProps {
  label: string;
  brushSettings: BrushSettings;
  setBrushSettings: (settings: Partial<BrushSettings>) => void;
}

export const ToneToolOptions: React.FC<ToneToolProps> = ({
  label,
  brushSettings,
  setBrushSettings,
}) => (
  <div className="flex items-center gap-1.5 flex-shrink-0">
    <div className={CONTROL_BOX}>
      <span className="text-ps-muted text-[10px] font-medium">Size</span>
      <input
        type="range"
        min="2"
        max="300"
        value={brushSettings.size}
        onChange={(e) => setBrushSettings({ size: Number(e.target.value) })}
        className="w-16"
      />
      <span className="font-mono text-[11px] w-8 text-ps-text text-right">
        {brushSettings.size}px
      </span>
    </div>
    <div className={CONTROL_BOX}>
      <span className="text-ps-muted text-[10px] font-medium">{label}</span>
      <input
        type="range"
        min="0.05"
        max="1"
        step="0.05"
        value={brushSettings.opacity}
        onChange={(e) => setBrushSettings({ opacity: Number(e.target.value) })}
        className="w-14"
      />
      <span className="font-mono text-[11px] w-7 text-ps-text text-right">
        {Math.round(brushSettings.opacity * 100)}%
      </span>
    </div>
  </div>
);

interface GradientProps {
  gradientType: GradientType;
  setGradientType: (type: GradientType) => void;
  brushSettings: BrushSettings;
  setBrushSettings: (settings: Partial<BrushSettings>) => void;
}

export const GradientOptions: React.FC<GradientProps> = ({
  gradientType,
  setGradientType,
  brushSettings,
  setBrushSettings,
}) => (
  <div className="flex items-center gap-1.5 flex-shrink-0">
    <div className="flex items-center bg-ps-bg border border-ps-border rounded-[5px] p-0.5 h-6">
      {(['linear', 'radial'] as const).map((type) => (
        <button
          key={type}
          type="button"
          onClick={() => setGradientType(type)}
          className={`px-2 h-full rounded-[3px] text-[10px] font-medium capitalize transition-colors ${
            gradientType === type ? 'bg-ps-active text-white' : 'text-ps-muted hover:text-ps-text'
          }`}
        >
          {type}
        </button>
      ))}
    </div>
    <div className={CONTROL_BOX}>
      <span className="text-ps-muted text-[10px] font-medium">Opacity</span>
      <input
        type="range"
        min="0.05"
        max="1"
        step="0.05"
        value={brushSettings.opacity}
        onChange={(e) => setBrushSettings({ opacity: Number(e.target.value) })}
        className="w-16"
      />
      <span className="font-mono text-[11px] w-7 text-ps-text text-right">
        {Math.round(brushSettings.opacity * 100)}%
      </span>
    </div>
  </div>
);

export const SelectionToolOptions: React.FC = () => {
  const selection = useEditorStore((s) => s.selection);
  const setSelection = useEditorStore((s) => s.setSelection);
  const doc = useDocumentStore((s) => s.doc);

  return (
    <div className="flex items-center gap-1.5 flex-shrink-0">
      <button
        type="button"
        onClick={() => {
          if (doc) setSelection({ x: 0, y: 0, width: doc.width, height: doc.height, active: true });
        }}
        className="h-6 px-2.5 rounded-[5px] bg-ps-surface border border-ps-border hover:bg-ps-hover text-[11px] font-medium text-ps-text transition-colors"
      >
        Select All
      </button>
      {selection?.active && (
        <>
          <button
            type="button"
            onClick={() => setSelection(null)}
            className="h-6 px-2.5 rounded-[5px] bg-ps-surface border border-ps-border hover:bg-ps-hover text-[11px] font-medium text-ps-text transition-colors"
          >
            Deselect
          </button>
          <button
            type="button"
            onClick={() => initiateFreeTransform()}
            className="h-6 px-2.5 rounded-[5px] bg-ps-active text-white hover:bg-ps-active-hover text-[11px] font-medium transition-colors"
          >
            Transform
          </button>
        </>
      )}
    </div>
  );
};

interface BucketProps {
  bucketTolerance: number;
  setBucketTolerance: (tolerance: number) => void;
  bucketContiguous: boolean;
  setBucketContiguous: (contiguous: boolean) => void;
  brushSettings: BrushSettings;
  setBrushSettings: (settings: Partial<BrushSettings>) => void;
}

export const BucketOptions: React.FC<BucketProps> = ({
  bucketTolerance,
  setBucketTolerance,
  bucketContiguous,
  setBucketContiguous,
  brushSettings,
  setBrushSettings,
}) => (
  <div className="flex items-center gap-1.5 flex-shrink-0">
    <div className={CONTROL_BOX}>
      <span className="text-ps-muted text-[10px] font-medium">Tolerance</span>
      <input
        type="range"
        min="0"
        max="255"
        value={bucketTolerance}
        onChange={(e) => setBucketTolerance(Number(e.target.value))}
        className="w-16"
      />
      <span className="text-ps-text text-[11px] font-mono w-6 text-right">{bucketTolerance}</span>
    </div>

    <div className={CONTROL_BOX}>
      <span className="text-ps-muted text-[10px] font-medium">Opacity</span>
      <input
        type="range"
        min="1"
        max="100"
        value={Math.round(brushSettings.opacity * 100)}
        onChange={(e) => setBrushSettings({ opacity: Number(e.target.value) / 100 })}
        className="w-14"
      />
      <span className="text-ps-text text-[11px] font-mono w-8 text-right">
        {Math.round(brushSettings.opacity * 100)}%
      </span>
    </div>

    <label className="flex items-center gap-1.5 px-2.5 h-6 rounded-[5px] bg-ps-surface border border-ps-border hover:bg-ps-hover cursor-pointer text-[11px] text-ps-text">
      <input
        type="checkbox"
        checked={bucketContiguous}
        onChange={(e) => setBucketContiguous(e.target.checked)}
        className="cursor-pointer"
      />
      <span className="text-[10px] font-medium">Contiguous</span>
    </label>
  </div>
);
