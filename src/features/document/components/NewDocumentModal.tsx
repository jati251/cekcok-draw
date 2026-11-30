import { confirmReplaceDocument } from '../utils/unsavedChanges';
import React, { useState, useId } from 'react';
import { useDocumentStore } from '@/stores/documentStore';
import { DOCUMENT_PRESETS } from '@/config/presets';
import { NativeDialog } from '@/components/ui/NativeDialog';
import { clamp } from '@/utils/math';
import { X, FilePlus, Monitor, Smartphone, Printer, Image } from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

const CATEGORIES = ['All', 'Web', 'Art', 'Mobile', 'Print'] as const;

export const NewDocumentModal: React.FC<Props> = ({ isOpen, onClose }) => {
  const initDocument = useDocumentStore((s) => s.initDocument);
  const titleId = useId();
  const [title, setTitle] = useState('Untitled-1');
  const [width, setWidth] = useState(1920);
  const [height, setHeight] = useState(1080);
  const [dpi, setDpi] = useState(72);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  const filteredPresets =
    selectedCategory === 'All'
      ? DOCUMENT_PRESETS
      : DOCUMENT_PRESETS.filter((p) => p.category === selectedCategory);

  const getPresetIcon = (iconName: string) => {
    switch (iconName) {
      case 'Smartphone':
        return <Smartphone size={14} />;
      case 'Printer':
        return <Printer size={14} />;
      case 'Image':
        return <Image size={14} />;
      default:
        return <Monitor size={14} />;
    }
  };

  const handleCreate = async () => {
    const safeW = clamp(Math.round(width || 1920), 16, 16384);
    const safeH = clamp(Math.round(height || 1080), 16, 16384);
    const safeDpi = clamp(Math.round(dpi || 72), 1, 1200);
    if (!(await confirmReplaceDocument())) return;
    await initDocument(title.trim() || 'Untitled-1', safeW, safeH, true, safeDpi);
    if (!useDocumentStore.getState().error) onClose();
  };

  return (
    <NativeDialog isOpen={isOpen} onClose={onClose} labelledBy={titleId}>
      <div className="w-[700px] max-w-[94vw] bg-ps-panel border border-ps-border rounded-lg shadow-studio overflow-hidden flex flex-col text-ps-text">
        {/* Header */}
        <div className="h-10 px-4 bg-ps-header border-b border-ps-border flex items-center justify-between">
          <h1
            id={titleId}
            className="flex items-center gap-2 text-[12px] font-semibold text-ps-text"
          >
            <FilePlus size={14} className="text-ps-active" />
            <span>New Document</span>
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

        {/* Body */}
        <div className="flex flex-1 h-[400px]">
          <div className="w-3/5 p-3.5 border-r border-ps-border flex flex-col">
            <div className="flex gap-1 mb-2.5 pb-2 border-b border-ps-border">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-2.5 py-1 text-[11px] rounded-[5px] font-medium transition-colors ${
                    selectedCategory === cat
                      ? 'bg-ps-active text-white'
                      : 'text-ps-muted hover:text-ps-text hover:bg-ps-hover'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto pr-1 space-y-1">
              {filteredPresets.map((preset) => {
                const isSelected =
                  width === preset.width &&
                  height === preset.height &&
                  (!preset.dpi || dpi === preset.dpi);
                return (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() => {
                      setWidth(preset.width);
                      setHeight(preset.height);
                      if (preset.dpi) setDpi(preset.dpi);
                    }}
                    className={`w-full p-2 rounded-[5px] border text-left flex items-center justify-between transition-colors ${
                      isSelected
                        ? 'border-ps-active bg-ps-active/10'
                        : 'border-ps-border bg-ps-surface hover:bg-ps-hover'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="text-ps-muted">{getPresetIcon(preset.iconName)}</span>
                      <div>
                        <div className="text-[12px] font-medium text-ps-text">{preset.name}</div>
                        <div className="text-[10px] font-mono text-ps-muted">
                          {preset.width} × {preset.height} px · {preset.dpi ?? 72} DPI
                        </div>
                      </div>
                    </div>
                    <span className="text-[9px] uppercase font-mono text-ps-muted px-1.5 py-0.5 bg-ps-panel rounded border border-ps-border">
                      {preset.category}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="w-2/5 p-4 bg-ps-bg/40 flex flex-col justify-between">
            <div className="space-y-3.5">
              <div>
                <label className="block text-[10px] font-semibold text-ps-muted uppercase tracking-wider mb-1">
                  Name
                </label>
                <input
                  type="text"
                  autoFocus
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full bg-ps-surface border border-ps-border rounded-[5px] px-2.5 py-1.5 text-[12px] text-ps-text focus:outline-none focus:border-ps-active"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[10px] font-semibold text-ps-muted uppercase tracking-wider mb-1">
                    Width
                  </label>
                  <input
                    type="number"
                    min={16}
                    max={16384}
                    value={width}
                    onChange={(e) => setWidth(Number(e.target.value))}
                    className="w-full bg-ps-surface border border-ps-border rounded-[5px] px-2 py-1.5 text-[12px] font-mono text-ps-text focus:outline-none focus:border-ps-active"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-ps-muted uppercase tracking-wider mb-1">
                    Height
                  </label>
                  <input
                    type="number"
                    min={16}
                    max={16384}
                    value={height}
                    onChange={(e) => setHeight(Number(e.target.value))}
                    className="w-full bg-ps-surface border border-ps-border rounded-[5px] px-2 py-1.5 text-[12px] font-mono text-ps-text focus:outline-none focus:border-ps-active"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-ps-muted uppercase tracking-wider mb-1">
                    DPI
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={1200}
                    value={dpi}
                    onChange={(e) => setDpi(Math.max(1, Number(e.target.value)))}
                    className="w-full bg-ps-surface border border-ps-border rounded-[5px] px-2 py-1.5 text-[12px] font-mono text-ps-text focus:outline-none focus:border-ps-active"
                  />
                </div>
              </div>

              <div className="p-2.5 bg-ps-surface border border-ps-border rounded-[5px] space-y-1 text-[11px] text-ps-muted">
                <div className="flex justify-between">
                  <span>Color Mode</span>
                  <span className="text-ps-text font-medium">sRGB 8-bit</span>
                </div>
                <div className="flex justify-between">
                  <span>Print Size</span>
                  <span className="text-ps-text font-mono">
                    {(Math.max(16, width) / Math.max(1, dpi)).toFixed(2)}″ ×{' '}
                    {(Math.max(16, height) / Math.max(1, dpi)).toFixed(2)}″
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Background</span>
                  <span className="text-ps-text font-medium">White</span>
                </div>
              </div>
            </div>

            <div className="flex gap-2 pt-3 border-t border-ps-border">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 h-8 border border-ps-border bg-ps-surface hover:bg-ps-hover rounded-[5px] text-[12px] font-medium text-ps-text transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleCreate()}
                className="flex-1 h-8 bg-ps-active hover:bg-ps-active-hover text-white rounded-[5px] text-[12px] font-medium transition-colors"
              >
                Create
              </button>
            </div>
          </div>
        </div>
      </div>
    </NativeDialog>
  );
};
