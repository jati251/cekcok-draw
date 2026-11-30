import React, { useState } from 'react';
import { useEditorStore } from '@/stores/editorStore';
import { useShallow } from 'zustand/react/shallow';
import { Palette, Disc, SlidersHorizontal, ArrowLeftRight } from 'lucide-react';
import { ColorWheel } from '@/features/adjustments/components/color/ColorWheel';
import { ColorSwatches } from '@/features/adjustments/components/color/ColorSwatches';
import { ColorSliders } from '@/features/adjustments/components/color/ColorSliders';
import { normalizeHexColor } from '@/utils/color';

export const ColorPicker: React.FC = () => {
  const { primaryColor, secondaryColor, recentColors, setPrimaryColor, swapColors } =
    useEditorStore(
      useShallow((s) => ({
        primaryColor: s.primaryColor,
        secondaryColor: s.secondaryColor,
        recentColors: s.recentColors,
        setPrimaryColor: s.setPrimaryColor,
        swapColors: s.swapColors,
      }))
    );

  const [activeTab, setActiveTab] = useState<'wheel' | 'swatches' | 'sliders'>('wheel');
  const [hexDraft, setHexDraft] = useState<string | null>(null);

  const displayedHex = hexDraft ?? primaryColor.toUpperCase();

  const handleHexChange = (value: string) => {
    setHexDraft(value);
    const normalized = normalizeHexColor(value);
    if (normalized) {
      setPrimaryColor(normalized);
    }
  };

  const commitHexDraft = () => {
    if (hexDraft !== null) {
      const normalized = normalizeHexColor(hexDraft);
      if (normalized) setPrimaryColor(normalized);
      setHexDraft(null);
    }
  };

  return (
    <div className="flex flex-col bg-transparent text-xs select-none space-y-2.5">
      <div className="flex items-center justify-between">
        <div className="flex items-center bg-ps-bg p-0.5 rounded-[5px] border border-ps-border gap-0.5">
          <button
            type="button"
            onClick={() => setActiveTab('wheel')}
            className={`px-2 py-1 rounded-[4px] transition-colors ${
              activeTab === 'wheel'
                ? 'bg-ps-active text-white'
                : 'text-ps-muted hover:text-ps-text hover:bg-ps-hover'
            }`}
            title="Color Wheel"
          >
            <Disc size={13} />
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('swatches')}
            className={`px-2 py-1 rounded-[4px] transition-colors ${
              activeTab === 'swatches'
                ? 'bg-ps-active text-white'
                : 'text-ps-muted hover:text-ps-text hover:bg-ps-hover'
            }`}
            title="Swatches"
          >
            <Palette size={13} />
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('sliders')}
            className={`px-2 py-1 rounded-[4px] transition-colors ${
              activeTab === 'sliders'
                ? 'bg-ps-active text-white'
                : 'text-ps-muted hover:text-ps-text hover:bg-ps-hover'
            }`}
            title="RGB Sliders"
          >
            <SlidersHorizontal size={13} />
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="relative w-7 h-7">
            <button
              type="button"
              onClick={swapColors}
              style={{ backgroundColor: secondaryColor }}
              className="absolute right-0 bottom-0 w-4 h-4 rounded-[3px] border border-ps-border shadow-sm cursor-pointer"
              title="Secondary Color (Click to swap)"
            />
            <div
              style={{ backgroundColor: primaryColor }}
              className="absolute left-0 top-0 w-4 h-4 rounded-[3px] border border-white ring-1 ring-black/30 z-10 shadow-sm"
              title="Primary Color"
            />
          </div>
          <button
            type="button"
            onClick={swapColors}
            className="p-1 text-ps-muted hover:text-ps-text rounded hover:bg-ps-hover transition-colors"
            title="Swap Colors (X)"
          >
            <ArrowLeftRight size={12} />
          </button>
        </div>
      </div>

      {activeTab === 'wheel' && (
        <ColorWheel primaryColor={primaryColor} onChangeColor={setPrimaryColor} />
      )}
      {activeTab === 'swatches' && (
        <ColorSwatches activeColor={primaryColor} onSelectColor={setPrimaryColor} />
      )}
      {activeTab === 'sliders' && (
        <ColorSliders activeColor={primaryColor} onChangeColor={setPrimaryColor} />
      )}

      {recentColors.length > 0 && (
        <div className="space-y-1 pt-1 border-t border-ps-border">
          <div className="text-[10px] text-ps-muted font-medium">Recent</div>
          <div className="flex items-center gap-1">
            {recentColors.slice(0, 9).map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => setPrimaryColor(hex)}
                style={{ backgroundColor: hex }}
                className={`w-5 h-5 rounded-[3px] border transition-transform hover:scale-110 ${
                  primaryColor.toLowerCase() === hex.toLowerCase()
                    ? 'border-ps-active ring-1 ring-ps-active'
                    : 'border-ps-border'
                }`}
                title={hex.toUpperCase()}
              />
            ))}
          </div>
        </div>
      )}

      <div className="flex items-center gap-2 pt-1.5 border-t border-ps-border">
        <span className="text-[10px] font-mono text-ps-muted font-semibold uppercase">HEX</span>
        <input
          type="text"
          value={displayedHex}
          onChange={(e) => handleHexChange(e.target.value)}
          onBlur={commitHexDraft}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commitHexDraft();
          }}
          maxLength={7}
          className="flex-1 bg-ps-surface border border-ps-border rounded-[4px] px-2 py-1 text-ps-text font-mono text-[11px] focus:outline-none focus:border-ps-active uppercase"
          placeholder="#0A84FF"
        />
      </div>
    </div>
  );
};
