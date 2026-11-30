import React, { useState, useId } from 'react';
import { Monitor, LayoutGrid, X, Keyboard, Palette, HardDrive, Search } from 'lucide-react';
import { useEditorStore, ThemeMode, PasteboardShade } from '@/stores/editorStore';
import { useShallow } from 'zustand/react/shallow';
import { NativeDialog } from '@/components/ui/NativeDialog';
import { TOOLS } from '@/config/tools';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPod|iPad/.test(navigator.userAgent);
const MOD = isMac ? '⌘' : 'Ctrl+';

const SHORTCUT_LIST = [
  ...TOOLS.map((t) => ({ action: t.label, keys: t.shortcut, group: 'Tools' })),
  { action: 'Command Palette', keys: `${MOD}K`, group: 'Navigation' },
  { action: 'Fit Canvas to Screen', keys: `${MOD}0`, group: 'Navigation' },
  { action: 'Actual Pixels (100%)', keys: `${MOD}1`, group: 'Navigation' },
  { action: 'Mirror Canvas View', keys: 'Shift+F', group: 'Navigation' },
  { action: 'Toggle Rulers', keys: `${MOD}R`, group: 'Navigation' },
  { action: 'Toggle Pixel Grid', keys: `${MOD}'`, group: 'Navigation' },
  { action: 'Undo', keys: `${MOD}Z`, group: 'Edit' },
  { action: 'Redo', keys: isMac ? '⇧⌘Z' : 'Ctrl+Shift+Z', group: 'Edit' },
  { action: 'Free Transform / Warp', keys: `${MOD}T`, group: 'Edit' },
  { action: 'New Layer', keys: isMac ? '⇧⌘N' : 'Ctrl+Shift+N', group: 'Layers' },
  { action: 'Duplicate Layer', keys: `${MOD}J`, group: 'Layers' },
  { action: 'Merge Down', keys: `${MOD}E`, group: 'Layers' },
  { action: 'Brush Size Smaller / Larger', keys: '[ / ]', group: 'Brush' },
  { action: 'Brush Hardness Soft / Hard', keys: '{ / }', group: 'Brush' },
  { action: 'Swap Foreground / Background', keys: 'X', group: 'Color' },
  { action: 'Default Black & White', keys: 'D', group: 'Color' },
];

export const PreferencesModal: React.FC<Props> = ({ isOpen, onClose }) => {
  const {
    showGrid,
    setShowGrid,
    showRulers,
    setShowRulers,
    theme,
    setTheme,
    pasteboardShade,
    setPasteboardShade,
    autosaveIntervalSec,
    setAutosaveIntervalSec,
  } = useEditorStore(
    useShallow((s) => ({
      showGrid: s.showGrid,
      setShowGrid: s.setShowGrid,
      showRulers: s.showRulers,
      setShowRulers: s.setShowRulers,
      theme: s.theme,
      setTheme: s.setTheme,
      pasteboardShade: s.pasteboardShade,
      setPasteboardShade: s.setPasteboardShade,
      autosaveIntervalSec: s.autosaveIntervalSec,
      setAutosaveIntervalSec: s.setAutosaveIntervalSec,
    }))
  );

  const titleId = useId();
  const [activeTab, setActiveTab] = useState<'appearance' | 'canvas' | 'workspace' | 'shortcuts'>(
    'appearance'
  );
  const [shortcutFilter, setShortcutFilter] = useState('');

  const tabs = [
    { id: 'appearance', label: 'Appearance', icon: <Palette size={14} /> },
    { id: 'canvas', label: 'Canvas & View', icon: <LayoutGrid size={14} /> },
    { id: 'workspace', label: 'Recovery & Engine', icon: <HardDrive size={14} /> },
    { id: 'shortcuts', label: 'Shortcuts', icon: <Keyboard size={14} /> },
  ] as const;

  const filteredShortcuts = SHORTCUT_LIST.filter((s) => {
    const q = shortcutFilter.trim().toLowerCase();
    if (!q) return true;
    return s.action.toLowerCase().includes(q) || s.group.toLowerCase().includes(q);
  });

  return (
    <NativeDialog isOpen={isOpen} onClose={onClose} labelledBy={titleId}>
      <div className="bg-ps-panel border border-ps-border rounded-lg shadow-studio w-[640px] max-w-[94vw] flex overflow-hidden text-ps-text">
        {/* Left Navigation List */}
        <div className="w-44 bg-ps-header border-r border-ps-border flex flex-col p-2 gap-0.5 flex-shrink-0">
          <div className="px-2.5 py-2 text-[10px] font-semibold text-ps-dim uppercase tracking-wider">
            Preferences
          </div>
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 w-full px-2.5 py-1.5 rounded-[5px] text-[12px] text-left transition-colors ${
                activeTab === tab.id
                  ? 'bg-ps-active text-white font-medium'
                  : 'text-ps-text hover:bg-ps-hover'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {/* Right Panel */}
        <div className="flex-1 flex flex-col h-[420px] min-w-0">
          <div className="h-10 px-4 border-b border-ps-border bg-ps-header flex items-center justify-between flex-shrink-0">
            <h1 id={titleId} className="text-[12px] font-semibold">
              {tabs.find((t) => t.id === activeTab)?.label}
            </h1>
            <button
              type="button"
              aria-label="Close preferences"
              onClick={onClose}
              className="text-ps-muted hover:text-ps-text p-1 rounded hover:bg-ps-hover transition-colors"
            >
              <X size={14} />
            </button>
          </div>

          <div className="flex-1 p-4 space-y-5 overflow-y-auto text-[12px]">
            {activeTab === 'appearance' && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <div className="text-[11px] font-semibold text-ps-muted uppercase tracking-wider">
                    Interface Theme
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 bg-ps-bg p-1 rounded-[6px] border border-ps-border">
                    {(['dark', 'light', 'system'] as ThemeMode[]).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setTheme(mode)}
                        className={`py-1.5 rounded-[4px] capitalize text-[11px] font-medium transition-colors ${
                          theme === mode
                            ? 'bg-ps-active text-white'
                            : 'text-ps-muted hover:text-ps-text hover:bg-ps-hover'
                        }`}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 pt-3 border-t border-ps-border">
                  <div className="text-[11px] font-semibold text-ps-muted uppercase tracking-wider">
                    Canvas Pasteboard Shade
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 bg-ps-bg p-1 rounded-[6px] border border-ps-border">
                    {(
                      [
                        { id: 'default', label: 'Match Theme' },
                        { id: 'dark', label: 'Dark Charcoal' },
                        { id: 'light', label: 'Light Neutral' },
                      ] as { id: PasteboardShade; label: string }[]
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setPasteboardShade(opt.id)}
                        className={`py-1.5 rounded-[4px] text-[11px] font-medium transition-colors ${
                          pasteboardShade === opt.id
                            ? 'bg-ps-active text-white'
                            : 'text-ps-muted hover:text-ps-text hover:bg-ps-hover'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'canvas' && (
              <div className="space-y-3">
                <div className="text-[11px] font-semibold text-ps-muted uppercase tracking-wider">
                  Viewport Overlays
                </div>
                <label className="flex items-center justify-between p-2.5 rounded-[5px] bg-ps-surface border border-ps-border cursor-pointer">
                  <div>
                    <div className="font-medium text-ps-text">Show Precision Rulers</div>
                    <div className="text-[10px] text-ps-muted">Shortcut: {MOD}R</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={showRulers}
                    onChange={(e) => setShowRulers(e.target.checked)}
                  />
                </label>

                <label className="flex items-center justify-between p-2.5 rounded-[5px] bg-ps-surface border border-ps-border cursor-pointer">
                  <div>
                    <div className="font-medium text-ps-text">Show Adaptive Pixel Grid</div>
                    <div className="text-[10px] text-ps-muted">Shortcut: {MOD}&apos;</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={showGrid}
                    onChange={(e) => setShowGrid(e.target.checked)}
                  />
                </label>
              </div>
            )}

            {activeTab === 'workspace' && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <div className="text-[11px] font-semibold text-ps-muted uppercase tracking-wider">
                    Crash Recovery Autosave
                  </div>
                  <div className="p-3 rounded-[5px] bg-ps-surface border border-ps-border space-y-2">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-ps-text font-medium">Autosave Interval</span>
                      <span className="font-mono text-ps-active">{autosaveIntervalSec}s</span>
                    </div>
                    <input
                      type="range"
                      min={15}
                      max={300}
                      step={15}
                      value={autosaveIntervalSec}
                      onChange={(e) => setAutosaveIntervalSec(Number(e.target.value))}
                      className="w-full"
                    />
                    <div className="text-[10px] text-ps-muted">
                      Automatically saves a local recovery snapshot when the document has unsaved
                      edits.
                    </div>
                  </div>
                </div>

                <div className="p-3 rounded-[5px] bg-ps-surface border border-ps-border flex items-start gap-2.5">
                  <Monitor size={15} className="text-ps-active mt-0.5 flex-shrink-0" />
                  <div>
                    <div className="text-[11px] font-medium text-ps-text">
                      Sparse Tile CoW Raster Core
                    </div>
                    <div className="text-[10px] text-ps-muted mt-0.5">
                      512×512 sparse memory tiles with Copy-on-Write history DAG and binary IPC.
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'shortcuts' && (
              <div className="space-y-2.5">
                <div className="relative">
                  <Search
                    size={12}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 text-ps-dim"
                  />
                  <input
                    type="text"
                    value={shortcutFilter}
                    onChange={(e) => setShortcutFilter(e.target.value)}
                    placeholder="Filter shortcuts..."
                    className="w-full h-7 pl-7 pr-2.5 rounded-[5px] bg-ps-surface border border-ps-border text-[11px] text-ps-text focus:outline-none focus:border-ps-active"
                  />
                </div>
                <div className="divide-y divide-ps-border border border-ps-border rounded-[5px] bg-ps-surface overflow-hidden">
                  {filteredShortcuts.map((s) => (
                    <div
                      key={`${s.group}-${s.action}`}
                      className="px-2.5 py-1.5 flex items-center justify-between text-[11px]"
                    >
                      <span className="text-ps-text">{s.action}</span>
                      <kbd className="font-mono text-[10px] text-ps-muted bg-ps-panel px-1.5 py-0.5 rounded border border-ps-border">
                        {s.keys}
                      </kbd>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="px-4 py-2.5 border-t border-ps-border bg-ps-header flex justify-end flex-shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 h-7 bg-ps-active hover:bg-ps-active-hover text-white rounded-[5px] text-[11px] font-medium transition-colors"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </NativeDialog>
  );
};
