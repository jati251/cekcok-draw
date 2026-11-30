import { SavedBrushPresets } from './SavedBrushPresets';
import React, { useState, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { BrushSettings, BrushType, PressureCurveType } from '@/types';
import { BRUSH_TYPES } from '@/config/brushes';
import { useClickOutside } from '@/hooks';
import { Activity, Waves, ChevronDown, Check, Paintbrush } from 'lucide-react';

interface Props {
  brushSettings: BrushSettings;
  setBrushSettings: (settings: Partial<BrushSettings>) => void;
  setActiveTool?: (tool: 'brush') => void;
}

const CURVE_OPTIONS: { id: PressureCurveType; label: string }[] = [
  { id: 'linear', label: 'Linear' },
  { id: 'soft', label: 'Soft' },
  { id: 'firm', label: 'Firm' },
  { id: 'expressive', label: 'S-Curve' },
];

const CONTROL_BOX =
  'flex items-center gap-1.5 bg-ps-surface border border-ps-border rounded-[5px] px-2 h-6';

const useFixedDropdown = () => {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);

  const recalculate = useCallback(() => {
    if (triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      setPos({ top: rect.bottom + 4, left: rect.left });
    }
  }, []);

  return { triggerRef, pos, recalculate };
};

export const BrushPrimaryOptions: React.FC<Props> = ({
  brushSettings,
  setBrushSettings,
  setActiveTool,
}) => {
  const currentBrushType = brushSettings.type || 'round_soft';
  const isPressureSize = brushSettings.pressureSize ?? true;
  const isPressureOpacity = brushSettings.pressureOpacity ?? true;

  const [isTypeDropdownOpen, setIsTypeDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const { triggerRef: typeTriggerRef, pos: typePos, recalculate: recalcType } = useFixedDropdown();

  useClickOutside(
    dropdownRef,
    (e) => {
      if (typeTriggerRef.current?.contains(e.target as Node)) return;
      setIsTypeDropdownOpen(false);
    },
    isTypeDropdownOpen
  );

  const selectedBrushObj = BRUSH_TYPES.find((b) => b.id === currentBrushType) || BRUSH_TYPES[0];

  const handleSelectBrushType = (type: BrushType) => {
    const def = BRUSH_TYPES.find((b) => b.id === type);
    if (def) {
      setBrushSettings({
        type,
        hardness: def.defaultHardness,
        spacing: def.defaultSpacing,
        flow: def.defaultFlow,
      });
    } else {
      setBrushSettings({ type });
    }
    setActiveTool?.('brush');
    setIsTypeDropdownOpen(false);
  };

  return (
    <div className="flex items-center gap-1.5 flex-shrink-0">
      <button
        ref={typeTriggerRef}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          recalcType();
          setIsTypeDropdownOpen((prev) => !prev);
        }}
        className="bg-ps-surface border border-ps-border hover:bg-ps-hover rounded-[5px] px-2.5 h-6 text-[11px] font-medium flex items-center gap-1.5 transition-colors text-ps-text"
      >
        <Paintbrush size={11} className="text-ps-active" />
        <span>{selectedBrushObj.label}</span>
        <ChevronDown size={11} className="text-ps-muted" />
      </button>

      {isTypeDropdownOpen &&
        typePos &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={dropdownRef}
            onClick={(e) => e.stopPropagation()}
            style={{ position: 'fixed', top: typePos.top, left: typePos.left }}
            className="w-60 bg-ps-surface border border-ps-border rounded-lg shadow-popover z-[9999] p-1.5 max-h-80 overflow-y-auto"
          >
            <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-ps-muted border-b border-ps-border mb-1">
              Brush Library
            </div>
            {BRUSH_TYPES.map((b) => {
              const isSelected = b.id === currentBrushType;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => handleSelectBrushType(b.id)}
                  className={`w-full text-left px-2 py-1.5 rounded-[5px] flex items-center justify-between transition-colors ${
                    isSelected
                      ? 'bg-ps-active text-white font-medium'
                      : 'text-ps-text hover:bg-ps-hover'
                  }`}
                >
                  <div className="flex flex-col min-w-0 pr-2">
                    <span className="text-[12px] font-medium">{b.label}</span>
                    <span
                      className={`text-[10px] truncate ${isSelected ? 'text-white/80' : 'text-ps-muted'}`}
                    >
                      {b.desc}
                    </span>
                  </div>
                  {isSelected && <Check size={12} className="flex-shrink-0 text-white" />}
                </button>
              );
            })}
            <SavedBrushPresets
              settings={brushSettings}
              onSelect={(settings) => {
                setBrushSettings(settings);
                setActiveTool?.('brush');
                setIsTypeDropdownOpen(false);
              }}
            />
          </div>,
          document.body
        )}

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

      <div className="flex items-center gap-0.5 bg-ps-bg border border-ps-border rounded-[5px] p-0.5 h-6">
        <span className="text-ps-muted text-[10px] font-medium px-1.5">Pressure</span>
        <button
          type="button"
          onClick={() => setBrushSettings({ pressureSize: !isPressureSize })}
          className={`px-2 h-full rounded-[3px] text-[10px] font-medium transition-colors ${
            isPressureSize
              ? 'bg-ps-active text-white'
              : 'text-ps-muted hover:text-ps-text hover:bg-ps-hover'
          }`}
          title="Stylus pressure controls size"
        >
          Size
        </button>
        <button
          type="button"
          onClick={() => setBrushSettings({ pressureOpacity: !isPressureOpacity })}
          className={`px-2 h-full rounded-[3px] text-[10px] font-medium transition-colors ${
            isPressureOpacity
              ? 'bg-ps-active text-white'
              : 'text-ps-muted hover:text-ps-text hover:bg-ps-hover'
          }`}
          title="Stylus pressure controls flow"
        >
          Flow
        </button>
      </div>
    </div>
  );
};

export const BrushSecondaryOptions: React.FC<Props> = ({ brushSettings, setBrushSettings }) => {
  const currentBrushType = brushSettings.type || 'round_soft';
  const smoothingPercent = Math.round((brushSettings.smoothing ?? 0.15) * 100);
  const pressureCurve = brushSettings.pressureCurve ?? 'linear';

  const [isCurveDropdownOpen, setIsCurveDropdownOpen] = useState(false);
  const curveDropdownRef = useRef<HTMLDivElement>(null);
  const {
    triggerRef: curveTriggerRef,
    pos: curvePos,
    recalculate: recalcCurve,
  } = useFixedDropdown();

  useClickOutside(
    curveDropdownRef,
    (e) => {
      if (curveTriggerRef.current?.contains(e.target as Node)) return;
      setIsCurveDropdownOpen(false);
    },
    isCurveDropdownOpen
  );

  const selectedCurveObj = CURVE_OPTIONS.find((c) => c.id === pressureCurve) || CURVE_OPTIONS[0];

  return (
    <div className="flex items-center gap-1.5 flex-shrink-0">
      <div className={CONTROL_BOX}>
        <Waves size={11} className="text-ps-active" />
        <span className="text-ps-muted text-[10px] font-medium">Smoothing</span>
        <input
          type="range"
          min="0"
          max="0.8"
          step="0.05"
          value={brushSettings.smoothing ?? 0.15}
          onChange={(e) => setBrushSettings({ smoothing: Number(e.target.value) })}
          className="w-14"
        />
        <span className="font-mono text-[11px] w-7 text-ps-text text-right">
          {smoothingPercent}%
        </span>
      </div>

      <button
        ref={curveTriggerRef}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          recalcCurve();
          setIsCurveDropdownOpen((prev) => !prev);
        }}
        className="bg-ps-surface border border-ps-border hover:bg-ps-hover rounded-[5px] px-2 h-6 text-[11px] font-medium text-ps-text flex items-center gap-1.5 transition-colors"
        title="Pressure Response Curve"
      >
        <Activity size={11} className="text-ps-active" />
        <span className="text-ps-muted text-[10px]">Curve</span>
        <span>{selectedCurveObj.label}</span>
        <ChevronDown size={10} className="text-ps-muted" />
      </button>

      {isCurveDropdownOpen &&
        curvePos &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={curveDropdownRef}
            onClick={(e) => e.stopPropagation()}
            style={{ position: 'fixed', top: curvePos.top, left: curvePos.left }}
            className="w-32 bg-ps-surface border border-ps-border rounded-md shadow-popover z-[9999] p-1"
          >
            {CURVE_OPTIONS.map((c) => {
              const isSelected = c.id === pressureCurve;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setBrushSettings({ pressureCurve: c.id });
                    setIsCurveDropdownOpen(false);
                  }}
                  className={`w-full text-left px-2 py-1 rounded-[4px] text-[11px] flex items-center justify-between transition-colors ${
                    isSelected
                      ? 'bg-ps-active text-white font-medium'
                      : 'text-ps-text hover:bg-ps-hover'
                  }`}
                >
                  <span>{c.label}</span>
                  {isSelected && <Check size={11} />}
                </button>
              );
            })}
          </div>,
          document.body
        )}

      {(currentBrushType === 'round_soft' || currentBrushType === 'round_hard') && (
        <div className={CONTROL_BOX}>
          <span className="text-ps-muted text-[10px] font-medium">Hardness</span>
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={brushSettings.hardness}
            onChange={(e) => setBrushSettings({ hardness: Number(e.target.value) })}
            className="w-12"
          />
          <span className="font-mono text-[11px] w-7 text-ps-text text-right">
            {Math.round(brushSettings.hardness * 100)}%
          </span>
        </div>
      )}

      {(currentBrushType === 'calligraphy' ||
        currentBrushType === 'marker' ||
        currentBrushType === 'oil_impasto') && (
        <div className={CONTROL_BOX}>
          <span className="text-ps-muted text-[10px] font-medium">Angle</span>
          <input
            type="range"
            min="0"
            max="180"
            step="5"
            value={brushSettings.angle ?? 45}
            onChange={(e) => setBrushSettings({ angle: Number(e.target.value) })}
            className="w-12"
          />
          <span className="font-mono text-[11px] w-7 text-ps-text text-right">
            {brushSettings.angle ?? 45}°
          </span>
        </div>
      )}

      <div className={CONTROL_BOX}>
        <span className="text-ps-muted text-[10px] font-medium">Opacity</span>
        <input
          type="range"
          min="0.01"
          max="1"
          step="0.01"
          value={brushSettings.opacity}
          onChange={(e) => setBrushSettings({ opacity: Number(e.target.value) })}
          className="w-12"
        />
        <span className="font-mono text-[11px] w-7 text-ps-text text-right">
          {Math.round(brushSettings.opacity * 100)}%
        </span>
      </div>

      <div className={CONTROL_BOX}>
        <span className="text-ps-muted text-[10px] font-medium">Flow</span>
        <input
          type="range"
          min="0.01"
          max="1"
          step="0.01"
          value={brushSettings.flow}
          onChange={(e) => setBrushSettings({ flow: Number(e.target.value) })}
          className="w-12"
        />
        <span className="font-mono text-[11px] w-7 text-ps-text text-right">
          {Math.round(brushSettings.flow * 100)}%
        </span>
      </div>
    </div>
  );
};

export const BrushOptions: React.FC<Props> = (props) => {
  return (
    <div className="flex items-center gap-1.5 flex-shrink-0">
      <BrushPrimaryOptions {...props} />
      <div className="flex items-center gap-1 bg-ps-surface border border-ps-border rounded-[5px] px-2 h-6">
        <span className="text-ps-muted text-[10px] font-medium">Symmetry</span>
        <div className="relative flex items-center h-full">
          <select
            aria-label="Painting symmetry"
            title="Mirror brush and eraser strokes around the canvas center"
            value={props.brushSettings.symmetry ?? 'none'}
            onChange={(event) =>
              props.setBrushSettings({ symmetry: event.target.value as BrushSettings['symmetry'] })
            }
            className="appearance-none bg-transparent text-[11px] leading-[1.2] font-medium text-ps-text outline-none cursor-pointer py-0 pl-0.5 pr-4 m-0"
          >
            <option value="none">Off</option>
            <option value="vertical">Vertical</option>
            <option value="horizontal">Horizontal</option>
            <option value="quadrant">Four-way</option>
          </select>
          <ChevronDown
            size={10}
            className="text-ps-muted pointer-events-none absolute right-0 top-1/2 -translate-y-1/2"
          />
        </div>
      </div>
    </div>
  );
};
