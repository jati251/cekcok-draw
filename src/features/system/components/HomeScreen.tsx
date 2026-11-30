import React, { useState, useEffect, useMemo } from 'react';
import {
  Plus,
  FolderOpen,
  Search,
  Clock,
  RotateCcw,
  FileBox,
  HelpCircle,
  Settings,
  Sun,
  Moon,
  Monitor,
  LayoutGrid,
} from 'lucide-react';
import { useDocumentStore } from '@/stores/documentStore';
import { useEditorStore, ThemeMode } from '@/stores/editorStore';
import { useShallow } from 'zustand/react/shallow';
import { DOCUMENT_PRESETS } from '@/config/presets';
import { getRecentProjects, RecentProject } from '@/features/document/utils/recentProjects';
import { openProjectFromPath } from '@/features/document/utils/project';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { isTauriEnvironment } from '@/services/tauriBridge';

interface Props {
  onNewDoc: () => void;
  onOpenDoc: () => void;
  onOpenHelp?: () => void;
}

const CATEGORIES = ['All', 'Web', 'Art', 'Mobile', 'Print'] as const;

export const HomeScreen: React.FC<Props> = ({ onNewDoc, onOpenDoc, onOpenHelp }) => {
  const initDocument = useDocumentStore((s) => s.initDocument);
  const { theme, setTheme, setIsPreferencesOpen } = useEditorStore(
    useShallow((s) => ({
      theme: s.theme,
      setTheme: s.setTheme,
      setIsPreferencesOpen: s.setIsPreferencesOpen,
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

  const formatRelativeTime = (timestamp: number, currentTime: number) => {
    const diff = Math.floor((currentTime - timestamp) / 1000);
    if (diff < 60) return 'Just now';
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    return `${Math.floor(diff / 86400)}d ago`;
  };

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
    <div className="absolute inset-0 z-20 flex bg-ps-bg text-ps-text select-none overflow-hidden">
      {/* Left Native macOS-style Source List Sidebar */}
      <aside className="w-56 bg-ps-header border-r border-ps-border flex flex-col justify-between flex-shrink-0">
        <div>
          {/* Drag Region + App Title */}
          <div
            data-tauri-drag-region
            onMouseDown={handleDragMouseDown}
            className={`h-11 px-3.5 flex items-center gap-2 border-b border-ps-border ${
              isMac && isTauriEnvironment() ? 'pt-1 pl-[76px]' : ''
            }`}
          >
            <img
              src="/app-logo.png"
              alt="CekcokDraw"
              className="w-5 h-5 rounded-[4px] object-contain"
            />
            <span className="text-[12px] font-semibold text-ps-text tracking-tight">
              CekcokDraw
            </span>
          </div>

          {/* Primary File Actions */}
          <div className="p-2.5 space-y-1.5 border-b border-ps-border">
            <button
              type="button"
              onClick={onNewDoc}
              className="w-full h-8 px-2.5 rounded-[6px] bg-ps-active hover:bg-ps-active-hover text-white text-[12px] font-medium flex items-center justify-between transition-colors"
            >
              <span className="flex items-center gap-2">
                <Plus size={14} />
                <span>New Document…</span>
              </span>
              <kbd className="text-[10px] font-mono text-white/80">{modKey}N</kbd>
            </button>

            <button
              type="button"
              onClick={onOpenDoc}
              className="w-full h-8 px-2.5 rounded-[6px] bg-ps-surface hover:bg-ps-hover border border-ps-border text-ps-text text-[12px] font-medium flex items-center justify-between transition-colors"
            >
              <span className="flex items-center gap-2">
                <FolderOpen size={13} className="text-ps-muted" />
                <span>Open…</span>
              </span>
              <kbd className="text-[10px] font-mono text-ps-muted">{modKey}O</kbd>
            </button>
          </div>

          {/* Category Navigation */}
          <nav className="p-2 space-y-0.5" aria-label="Template Categories">
            <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-ps-dim">
              Templates
            </div>
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`w-full px-2.5 py-1.5 rounded-[5px] text-left text-[12px] flex items-center justify-between transition-colors ${
                  selectedCategory === cat
                    ? 'bg-ps-active/15 text-ps-active font-medium'
                    : 'text-ps-text hover:bg-ps-hover'
                }`}
              >
                <span className="flex items-center gap-2">
                  <LayoutGrid size={12} className="opacity-70" />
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

        {/* Bottom Appearance & System Controls */}
        <div className="p-2.5 border-t border-ps-border space-y-2">
          <div className="flex items-center bg-ps-bg border border-ps-border rounded-[5px] p-0.5">
            {(
              [
                { mode: 'light', icon: <Sun size={11} />, label: 'Light' },
                { mode: 'dark', icon: <Moon size={11} />, label: 'Dark' },
                { mode: 'system', icon: <Monitor size={11} />, label: 'Auto' },
              ] as { mode: ThemeMode; icon: React.ReactNode; label: string }[]
            ).map((opt) => (
              <button
                key={opt.mode}
                type="button"
                onClick={() => setTheme(opt.mode)}
                className={`flex-1 py-1 rounded-[4px] text-[10px] font-medium flex items-center justify-center gap-1 transition-colors ${
                  theme === opt.mode
                    ? 'bg-ps-surface text-ps-text shadow-sm border border-ps-border'
                    : 'text-ps-muted hover:text-ps-text'
                }`}
              >
                {opt.icon}
                <span>{opt.label}</span>
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between text-[11px] text-ps-muted px-0.5">
            <button
              type="button"
              onClick={() => setIsPreferencesOpen(true)}
              className="flex items-center gap-1 hover:text-ps-text transition-colors"
            >
              <Settings size={12} />
              <span>Preferences</span>
            </button>
            {onOpenHelp && (
              <button
                type="button"
                onClick={onOpenHelp}
                className="flex items-center gap-1 hover:text-ps-text transition-colors"
              >
                <HelpCircle size={12} />
                <span>Help</span>
              </button>
            )}
          </div>
          <div className="text-[10px] font-mono text-ps-dim px-0.5">v{__APP_VERSION__}</div>
        </div>
      </aside>

      {/* Right Main Document Browser */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Search Toolbar */}
        <header
          data-tauri-drag-region
          onMouseDown={handleDragMouseDown}
          className="h-11 px-5 border-b border-ps-border bg-ps-panel flex items-center justify-between flex-shrink-0"
        >
          <h1 className="text-[13px] font-semibold text-ps-text">
            {selectedCategory === 'All' ? 'All Canvas Presets' : `${selectedCategory} Presets`}
          </h1>

          <div className="relative w-56">
            <Search
              size={12}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-ps-dim pointer-events-none"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter presets..."
              className="w-full h-7 pl-7 pr-2.5 rounded-[5px] bg-ps-surface border border-ps-border text-[11px] text-ps-text placeholder:text-ps-dim focus:outline-none focus:border-ps-active"
            />
          </div>
        </header>

        {/* Scrollable Content */}
        <main className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* Crash Recovery Banner */}
          {recoverySnapshot && (
            <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/35 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <RotateCcw size={15} className="text-amber-500 flex-shrink-0" />
                <div className="min-w-0">
                  <div className="text-[12px] font-semibold text-ps-text truncate">
                    Unsaved Session: {recoverySnapshot.title}
                  </div>
                  <div className="text-[11px] text-ps-muted">
                    Autosaved at{' '}
                    {new Date(recoverySnapshot.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 flex-shrink-0">
                <button
                  type="button"
                  onClick={() => void handleDiscardRecovery()}
                  className="px-2.5 py-1 text-[11px] font-medium text-ps-muted hover:text-ps-text rounded-[5px] hover:bg-ps-hover transition-colors"
                >
                  Discard
                </button>
                <button
                  type="button"
                  onClick={() => void handleRestoreRecovery()}
                  className="px-3 py-1 text-[11px] font-medium bg-amber-500 hover:bg-amber-400 text-black rounded-[5px] transition-colors"
                >
                  Restore
                </button>
              </div>
            </div>
          )}

          {/* Recent Projects */}
          {recentProjects.length > 0 && !searchQuery && (
            <section className="space-y-2.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-ps-muted uppercase tracking-wider">
                <Clock size={12} />
                <span>Recent Documents</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {recentProjects.slice(0, 6).map((project) => (
                  <button
                    key={project.path}
                    type="button"
                    onClick={() => void openProjectFromPath(project.path)}
                    className="flex items-center gap-2.5 p-2.5 rounded-md bg-ps-surface hover:bg-ps-hover border border-ps-border text-left transition-colors group"
                  >
                    <div className="w-8 h-8 rounded-[5px] bg-ps-panel border border-ps-border flex items-center justify-center text-ps-muted group-hover:text-ps-active flex-shrink-0">
                      <FileBox size={15} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[12px] font-medium text-ps-text truncate">
                        {project.title}
                      </div>
                      <div className="text-[10px] text-ps-muted truncate" title={project.path}>
                        {project.path.split('/').pop()} ·{' '}
                        {formatRelativeTime(project.lastOpenedAt, now)}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Visual Proportioned Canvas Templates Grid */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-ps-muted uppercase tracking-wider">
                Canvas Presets
              </span>
              <span className="text-[10px] text-ps-dim">
                Drop any PNG, JPEG, WebP, or PSD file to open
              </span>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {filteredPresets.map((preset) => {
                const maxBox = 64;
                const scale = Math.min(maxBox / preset.width, maxBox / preset.height);
                const thumbW = Math.max(18, Math.round(preset.width * scale));
                const thumbH = Math.max(18, Math.round(preset.height * scale));

                return (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() =>
                      void initDocument(preset.name, preset.width, preset.height, true, preset.dpi)
                    }
                    className="flex flex-col rounded-md bg-ps-surface hover:bg-ps-hover border border-ps-border hover:border-ps-active/60 p-3 text-left transition-colors group"
                  >
                    <div className="w-full h-24 rounded-[4px] bg-ps-pasteboard/60 border border-ps-border-subtle flex items-center justify-center mb-2.5">
                      <div
                        style={{ width: `${thumbW}px`, height: `${thumbH}px` }}
                        className="bg-white border border-black/20 shadow-sm flex items-center justify-center group-hover:border-ps-active transition-colors"
                      >
                        <span className="text-[8px] font-mono text-zinc-400">
                          {preset.width > preset.height
                            ? 'L'
                            : preset.height > preset.width
                              ? 'P'
                              : '1:1'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[12px] font-medium text-ps-text truncate">
                        {preset.name}
                      </span>
                      <span className="text-[9px] font-mono uppercase text-ps-muted bg-ps-panel px-1.5 py-0.5 rounded border border-ps-border flex-shrink-0">
                        {preset.category}
                      </span>
                    </div>
                    <div className="text-[10px] font-mono text-ps-muted mt-0.5">
                      {preset.width} × {preset.height} px · {preset.dpi ?? 72} DPI
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </main>
      </div>
    </div>
  );
};
