import React from 'react';
import { Check, X, Lock, Unlock } from 'lucide-react';
import { TransformMode, TransformState } from '@/types';

interface Props {
  transformState: TransformState;
  zoom: number;
  keepAspect: boolean;
  onToggleAspect: () => void;
  onModeSwitch: (mode: TransformMode) => void;
  onCancel: () => void;
  onApply: () => void;
}

export const TransformControlsBar: React.FC<Props> = ({
  transformState,
  zoom,
  keepAspect,
  onToggleAspect,
  onModeSwitch,
  onCancel,
  onApply,
}) => {
  const isWarp = transformState.mode === 'warp';
  const skewLabel =
    transformState.skewX !== 0 || transformState.skewY !== 0
      ? ` · skew ${transformState.skewX}°/${transformState.skewY}°`
      : '';

  return (
    <div
      style={{
        left: '50%',
        top: 0,
        transform: `translate(-50%, calc(-100% - ${24 / zoom}px)) scale(${1 / zoom})`,
        transformOrigin: 'bottom center',
      }}
      className="absolute bg-ps-surface border border-ps-border px-2 py-1 rounded-md shadow-popover flex items-center gap-2 text-[11px] text-ps-text z-40 whitespace-nowrap"
    >
      <div className="flex rounded-[4px] overflow-hidden border border-ps-border bg-ps-panel p-0.5 gap-0.5">
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => onModeSwitch('free')}
          className={`px-2 py-0.5 rounded-[3px] text-[10px] font-medium transition-colors ${
            !isWarp ? 'bg-ps-active text-white' : 'text-ps-muted hover:text-ps-text'
          }`}
        >
          Free
        </button>
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => onModeSwitch('warp')}
          className={`px-2 py-0.5 rounded-[3px] text-[10px] font-medium transition-colors ${
            isWarp ? 'bg-amber-500 text-white' : 'text-ps-muted hover:text-ps-text'
          }`}
        >
          Warp
        </button>
      </div>

      <span className="font-mono text-ps-muted">
        {transformState.width} × {transformState.height} px
      </span>
      <span className="w-px h-3 bg-ps-border" />
      <span className="font-mono text-ps-active">
        {transformState.rotation}°{skewLabel}
      </span>

      <button
        type="button"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={onToggleAspect}
        title={keepAspect ? 'Unlock Aspect Ratio' : 'Lock Aspect Ratio'}
        className={`p-1 rounded transition-colors ${
          keepAspect ? 'bg-ps-active/15 text-ps-active' : 'text-ps-muted hover:text-ps-text'
        }`}
      >
        {keepAspect ? <Lock size={12} /> : <Unlock size={12} />}
      </button>

      <button
        type="button"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={onCancel}
        title="Cancel Transform (Esc)"
        className="p-1 rounded hover:bg-ps-hover text-ps-muted hover:text-red-500 transition-colors"
      >
        <X size={13} />
      </button>
      <button
        type="button"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={onApply}
        title="Apply Transform (Enter)"
        className="px-2 py-0.5 rounded bg-ps-active hover:bg-ps-active-hover text-white font-medium flex items-center gap-1 transition-colors"
      >
        <Check size={12} />
        <span>Apply</span>
      </button>
    </div>
  );
};
