import React, { useMemo, useState, useRef, useEffect } from 'react';
import { Search, Command } from 'lucide-react';
import { NativeDialog } from '@/components/ui/NativeDialog';
import { useEditorStore } from '@/stores/editorStore';
import { useDocumentStore } from '@/stores/documentStore';
import { TOOLS } from '@/config/tools';
import { saveProjectFile } from '@/features/document/utils/project';
import { initiateFreeTransform } from '@/features/canvas/utils/transformUtils';

interface CommandItem {
  id: string;
  label: string;
  category: 'Tool' | 'Document' | 'Layer' | 'View' | 'Adjustments' | 'App';
  shortcut?: string;
  keywords?: string;
  requiresDoc?: boolean;
  run: () => void;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onOpenNewDoc: () => void;
  onOpenOpenFile: () => void;
  onOpenCanvasSize: () => void;
  onOpenExport: () => void;
  onOpenHelp: () => void;
}

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPod|iPad/.test(navigator.userAgent);
const MOD = isMac ? '⌘' : 'Ctrl+';

export const CommandPalette: React.FC<Props> = ({
  isOpen,
  onClose,
  onOpenNewDoc,
  onOpenOpenFile,
  onOpenCanvasSize,
  onOpenExport,
  onOpenHelp,
}) => {
  const hasDoc = useDocumentStore((s) => Boolean(s.doc));
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [isOpen]);

  const commands = useMemo<CommandItem[]>(() => {
    const toolItems: CommandItem[] = TOOLS.map((t) => ({
      id: `tool-${t.type}`,
      label: t.label,
      category: 'Tool',
      shortcut: t.shortcut,
      keywords: t.category,
      requiresDoc: true,
      run: () => useEditorStore.getState().setActiveTool(t.type),
    }));

    const coreItems: CommandItem[] = [
      {
        id: 'doc-new',
        label: 'New Canvas...',
        category: 'Document',
        shortcut: `${MOD}N`,
        keywords: 'create blank document',
        run: onOpenNewDoc,
      },
      {
        id: 'doc-open',
        label: 'Open Project or Image...',
        category: 'Document',
        shortcut: `${MOD}O`,
        keywords: 'import psd png jpg cdraw',
        run: onOpenOpenFile,
      },
      {
        id: 'doc-save',
        label: 'Save Project',
        category: 'Document',
        shortcut: `${MOD}S`,
        requiresDoc: true,
        run: () => void saveProjectFile(false),
      },
      {
        id: 'doc-export',
        label: 'Export Document...',
        category: 'Document',
        shortcut: `${isMac ? '⇧⌘E' : 'Ctrl+Shift+E'}`,
        keywords: 'png jpg webp psd pdf tiff',
        requiresDoc: true,
        run: onOpenExport,
      },
      {
        id: 'doc-size',
        label: 'Canvas Size...',
        category: 'Document',
        shortcut: `${isMac ? '⌥⌘C' : 'Ctrl+Alt+C'}`,
        keywords: 'resize dimensions dpi',
        requiresDoc: true,
        run: onOpenCanvasSize,
      },
      {
        id: 'layer-new',
        label: 'New Layer',
        category: 'Layer',
        shortcut: `${isMac ? '⇧⌘N' : 'Ctrl+Shift+N'}`,
        requiresDoc: true,
        run: () => void useDocumentStore.getState().addNewLayer(),
      },
      {
        id: 'layer-dup',
        label: 'Duplicate Active Layer',
        category: 'Layer',
        shortcut: `${MOD}J`,
        requiresDoc: true,
        run: () => void useDocumentStore.getState().duplicateLayer(),
      },
      {
        id: 'layer-merge',
        label: 'Merge Down',
        category: 'Layer',
        shortcut: `${MOD}E`,
        requiresDoc: true,
        run: () => {
          const id = useDocumentStore.getState().doc?.active_layer_id;
          if (id) void useDocumentStore.getState().mergeDown(id);
        },
      },
      {
        id: 'layer-transform',
        label: 'Free Transform / Warp',
        category: 'Layer',
        shortcut: `${MOD}T`,
        requiresDoc: true,
        run: () => initiateFreeTransform(),
      },
      {
        id: 'layer-flip-h',
        label: 'Flip Active Layer Horizontally',
        category: 'Layer',
        requiresDoc: true,
        run: () => useDocumentStore.getState().flipActiveLayer('horizontal'),
      },
      {
        id: 'layer-flip-v',
        label: 'Flip Active Layer Vertically',
        category: 'Layer',
        requiresDoc: true,
        run: () => useDocumentStore.getState().flipActiveLayer('vertical'),
      },
      {
        id: 'view-fit',
        label: 'Fit Canvas to Screen',
        category: 'View',
        shortcut: `${MOD}0`,
        requiresDoc: true,
        run: () => useEditorStore.getState().requestFitView(),
      },
      {
        id: 'view-100',
        label: 'Zoom to Actual Size (100%)',
        category: 'View',
        shortcut: `${MOD}1`,
        requiresDoc: true,
        run: () => {
          useEditorStore.getState().setZoom(1);
          useEditorStore.getState().setPan({ x: 0, y: 0 });
        },
      },
      {
        id: 'view-mirror',
        label: 'Toggle Mirrored Canvas Preview',
        category: 'View',
        shortcut: 'Shift+F',
        keywords: 'flip horizontal check proportions anatomy',
        requiresDoc: true,
        run: () => useEditorStore.getState().toggleCanvasFlipH(),
      },
      {
        id: 'view-grid',
        label: 'Toggle Pixel Grid',
        category: 'View',
        shortcut: `${MOD}'`,
        requiresDoc: true,
        run: () => {
          const s = useEditorStore.getState();
          s.setShowGrid(!s.showGrid);
        },
      },
      {
        id: 'view-rulers',
        label: 'Toggle Rulers',
        category: 'View',
        shortcut: `${MOD}R`,
        requiresDoc: true,
        run: () => {
          const s = useEditorStore.getState();
          s.setShowRulers(!s.showRulers);
        },
      },
      {
        id: 'adj-tone',
        label: 'Brightness & Contrast',
        category: 'Adjustments',
        requiresDoc: true,
        run: () => useEditorStore.getState().setActiveAdjustmentTab('brightness'),
      },
      {
        id: 'adj-huesat',
        label: 'Hue / Saturation / Lightness',
        category: 'Adjustments',
        shortcut: `${MOD}U`,
        requiresDoc: true,
        run: () => useEditorStore.getState().setActiveAdjustmentTab('huesat'),
      },
      {
        id: 'adj-levels',
        label: 'Levels & Histogram',
        category: 'Adjustments',
        shortcut: `${MOD}L`,
        requiresDoc: true,
        run: () => useEditorStore.getState().setActiveAdjustmentTab('levels'),
      },
      {
        id: 'adj-blur',
        label: 'Gaussian Blur',
        category: 'Adjustments',
        requiresDoc: true,
        run: () => useEditorStore.getState().setActiveAdjustmentTab('blur'),
      },
      {
        id: 'app-theme-toggle',
        label: 'Switch Light / Dark Appearance',
        category: 'App',
        keywords: 'theme mode appearance',
        run: () => {
          const curr = useEditorStore.getState().theme;
          useEditorStore.getState().setTheme(curr === 'light' ? 'dark' : 'light');
        },
      },
      {
        id: 'app-prefs',
        label: 'Preferences...',
        category: 'App',
        shortcut: `${MOD},`,
        keywords: 'settings config',
        run: () => useEditorStore.getState().setIsPreferencesOpen(true),
      },
      {
        id: 'app-help',
        label: 'Help & Shortcuts',
        category: 'App',
        shortcut: 'F1',
        run: onOpenHelp,
      },
    ];

    return [...coreItems, ...toolItems];
  }, [onOpenCanvasSize, onOpenExport, onOpenHelp, onOpenNewDoc, onOpenOpenFile]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return commands.filter((cmd) => {
      if (cmd.requiresDoc && !hasDoc) return false;
      if (!q) return true;
      return (
        cmd.label.toLowerCase().includes(q) ||
        cmd.category.toLowerCase().includes(q) ||
        (cmd.keywords?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [commands, hasDoc, query]);

  const activeIdx = Math.min(selectedIndex, Math.max(0, filtered.length - 1));

  const executeItem = (item: CommandItem) => {
    onClose();
    item.run();
  };

  return (
    <NativeDialog isOpen={isOpen} onClose={onClose} ariaLabel="Command Palette">
      <div className="w-[520px] max-w-[92vw] bg-ps-panel border border-ps-border rounded-lg shadow-studio overflow-hidden flex flex-col">
        <div className="flex items-center gap-2.5 px-3.5 h-11 border-b border-ps-border bg-ps-surface">
          <Search size={14} className="text-ps-muted flex-shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setSelectedIndex((i) => (filtered.length ? (i + 1) % filtered.length : 0));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setSelectedIndex((i) =>
                  filtered.length ? (i - 1 + filtered.length) % filtered.length : 0
                );
              } else if (e.key === 'Enter' && filtered[activeIdx]) {
                e.preventDefault();
                executeItem(filtered[activeIdx]);
              }
            }}
            placeholder="Type a command, tool, or action..."
            className="flex-1 bg-transparent text-[13px] text-ps-text placeholder:text-ps-dim outline-none"
          />
          <kbd className="text-[10px] font-mono text-ps-muted bg-ps-panel px-1.5 py-0.5 rounded border border-ps-border">
            ESC
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-1.5 space-y-0.5">
          {filtered.length === 0 ? (
            <div className="py-8 text-center text-xs text-ps-muted">
              No matching commands found.
            </div>
          ) : (
            filtered.slice(0, 14).map((item, idx) => {
              const isSelected = idx === activeIdx;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={() => executeItem(item)}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-[5px] text-left transition-colors ${
                    isSelected ? 'bg-ps-active text-white' : 'text-ps-text hover:bg-ps-hover'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`text-[10px] font-medium px-1.5 py-0.5 rounded border flex-shrink-0 ${
                        isSelected
                          ? 'bg-white/15 border-white/25 text-white'
                          : 'bg-ps-surface border-ps-border text-ps-muted'
                      }`}
                    >
                      {item.category}
                    </span>
                    <span className="text-[12px] font-medium truncate">{item.label}</span>
                  </div>
                  {item.shortcut && (
                    <kbd
                      className={`text-[10px] font-mono px-1.5 py-0.5 rounded flex-shrink-0 ${
                        isSelected
                          ? 'bg-white/20 text-white'
                          : 'bg-ps-surface text-ps-muted border border-ps-border'
                      }`}
                    >
                      {item.shortcut}
                    </kbd>
                  )}
                </button>
              );
            })
          )}
        </div>

        <div className="h-7 px-3 border-t border-ps-border bg-ps-header flex items-center justify-between text-[10px] text-ps-muted">
          <span className="flex items-center gap-1">
            <Command size={10} />
            <span>Quick Command Launcher</span>
          </span>
          <span className="font-mono">↑↓ Navigate · ↵ Run</span>
        </div>
      </div>
    </NativeDialog>
  );
};
