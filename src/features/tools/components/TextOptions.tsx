import React, { useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { TextSettings } from '@/types';
import { useClickOutside } from '@/hooks';
import { AlignLeft, AlignCenter, AlignRight, ChevronDown, Check, Type, Bold } from 'lucide-react';

interface Props {
  textSettings: TextSettings;
  setTextSettings: (settings: Partial<TextSettings>) => void;
}

const FONT_OPTIONS = [
  { id: '-apple-system, BlinkMacSystemFont, sans-serif', label: 'System Sans' },
  { id: 'Arial, sans-serif', label: 'Arial' },
  { id: 'Georgia, serif', label: 'Georgia' },
  { id: "'Times New Roman', serif", label: 'Times New Roman' },
  { id: "'Courier New', monospace", label: 'Courier New' },
  { id: 'Impact, sans-serif', label: 'Impact' },
];

export const TextOptions: React.FC<Props> = ({ textSettings, setTextSettings }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useClickOutside(
    dropdownRef,
    (e) => {
      if (triggerRef.current?.contains(e.target as Node)) return;
      setIsOpen(false);
    },
    isOpen
  );

  const selectedFont =
    FONT_OPTIONS.find((f) => f.id === textSettings.fontFamily) || FONT_OPTIONS[0];

  const handleToggleMenu = () => {
    if (!isOpen && triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      setMenuPos({ top: rect.bottom + 4, left: rect.left });
    }
    setIsOpen((prev) => !prev);
  };

  return (
    <div className="flex items-center gap-1.5 flex-shrink-0">
      <button
        ref={triggerRef}
        type="button"
        onClick={handleToggleMenu}
        className="bg-ps-surface border border-ps-border rounded-[5px] px-2 h-6 text-[11px] font-medium text-ps-text flex items-center gap-1.5 hover:bg-ps-hover transition-colors"
      >
        <Type size={11} className="text-ps-muted" />
        <span>{selectedFont.label}</span>
        <ChevronDown size={11} className="text-ps-muted" />
      </button>

      {isOpen &&
        menuPos &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={dropdownRef}
            style={{ position: 'fixed', top: menuPos.top, left: menuPos.left }}
            className="w-44 bg-ps-surface border border-ps-border rounded-md shadow-popover z-[9999] p-1"
          >
            {FONT_OPTIONS.map((f) => {
              const isSelected = f.id === textSettings.fontFamily;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    setTextSettings({ fontFamily: f.id });
                    setIsOpen(false);
                  }}
                  className={`w-full text-left px-2.5 py-1.5 rounded-[4px] text-[12px] flex items-center justify-between transition-colors ${
                    isSelected
                      ? 'bg-ps-active text-white font-medium'
                      : 'text-ps-text hover:bg-ps-hover'
                  }`}
                  style={{ fontFamily: f.id }}
                >
                  <span>{f.label}</span>
                  {isSelected && <Check size={12} />}
                </button>
              );
            })}
          </div>,
          document.body
        )}

      <div className="flex items-center gap-2 bg-ps-surface border border-ps-border rounded-[5px] px-2.5 h-6">
        <span className="text-ps-muted text-[10px] font-medium">Size</span>
        <input
          type="range"
          min="12"
          max="144"
          value={textSettings.fontSize}
          onChange={(e) => setTextSettings({ fontSize: Number(e.target.value) })}
          className="w-16"
        />
        <span className="font-mono text-[11px] w-8 text-ps-text text-right">
          {textSettings.fontSize}pt
        </span>
      </div>

      <button
        type="button"
        onClick={() =>
          setTextSettings({ fontWeight: textSettings.fontWeight === 'bold' ? 'normal' : 'bold' })
        }
        className={`w-6 h-6 rounded-[5px] border flex items-center justify-center transition-colors ${
          textSettings.fontWeight === 'bold'
            ? 'bg-ps-active border-ps-active text-white'
            : 'bg-ps-surface border-ps-border text-ps-muted hover:text-ps-text'
        }`}
        title="Toggle Bold"
      >
        <Bold size={11} />
      </button>

      <div className="flex items-center bg-ps-bg border border-ps-border rounded-[5px] p-0.5 gap-0.5 h-6">
        {(
          [
            { align: 'left', icon: <AlignLeft size={12} />, title: 'Align Left' },
            { align: 'center', icon: <AlignCenter size={12} />, title: 'Align Center' },
            { align: 'right', icon: <AlignRight size={12} />, title: 'Align Right' },
          ] as const
        ).map((a) => (
          <button
            key={a.align}
            type="button"
            onClick={() => setTextSettings({ align: a.align })}
            className={`px-1.5 h-full rounded-[3px] flex items-center justify-center transition-colors ${
              textSettings.align === a.align
                ? 'bg-ps-active text-white'
                : 'text-ps-muted hover:text-ps-text hover:bg-ps-hover'
            }`}
            title={a.title}
          >
            {a.icon}
          </button>
        ))}
      </div>
    </div>
  );
};
