import React, { useState, useId } from 'react';
import { useDocumentStore } from '@/stores/documentStore';
import { useEditorStore } from '@/stores/editorStore';
import { useShallow } from 'zustand/react/shallow';
import { NativeDialog } from '@/components/ui/NativeDialog';
import { clamp } from '@/utils/math';
import {
  X,
  Maximize,
  AlertTriangle,
  ArrowUpLeft,
  ArrowUp,
  ArrowUpRight,
  ArrowLeft,
  Dot,
  ArrowRight,
  ArrowDownLeft,
  ArrowDown,
  ArrowDownRight,
} from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

type Unit = 'pixels' | 'percent' | 'inches' | 'cm';

const ANCHOR_GRID: { label: string; coords: [number, number]; icon: React.ReactNode }[] = [
  { label: 'Top-Left', coords: [0, 0], icon: <ArrowUpLeft size={12} /> },
  { label: 'Top-Center', coords: [0.5, 0], icon: <ArrowUp size={12} /> },
  { label: 'Top-Right', coords: [1, 0], icon: <ArrowUpRight size={12} /> },
  { label: 'Middle-Left', coords: [0, 0.5], icon: <ArrowLeft size={12} /> },
  { label: 'Center', coords: [0.5, 0.5], icon: <Dot size={16} /> },
  { label: 'Middle-Right', coords: [1, 0.5], icon: <ArrowRight size={12} /> },
  { label: 'Bottom-Left', coords: [0, 1], icon: <ArrowDownLeft size={12} /> },
  { label: 'Bottom-Center', coords: [0.5, 1], icon: <ArrowDown size={12} /> },
  { label: 'Bottom-Right', coords: [1, 1], icon: <ArrowDownRight size={12} /> },
];

export const CanvasSizeModal: React.FC<Props> = ({ isOpen, onClose }) => {
  const { doc, resizeCanvas, setDocumentDpi } = useDocumentStore(
    useShallow((s) => ({
      doc: s.doc,
      resizeCanvas: s.resizeCanvas,
      setDocumentDpi: s.setDocumentDpi,
    }))
  );
  const { primaryColor, secondaryColor } = useEditorStore(
    useShallow((s) => ({ primaryColor: s.primaryColor, secondaryColor: s.secondaryColor }))
  );

  const titleId = useId();
  const [unit, setUnit] = useState<Unit>('pixels');
  const [widthVal, setWidthVal] = useState<number>(doc?.width || 1920);
  const [heightVal, setHeightVal] = useState<number>(doc?.height || 1080);
  const [dpiVal, setDpiVal] = useState<number>(doc?.dpi || 72);
  const [isRelative, setIsRelative] = useState<boolean>(false);
  const [anchor, setAnchor] = useState<[number, number]>([0.5, 0.5]);
  const [extensionColor, setExtensionColor] = useState<string>('white');
  const [showClippingWarning, setShowClippingWarning] = useState<boolean>(false);

  if (!isOpen || !doc) return null;

  const activeDpi = dpiVal > 0 ? dpiVal : doc.dpi || 72;

  const toPixels = (val: number, fromUnit: Unit, basePx: number) => {
    if (fromUnit === 'percent') return (basePx * val) / 100;
    if (fromUnit === 'inches') return val * activeDpi;
    if (fromUnit === 'cm') return val * (activeDpi / 2.54);
    return val;
  };

  const fromPixels = (px: number, toUnit: Unit, basePx: number) => {
    if (toUnit === 'percent') return Number(((px / Math.max(1, basePx)) * 100).toFixed(1));
    if (toUnit === 'inches') return Number((px / activeDpi).toFixed(2));
    if (toUnit === 'cm') return Number((px / (activeDpi / 2.54)).toFixed(2));
    return Math.round(px);
  };

  const handleUnitChange = (nextUnit: Unit) => {
    if (nextUnit === unit) return;
    const curWpx = toPixels(widthVal, unit, doc.width);
    const curHpx = toPixels(heightVal, unit, doc.height);
    setWidthVal(fromPixels(curWpx, nextUnit, doc.width));
    setHeightVal(fromPixels(curHpx, nextUnit, doc.height));
    setUnit(nextUnit);
  };

  let rawW = toPixels(widthVal, unit, doc.width);
  let rawH = toPixels(heightVal, unit, doc.height);
  if (isRelative) {
    rawW = doc.width + rawW;
    rawH = doc.height + rawH;
  }
  const targetW = clamp(Math.round(rawW), 16, 16384);
  const targetH = clamp(Math.round(rawH), 16, 16384);
  const isClipping = targetW < doc.width || targetH < doc.height;

  const handleApply = () => {
    if (isClipping && !showClippingWarning) {
      setShowClippingWarning(true);
      return;
    }

    if (dpiVal > 0 && dpiVal !== (doc.dpi || 72)) {
      setDocumentDpi(dpiVal);
    }

    if (targetW !== doc.width || targetH !== doc.height) {
      let fillColor = 'transparent';
      if (extensionColor === 'white') fillColor = '#ffffff';
      else if (extensionColor === 'black') fillColor = '#000000';
      else if (extensionColor === 'foreground') fillColor = primaryColor;
      else if (extensionColor === 'background') fillColor = secondaryColor;

      void resizeCanvas(targetW, targetH, anchor[0], anchor[1], fillColor);
    }
    setShowClippingWarning(false);
    onClose();
  };

  return (
    <NativeDialog isOpen={isOpen} onClose={onClose} labelledBy={titleId}>
      <div className="w-[440px] max-w-[94vw] bg-ps-panel border border-ps-border rounded-lg shadow-studio overflow-hidden flex flex-col text-ps-text">
        <div className="h-10 px-4 bg-ps-header border-b border-ps-border flex items-center justify-between">
          <h1 id={titleId} className="flex items-center gap-2 text-[12px] font-semibold">
            <Maximize size={14} className="text-ps-active" />
            <span>Canvas Size</span>
          </h1>
          <button
            type="button"
            aria-label="Close dialog"
            onClick={onClose}
            className="text-ps-muted hover:text-ps-text p-1 rounded hover:bg-ps-hover transition-colors"
          >
            <X size={14} />
          </button>
        </div>

        <div className="p-4 space-y-4">
          <div className="p-2.5 bg-ps-surface border border-ps-border rounded-[5px] flex justify-between items-center text-[11px]">
            <span className="text-ps-muted">Current Size</span>
            <div className="text-right font-mono">
              <div className="font-semibold text-ps-text">
                {doc.width} × {doc.height} px
              </div>
              <div className="text-[10px] text-ps-muted">
                {(doc.width / (doc.dpi || 72)).toFixed(2)}″ ×{' '}
                {(doc.height / (doc.dpi || 72)).toFixed(2)}″ @ {doc.dpi || 72} DPI
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-ps-text">New Dimensions</span>
              <div className="flex bg-ps-bg border border-ps-border rounded-[5px] p-0.5 gap-0.5">
                {(['pixels', 'percent', 'inches', 'cm'] as Unit[]).map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => handleUnitChange(u)}
                    className={`px-2 py-0.5 text-[10px] rounded-[3px] capitalize transition-colors ${
                      unit === u
                        ? 'bg-ps-active text-white font-medium'
                        : 'text-ps-muted hover:text-ps-text'
                    }`}
                  >
                    {u}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[10px] text-ps-muted mb-1">Width</label>
                <input
                  type="number"
                  autoFocus
                  value={widthVal}
                  onChange={(e) => {
                    setWidthVal(Number(e.target.value));
                    setShowClippingWarning(false);
                  }}
                  className="w-full bg-ps-surface border border-ps-border rounded-[5px] px-2.5 py-1.5 text-[12px] font-mono text-ps-text focus:outline-none focus:border-ps-active"
                />
              </div>
              <div>
                <label className="block text-[10px] text-ps-muted mb-1">Height</label>
                <input
                  type="number"
                  value={heightVal}
                  onChange={(e) => {
                    setHeightVal(Number(e.target.value));
                    setShowClippingWarning(false);
                  }}
                  className="w-full bg-ps-surface border border-ps-border rounded-[5px] px-2.5 py-1.5 text-[12px] font-mono text-ps-text focus:outline-none focus:border-ps-active"
                />
              </div>
              <div>
                <label className="block text-[10px] text-ps-muted mb-1">DPI</label>
                <input
                  type="number"
                  min={1}
                  max={1200}
                  value={dpiVal}
                  onChange={(e) => setDpiVal(Math.max(1, Number(e.target.value)))}
                  className="w-full bg-ps-surface border border-ps-border rounded-[5px] px-2.5 py-1.5 text-[12px] font-mono text-ps-text focus:outline-none focus:border-ps-active"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-0.5 text-[11px]">
              <label className="flex items-center gap-1.5 text-ps-text cursor-pointer">
                <input
                  type="checkbox"
                  checked={isRelative}
                  onChange={(e) => {
                    setIsRelative(e.target.checked);
                    setWidthVal(e.target.checked ? 0 : doc.width);
                    setHeightVal(e.target.checked ? 0 : doc.height);
                    setUnit('pixels');
                  }}
                />
                <span>Relative</span>
              </label>
              <span className="text-[10px] text-ps-muted font-mono">
                Result: {targetW} × {targetH} px
              </span>
            </div>
          </div>

          <div className="pt-2.5 border-t border-ps-border flex items-center justify-between">
            <div>
              <span className="block text-[11px] font-semibold text-ps-text">Anchor</span>
              <span className="block text-[10px] text-ps-muted">Direction to expand or crop</span>
            </div>

            <div className="grid grid-cols-3 gap-1 bg-ps-bg p-1 rounded-[5px] border border-ps-border">
              {ANCHOR_GRID.map((item, idx) => {
                const isSelected = anchor[0] === item.coords[0] && anchor[1] === item.coords[1];
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setAnchor(item.coords)}
                    title={item.label}
                    className={`w-6 h-6 flex items-center justify-center rounded-[3px] transition-colors ${
                      isSelected
                        ? 'bg-ps-active text-white'
                        : 'text-ps-muted hover:text-ps-text hover:bg-ps-hover'
                    }`}
                  >
                    {item.icon}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-2.5 border-t border-ps-border flex items-center justify-between">
            <span className="text-[11px] font-semibold text-ps-text">Extension Fill</span>
            <select
              value={extensionColor}
              onChange={(e) => setExtensionColor(e.target.value)}
              className="bg-ps-surface border border-ps-border rounded-[5px] px-2.5 py-1 text-[11px] text-ps-text focus:outline-none focus:border-ps-active"
            >
              <option value="white">White</option>
              <option value="black">Black</option>
              <option value="foreground">Foreground Color</option>
              <option value="background">Background Color</option>
              <option value="transparent">Transparent</option>
            </select>
          </div>

          {showClippingWarning && (
            <div className="p-2.5 bg-amber-500/10 border border-amber-500/40 rounded-[5px] flex items-start gap-2 text-[11px] text-ps-text">
              <AlertTriangle size={15} className="text-amber-500 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold block">Clipping Will Occur</span>
                <span className="text-ps-muted">
                  The new size is smaller than the current canvas. Pixels outside will be cropped.
                </span>
              </div>
            </div>
          )}

          <div className="flex gap-2 pt-2 border-t border-ps-border">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 h-8 border border-ps-border bg-ps-surface hover:bg-ps-hover rounded-[5px] text-[12px] font-medium text-ps-text transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleApply}
              className={`flex-1 h-8 text-white rounded-[5px] text-[12px] font-medium transition-colors ${
                showClippingWarning
                  ? 'bg-amber-600 hover:bg-amber-500'
                  : 'bg-ps-active hover:bg-ps-active-hover'
              }`}
            >
              {showClippingWarning ? 'Proceed & Clip' : 'Apply Resize'}
            </button>
          </div>
        </div>
      </div>
    </NativeDialog>
  );
};
