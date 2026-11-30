import React from 'react';
import { useDocumentStore } from '@/stores/documentStore';
import { useEditorStore } from '@/stores/editorStore';
import { useShallow } from 'zustand/react/shallow';
import { SunMedium, Sliders, RotateCcw, Check, Zap, Activity, Droplets } from 'lucide-react';
import { AdjustmentSlider } from './AdjustmentSlider';
import { Histogram } from './Histogram';
import {
  useAdjustmentsState,
  AdjustmentTab,
} from '@/features/adjustments/hooks/useAdjustmentsState';

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPod|iPad/.test(navigator.userAgent);
const MOD = isMac ? '⌘' : 'Ctrl+';

export const AdjustmentsPanel: React.FC = () => {
  const hasDoc = useDocumentStore((s) => Boolean(s.doc));
  const { activeAdjustmentTab, setActiveAdjustmentTab } = useEditorStore(
    useShallow((s) => ({
      activeAdjustmentTab: s.activeAdjustmentTab,
      setActiveAdjustmentTab: s.setActiveAdjustmentTab,
    }))
  );
  const currentTab: AdjustmentTab = activeAdjustmentTab || 'brightness';

  const {
    brightness,
    setBrightness,
    contrast,
    setContrast,
    hue,
    setHue,
    saturation,
    setSaturation,
    lightness,
    setLightness,
    blurRadius,
    setBlurRadius,
    inBlack,
    setInBlack,
    inGamma,
    setInGamma,
    inWhite,
    setInWhite,
    outBlack,
    setOutBlack,
    outWhite,
    setOutWhite,
    applyLivePreview,
    handleApplyCommit,
    handleReset,
    handleQuickFilter,
    handleAutoLevels,
  } = useAdjustmentsState(currentTab);

  if (!hasDoc) {
    return (
      <div className="p-4 text-center text-xs text-ps-muted">Open a canvas to use adjustments</div>
    );
  }

  const tabs: { id: AdjustmentTab; label: string; icon: React.ReactNode; title: string }[] = [
    {
      id: 'brightness',
      label: 'Tone',
      icon: <SunMedium size={12} />,
      title: 'Brightness & Contrast',
    },
    { id: 'huesat', label: 'Color', icon: <Sliders size={12} />, title: 'Hue & Saturation' },
    { id: 'levels', label: 'Levels', icon: <Activity size={12} />, title: 'Levels & Histogram' },
    { id: 'blur', label: 'Blur', icon: <Droplets size={12} />, title: 'Gaussian Blur' },
    { id: 'quick', label: 'Quick', icon: <Zap size={12} />, title: 'Quick Filters' },
  ];

  return (
    <div className="flex flex-col text-xs select-none bg-transparent">
      <div className="grid grid-cols-5 p-1 bg-ps-bg border-b border-ps-border gap-0.5 text-[10px] font-medium">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveAdjustmentTab(tab.id)}
            title={tab.title}
            className={`py-1 rounded-[4px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
              currentTab === tab.id
                ? 'bg-ps-active text-white'
                : 'text-ps-muted hover:text-ps-text hover:bg-ps-hover'
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      <div className="p-2.5 space-y-3 flex-1 overflow-y-auto">
        {currentTab === 'brightness' && (
          <div className="space-y-2.5">
            <AdjustmentSlider
              label="Brightness"
              value={brightness}
              min={-100}
              max={100}
              onChange={(b) => {
                setBrightness(b);
                applyLivePreview('brightness', { b });
              }}
            />
            <AdjustmentSlider
              label="Contrast"
              value={contrast}
              min={-100}
              max={100}
              onChange={(c) => {
                setContrast(c);
                applyLivePreview('brightness', { c });
              }}
            />
          </div>
        )}

        {currentTab === 'huesat' && (
          <div className="space-y-2.5">
            <AdjustmentSlider
              label="Hue Shift"
              value={hue}
              min={-180}
              max={180}
              unit="°"
              onChange={(h) => {
                setHue(h);
                applyLivePreview('huesat', { h });
              }}
            />
            <AdjustmentSlider
              label="Saturation"
              value={saturation}
              min={-100}
              max={100}
              onChange={(s) => {
                setSaturation(s);
                applyLivePreview('huesat', { s });
              }}
            />
            <AdjustmentSlider
              label="Lightness"
              value={lightness}
              min={-100}
              max={100}
              onChange={(l) => {
                setLightness(l);
                applyLivePreview('huesat', { l });
              }}
            />
          </div>
        )}

        {currentTab === 'levels' && (
          <div className="space-y-2.5">
            <Histogram
              inBlack={inBlack}
              inWhite={inWhite}
              onAutoLevels={handleAutoLevels}
              shouldRender={currentTab === 'levels'}
            />

            <div className="space-y-1.5 pt-1.5 border-t border-ps-border">
              <div className="flex justify-between items-center text-[10px] font-medium text-ps-muted">
                <span>Input Levels</span>
                <div className="flex gap-2 font-mono text-[11px]">
                  <span className="text-red-500">{inBlack}</span>
                  <span className="text-ps-active">{inGamma.toFixed(2)}</span>
                  <span className="text-emerald-500">{inWhite}</span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min="0"
                  max="250"
                  value={inBlack}
                  onChange={(e) => {
                    const val = Math.min(Number(e.target.value), inWhite - 5);
                    setInBlack(val);
                    applyLivePreview('levels', { inBlack: val });
                  }}
                  className="w-full"
                  title="Shadow / Black Point"
                />
                <input
                  type="range"
                  min="0.1"
                  max="5.0"
                  step="0.05"
                  value={inGamma}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setInGamma(val);
                    applyLivePreview('levels', { inGamma: val });
                  }}
                  className="w-full"
                  title="Midtone Gamma"
                />
                <input
                  type="range"
                  min="5"
                  max="255"
                  value={inWhite}
                  onChange={(e) => {
                    const val = Math.max(Number(e.target.value), inBlack + 5);
                    setInWhite(val);
                    applyLivePreview('levels', { inWhite: val });
                  }}
                  className="w-full"
                  title="Highlight / White Point"
                />
              </div>
            </div>

            <div className="space-y-1.5 pt-1.5 border-t border-ps-border">
              <div className="flex justify-between items-center text-[10px] font-medium text-ps-muted">
                <span>Output Levels</span>
                <div className="flex gap-2 font-mono text-[11px] text-ps-text">
                  <span>{outBlack}</span>
                  <span>{outWhite}</span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min="0"
                  max="255"
                  value={outBlack}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setOutBlack(val);
                    applyLivePreview('levels', { outBlack: val });
                  }}
                  className="flex-1"
                  title="Output Black"
                />
                <input
                  type="range"
                  min="0"
                  max="255"
                  value={outWhite}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setOutWhite(val);
                    applyLivePreview('levels', { outWhite: val });
                  }}
                  className="flex-1"
                  title="Output White"
                />
              </div>
            </div>
          </div>
        )}

        {currentTab === 'blur' && (
          <AdjustmentSlider
            label="Gaussian Radius"
            value={blurRadius}
            min={1}
            max={50}
            unit=" px"
            onChange={(r) => {
              setBlurRadius(r);
              applyLivePreview('blur', { r });
            }}
          />
        )}

        {currentTab === 'quick' && (
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => void handleQuickFilter('invert')}
              className="w-full py-1.5 px-2.5 rounded-[5px] bg-ps-surface hover:bg-ps-hover border border-ps-border text-ps-text font-medium flex items-center justify-between transition-colors"
            >
              <span>Invert Colors</span>
              <kbd className="text-[10px] font-mono text-ps-muted">{MOD}I</kbd>
            </button>

            <button
              type="button"
              onClick={() => void handleQuickFilter('desaturate')}
              className="w-full py-1.5 px-2.5 rounded-[5px] bg-ps-surface hover:bg-ps-hover border border-ps-border text-ps-text font-medium flex items-center justify-between transition-colors"
            >
              <span>Desaturate</span>
              <kbd className="text-[10px] font-mono text-ps-muted">
                {isMac ? '⇧⌘U' : 'Ctrl+Shift+U'}
              </kbd>
            </button>
          </div>
        )}

        {currentTab !== 'quick' && (
          <div className="pt-2 border-t border-ps-border flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleReset}
              className="flex-1 h-7 rounded-[5px] bg-ps-surface hover:bg-ps-hover border border-ps-border text-ps-text text-[11px] font-medium flex items-center justify-center gap-1 transition-colors"
            >
              <RotateCcw size={11} />
              <span>Reset</span>
            </button>
            <button
              type="button"
              onClick={() => void handleApplyCommit()}
              className="flex-1 h-7 rounded-[5px] bg-ps-active hover:bg-ps-active-hover text-white text-[11px] font-medium flex items-center justify-center gap-1 transition-colors"
            >
              <Check size={11} />
              <span>Apply</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
