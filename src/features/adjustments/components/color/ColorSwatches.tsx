import React from 'react';
import { Plus, X } from 'lucide-react';
import { useEditorStore } from '@/stores/editorStore';
import { useShallow } from 'zustand/react/shallow';

const PRESET_COLORS = [
  '#000000',
  '#ffffff',
  '#ef4444',
  '#f97316',
  '#f59e0b',
  '#10b981',
  '#06b6d4',
  '#0a84ff',
  '#6366f1',
  '#8b5cf6',
  '#ec4899',
  '#71717a',
  '#1e293b',
  '#334155',
  '#475569',
  '#64748b',
  '#94a3b8',
  '#cbd5e1',
];

interface Props {
  activeColor: string;
  onSelectColor: (hex: string) => void;
}

export const ColorSwatches: React.FC<Props> = ({ activeColor, onSelectColor }) => {
  const { customSwatches, addCustomSwatch, removeCustomSwatch } = useEditorStore(
    useShallow((s) => ({
      customSwatches: s.customSwatches,
      addCustomSwatch: s.addCustomSwatch,
      removeCustomSwatch: s.removeCustomSwatch,
    }))
  );

  return (
    <div className="space-y-2.5 py-1">
      <div className="grid grid-cols-6 gap-1.5">
        {PRESET_COLORS.map((color) => (
          <button
            key={color}
            type="button"
            onClick={() => onSelectColor(color)}
            style={{ backgroundColor: color }}
            className={`w-full aspect-square rounded-[4px] border transition-transform hover:scale-105 ${
              activeColor.toLowerCase() === color.toLowerCase()
                ? 'border-ps-active ring-1 ring-ps-active'
                : 'border-ps-border'
            }`}
            title={color.toUpperCase()}
          />
        ))}
      </div>

      <div className="pt-2 border-t border-ps-border space-y-1.5">
        <div className="flex items-center justify-between text-[10px] text-ps-muted font-medium">
          <span>Saved Swatches</span>
          <button
            type="button"
            onClick={() => addCustomSwatch(activeColor)}
            className="flex items-center gap-0.5 text-ps-active hover:underline"
            title="Pin current foreground color"
          >
            <Plus size={11} />
            <span>Pin</span>
          </button>
        </div>

        {customSwatches.length === 0 ? (
          <div className="text-[10px] text-ps-dim py-1">
            Click Pin to save custom project colors.
          </div>
        ) : (
          <div className="grid grid-cols-6 gap-1.5">
            {customSwatches.map((color) => (
              <div key={color} className="relative group">
                <button
                  type="button"
                  onClick={() => onSelectColor(color)}
                  style={{ backgroundColor: color }}
                  className={`w-full aspect-square rounded-[4px] border block ${
                    activeColor.toLowerCase() === color.toLowerCase()
                      ? 'border-ps-active ring-1 ring-ps-active'
                      : 'border-ps-border'
                  }`}
                  title={color.toUpperCase()}
                />
                <button
                  type="button"
                  aria-label={`Remove swatch ${color}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    removeCustomSwatch(color);
                  }}
                  className="hidden group-hover:flex absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-ps-surface border border-ps-border text-ps-text items-center justify-center shadow"
                >
                  <X size={8} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
