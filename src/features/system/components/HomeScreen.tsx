import React, { useState, useEffect, useMemo } from 'react';
import {
  Plus,
  FolderOpen,
  Search,
  RotateCcw,
  HelpCircle,
  Settings,
  Sun,
  Moon,
  Monitor,
  LayoutGrid,
  Command,
  Upload,
} from 'lucide-react';
import { useDocumentStore } from '@/stores/documentStore';
import { useEditorStore, ThemeMode } from '@/stores/editorStore';
import { useShallow } from 'zustand/react/shallow';
import { DOCUMENT_PRESETS } from '@/config/presets';
import { getRecentProjects, RecentProject } from '@/features/document/utils/recentProjects';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { isTauriEnvironment } from '@/services/tauriBridge';
import { HomePresetGrid, HomeRecentProjects } from './HomePresetGrid';

interface Props {
  onNewDoc: () => void;
  onOpenDoc: () => void;
  onOpenHelp?: () => void;
}

const CATEGORIES = ['All', 'Web', 'Art', 'Mobile', 'Print'] as const;

export const HomeScreen: React.FC<Props> = ({ onNewDoc, onOpenDoc, onOpenHelp }) => {
  const initDocument = useDocumentStore((s) => s.initDocument);
  const { theme, setTheme, setIsPreferencesOpen, setIsCommandPaletteOpen } = useEditorStore(
    useShallow((s) => ({
      theme: s.theme,
      setTheme: s.setTheme,
      setIsPreferencesOpen: s.setIsPreferencesOpen,
      setIsCommandPaletteOpen: s.setIsCommandPaletteOpen,
    }))
  );

  const [recentProjects] = useState<RecentProject[]>(() => getRecentProjects());
  const [now] = useState(() => Date.now());
  const [selectedCategory, setSelectedCategory] = useState<(typeof CATEGORIES)[number]>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [recoverySnapshot, setRecoverySnapshot] = useState<
    import('@/features/document/utils/recovery').RecoverySnapshot | null
  >(null);

  useEffect(() => {
    let mounted = true;
    import('@/features/document/utils/recovery')
      .then(({ getAutosaveSnapshot }) => getAutosaveSnapshot())
      .then((snapshot) => {
        if (mounted && snapshot) setRecoverySnapshot(snapshot);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const handleRestoreRecovery = async () => {
    if (!recoverySnapshot) return;
    const { restoreAutosaveSnapshot } = await import('@/features/document/utils/recovery');
    await restoreAutosaveSnapshot(recoverySnapshot.projectJson);
    setRecoverySnapshot(null);
  };

  const handleDiscardRecovery = async () => {
    const { clearAutosaveSnapshot } = await import('@/features/document/utils/recovery');
    await clearAutosaveSnapshot();
    setRecoverySnapshot(null);
  };

  const isMac =
    typeof navigator !== 'undefined' && /Mac|iPhone|iPod|iPad/.test(navigator.userAgent);
  const isMacDesktop = isMac && isTauriEnvironment();
  const modKey = isMac ? '⌘' : 'Ctrl+';

  const filteredPresets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return DOCUMENT_PRESETS.filter((p) => {
      if (selectedCategory !== 'All' && p.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        `${p.width}x${p.height}`.includes(q)
      );
    });
  }, [searchQuery, selectedCategory]);

  const handleDragMouseDown = async (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (target.closest('button, input, select, textarea, [data-no-drag]')) return;
    if (isTauriEnvironment()) {
      try {
        if (e.detail === 2) await getCurrentWindow().toggleMaximize();
        else await getCurrentWindow().startDragging();
      } catch {
        // ignore
      }
    }
  };

  return (
    <div className="absolute inset-0 z-20 flex flex-col bg-ps-bg text-ps-text select-none overflow-hidden">
      {/* Unified Studio Header Bar (matches Studio ToolOptionsBar h-9 height & surface) */}
      <header
        data-tauri-drag-region
        onMouseDown={handleDragMouseDown}
        className="h-9 bg-ps-header border-b border-ps-border flex items-center flex-shrink-0"
      >
        <div
          data-tauri-drag-region
          className={`h-full w-52 border-r border-ps-border flex items-center justify-between px-3 flex-shrink-0 ${
            isMacDesktop ? 'pl-[76px]' : ''
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <img
              src="/app-logo.png"
              alt="CekcokDraw"
              className="w-4 h-4 rounded-[3px] object-contain flex-shrink-0"
            />
            <span className="text-[11px] font-semibold text-ps-text tracking-tight truncate">
              CekcokDraw
            </span>
          </div>
          <span className="text-[9px] font-mono text-ps-dim flex-shrink-0">v{__APP_VERSION__}</span>
        </div>

        <div className="flex-1 h-full px-3 flex items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <h1 className="text-[11px] font-semibold text-ps-text truncate">
              {selectedCategory === 'All' ? 'All Canvas Presets' : `${selectedCategory} Presets`}
            </h1>
            <span className="text-[10px] font-mono text-ps-dim bg-ps-surface border border-ps-border px-1.5 py-0.5 rounded-[4px] leading-none">
              {filteredPresets.length}
            </span>
          </div>

          <div className="flex items-center gap-1.5 flex-shrink-0">
            <div className="relative w-44">
              <Search
                size={11}
                className="absolute left-2 top-1/2 -translate-y-1/2 text-ps-dim pointer-events-none"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter presets…"
                className="w-full h-6 pl-6 pr-2 rounded-[5px] bg-ps-surface border border-ps-border text-[11px] text-ps-text placeholder:text-ps-dim focus:outline-none focus:border-ps-active"
              />
            </div>

            <button
              type="button"
              onClick={() => setIsCommandPaletteOpen(true)}
              className="h-6 px-2 rounded-[5px] bg-ps-surface border border-ps-border hover:bg-ps-hover text-ps-muted hover:text-ps-text flex items-center gap-1 text-[10px] font-mono transition-colors"
              title="Open Command Palette"
            >
              <Command size={11} />
              <span>{modKey}K</span>
            </button>

            {onOpenHelp && (
              <button
                type="button"
                onClick={onOpenHelp}
                aria-label="Help & Shortcuts"
                title="Help & Shortcuts (F1)"
                className="w-6 h-6 rounded-[5px] bg-ps-surface border border-ps-border hover:bg-ps-hover text-ps-muted hover:text-ps-text flex items-center justify-center transition-colors"
              >
                <HelpCircle size={12} />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Split Workspace */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Compact Left Source List Sidebar */}
        <aside className="w-52 bg-ps-panel border-r border-ps-border flex flex-col justify-between flex-shrink-0">
          <div>
            <div className="p-2 space-y-1 border-b border-ps-border">
              <button
                type="button"
                onClick={onNewDoc}
                className="w-full h-7 px-2.5 rounded-[5px] bg-ps-active hover:bg-ps-active-hover text-white text-[11px] font-medium flex items-center justify-between transition-colors"
              >
                <span className="flex items-center gap-1.5">
                  <Plus size={13} />
                  <span>New Document…</span>
                </span>
                <kbd className="text-[9px] font-mono text-white/80">{modKey}N</kbd>
              </button>

              <button
                type="button"
                onClick={onOpenDoc}
                className="w-full h-7 px-2.5 rounded-[5px] bg-ps-surface hover:bg-ps-hover border border-ps-border text-ps-text text-[11px] font-medium flex items-center justify-between transition-colors"
              >
                <span className="flex items-center gap-1.5">
                  <FolderOpen size={12} className="text-ps-muted" />
                  <span>Open…</span>
                </span>
                <kbd className="text-[9px] font-mono text-ps-muted">{modKey}O</kbd>
              </button>
            </div>

            <nav className="p-1.5 space-y-0.5" aria-label="Template Categories">
              <div className="px-2 py-1 text-[9px] font-semibold uppercase tracking-wider text-ps-dim">
                Templates
              </div>
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`w-full px-2 py-1 rounded-[4px] text-left text-[11px] flex items-center justify-between transition-colors ${
                    selectedCategory === cat
                      ? 'bg-ps-active/15 text-ps-active font-medium'
                      : 'text-ps-text hover:bg-ps-hover'
                  }`}
                >
                  <span className="flex items-center gap-1.5">
                    <LayoutGrid size={11} className="opacity-75" />
                    <span>{cat}</span>
                  </span>
                  <span className="text-[10px] font-mono text-ps-dim">
                    {cat === 'All'
                      ? DOCUMENT_PRESETS.length
                      : DOCUMENT_PRESETS.filter((p) => p.category === cat).length}
                  </span>
                </button>
              ))}
            </nav>
          </div>

          {/* Bottom Appearance Toggle */}
          <div className="p-2 border-t border-ps-border space-y-1.5">
            <div className="flex items-center bg-ps-bg border border-ps-border rounded-[5px] p-0.5">
              {(
                [
                  { mode: 'light', icon: <Sun size={10} />, label: 'Light' },
                  { mode: 'dark', icon: <Moon size={10} />, label: 'Dark' },
                  { mode: 'system', icon: <Monitor size={10} />, label: 'Auto' },
                ] as { mode: ThemeMode; icon: React.ReactNode; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.mode}
                  type="button"
                  onClick={() => setTheme(opt.mode)}
                  className={`flex-1 py-1 rounded-[3px] text-[10px] font-medium flex items-center justify-center gap-1 transition-colors ${
                    theme === opt.mode
                      ? 'bg-ps-surface text-ps-text border border-ps-border'
                      : 'text-ps-muted hover:text-ps-text'
                  }`}
                >
                  {opt.icon}
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* Right Compact Launcher Area */}
        <main className="flex-1 overflow-y-auto bg-ps-pasteboard/40 p-4 flex flex-col">
          <div className="w-full max-w-3xl mx-auto my-auto space-y-3.5">
            {recoverySnapshot && (
              <div className="px-3 py-2 rounded-[6px] bg-amber-500/10 border border-amber-500/35 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  <RotateCcw size={13} className="text-amber-500 flex-shrink-0" />
                  <span className="text-[11px] font-medium text-ps-text truncate">
                    Unsaved Session: {recoverySnapshot.title}
                  </span>
                  <span className="text-[10px] font-mono text-ps-muted flex-shrink-0">
                    {new Date(recoverySnapshot.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleDiscardRecovery()}
                    className="px-2 py-0.5 text-[10px] font-medium text-ps-muted hover:text-ps-text rounded-[4px] hover:bg-ps-hover transition-colors"
                  >
                    Discard
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleRestoreRecovery()}
                    className="px-2.5 py-0.5 text-[10px] font-medium bg-amber-500 hover:bg-amber-400 text-black rounded-[4px] transition-colors"
                  >
                    Restore
                  </button>
                </div>
              </div>
            )}

            {!searchQuery && <HomeRecentProjects projects={recentProjects} now={now} />}

            <HomePresetGrid
              presets={filteredPresets}
              searchQuery={searchQuery}
              onSelectPreset={(preset) =>
                void initDocument(preset.name, preset.width, preset.height, true, preset.dpi)
              }
              onNewCustomDoc={onNewDoc}
            />

            {/* Compact Native Drop Zone Hint */}
            <button
              type="button"
              onClick={onOpenDoc}
              className="w-full px-3 py-1.5 rounded-[5px] border border-dashed border-ps-border hover:border-ps-active/60 bg-ps-panel/60 hover:bg-ps-hover/50 flex items-center justify-between text-[10px] text-ps-muted transition-colors"
            >
              <span className="flex items-center gap-1.5">
                <Upload size={11} className="text-ps-dim" />
                <span>Drop any PNG, JPEG, WebP, PSD, or .cdraw project here to open</span>
              </span>
              <span className="font-mono text-ps-dim">{modKey}O</span>
            </button>
          </div>
        </main>
      </div>

      {/* Matching Studio Footer Status Bar */}
      <footer className="h-6 bg-ps-header border-t border-ps-border flex items-center justify-between px-2.5 text-[10px] text-ps-muted flex-shrink-0">
        <div className="flex items-center gap-2 font-mono">
          <span className="inline-flex items-center gap-1 text-ps-text">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            <span>Ready</span>
          </span>
          <span className="w-px h-3 bg-ps-border" />
          <span className="hidden sm:inline text-ps-dim">Sparse Tile CoW · GPU Blend</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsPreferencesOpen(true)}
            className="flex items-center gap-1 text-ps-muted hover:text-ps-text transition-colors"
          >
            <Settings size={10} />
            <span>Preferences</span>
          </button>
          <span className="w-px h-3 bg-ps-border" />
          <span className="font-mono text-ps-dim">v{__APP_VERSION__}</span>
        </div>
      </footer>
    </div>
  );
};
