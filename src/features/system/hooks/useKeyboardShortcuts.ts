import { useEffect, useRef } from 'react';
import { useDocumentStore } from '@/stores/documentStore';
import { useEditorStore } from '@/stores/editorStore';
import * as bridge from '@/services/tauriBridge';
import { saveProjectFile } from '@/features/document/utils/project';
import { initiateFreeTransform } from '@/features/canvas/utils/transformUtils';
import { toast } from '@/stores/toastStore';
import { ToolType } from '@/types';

interface KeyboardShortcutActions {
  onOpenNewDoc: () => void;
  onOpenOpenFile?: () => void;
  onOpenCanvasSize?: () => void;
  onOpenExport: () => void;
  onOpenHueSaturation: () => void;
  onOpenHelpModal?: () => void;
  onOpenPreferences?: () => void;
  handleInvert: () => void;
  handleDesaturate: () => void;
}

const PAINT_OPACITY_TOOLS = new Set<ToolType>([
  'brush',
  'eraser',
  'smudge',
  'blur',
  'dodge',
  'burn',
  'paint_bucket',
  'gradient',
]);

export const useKeyboardShortcuts = (actions: KeyboardShortcutActions) => {
  const previousToolBeforeSpaceRef = useRef<ToolType | null>(null);
  const isSpacePressedRef = useRef(false);
  const actionsRef = useRef<KeyboardShortcutActions>(actions);
  useEffect(() => {
    actionsRef.current = actions;
  });

  // Zero Zustand subscriptions here — read state on demand inside event handlers
  // so App never re-renders on cursor movement or drawing strokes.
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName) || target.isContentEditable)
      ) {
        return;
      }

      const editor = useEditorStore.getState();
      const docStore = useDocumentStore.getState();

      // Command Palette shortcut (⌘K / Ctrl+K) always works unless typing in an input
      const isCmdOrCtrl = e.metaKey || e.ctrlKey;
      if (isCmdOrCtrl && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        editor.setIsCommandPaletteOpen(!editor.isCommandPaletteOpen);
        return;
      }

      // Skip canvas shortcuts if a native modal dialog or text editor is active
      if (editor.activeTextNode || document.querySelector('dialog[open]')) {
        return;
      }

      // Spacebar hold to pan
      if (e.code === 'Space' && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        if (!isSpacePressedRef.current) {
          isSpacePressedRef.current = true;
          if (editor.activeTool !== 'hand') {
            previousToolBeforeSpaceRef.current = editor.activeTool;
            editor.setActiveTool('hand');
          }
        }
        return;
      }

      if (isCmdOrCtrl) {
        const key = e.key.toLowerCase();
        if (key === 'z') {
          e.preventDefault();
          if (e.shiftKey) void docStore.triggerRedo();
          else void docStore.triggerUndo();
        } else if (key === 'y') {
          e.preventDefault();
          void docStore.triggerRedo();
        } else if (key === 'n') {
          e.preventDefault();
          if (e.shiftKey) void docStore.addNewLayer();
          else actionsRef.current.onOpenNewDoc();
        } else if (e.key === ',') {
          e.preventDefault();
          if (actionsRef.current.onOpenPreferences) actionsRef.current.onOpenPreferences();
          else editor.setIsPreferencesOpen(true);
        } else if (key === 'o') {
          e.preventDefault();
          actionsRef.current.onOpenOpenFile?.();
        } else if (key === 's') {
          e.preventDefault();
          void saveProjectFile(e.shiftKey);
        } else if (key === 't') {
          e.preventDefault();
          initiateFreeTransform();
        } else if (e.altKey && key === 'c') {
          e.preventDefault();
          actionsRef.current.onOpenCanvasSize?.();
        } else if (key === 'e') {
          e.preventDefault();
          if (e.shiftKey) {
            actionsRef.current.onOpenExport();
          } else if (docStore.doc?.active_layer_id) {
            void docStore.mergeDown(docStore.doc.active_layer_id);
          }
        } else if (key === 'u' && !e.shiftKey) {
          e.preventDefault();
          editor.setActiveAdjustmentTab('huesat');
        } else if (key === 'l') {
          e.preventDefault();
          editor.setActiveAdjustmentTab('levels');
        } else if (key === 'r') {
          e.preventDefault();
          editor.setShowRulers(!editor.showRulers);
        } else if (e.key === "'") {
          e.preventDefault();
          editor.setShowGrid(!editor.showGrid);
        } else if (key === 'd') {
          e.preventDefault();
          editor.setSelection(null);
        } else if (key === 'a') {
          e.preventDefault();
          if (docStore.doc) {
            editor.setSelection({
              x: 0,
              y: 0,
              width: docStore.doc.width,
              height: docStore.doc.height,
              active: true,
            });
          }
        } else if (key === 'j') {
          e.preventDefault();
          void docStore.duplicateLayer();
        } else if (key === 'i') {
          e.preventDefault();
          actionsRef.current.handleInvert();
        } else if (key === 'u' && e.shiftKey) {
          e.preventDefault();
          actionsRef.current.handleDesaturate();
        } else if (e.key === '0') {
          e.preventDefault();
          editor.requestFitView();
        } else if (e.key === '1') {
          e.preventDefault();
          editor.setZoom(1.0);
          editor.setPan({ x: 0, y: 0 });
        } else if (e.key === '=' || e.key === '+') {
          e.preventDefault();
          editor.setZoom((z) => Math.min(32, z * 1.25));
        } else if (e.key === '-') {
          e.preventDefault();
          editor.setZoom((z) => Math.max(0.05, z / 1.25));
        }
        return;
      }

      if (e.key === 'F1') {
        e.preventDefault();
        actionsRef.current.onOpenHelpModal?.();
        return;
      }

      // Delete / Backspace clears current active selection safely
      if (e.key === 'Delete' || e.key === 'Backspace') {
        const sel = editor.selection;
        const currentDoc = docStore.doc;
        if (sel && sel.active && currentDoc && currentDoc.active_layer_id) {
          const activeLayer = currentDoc.layers.find((l) => l.id === currentDoc.active_layer_id);
          if (activeLayer?.locked) {
            toast.warning('Layer Locked', 'Unlock the layer before clearing selection.');
            return;
          }
          e.preventDefault();
          const canvas = document.getElementById(
            `layer-canvas-${currentDoc.active_layer_id}`
          ) as HTMLCanvasElement | null;
          const ctx = canvas?.getContext('2d');
          if (canvas && ctx) {
            const x = Math.max(0, Math.floor(sel.x));
            const y = Math.max(0, Math.floor(sel.y));
            const w = Math.min(currentDoc.width, Math.ceil(sel.x + sel.width)) - x;
            const h = Math.min(currentDoc.height, Math.ceil(sel.y + sel.height)) - y;
            if (w <= 0 || h <= 0) return;

            ctx.save();
            if (sel.path && sel.path.length > 2) {
              ctx.beginPath();
              ctx.moveTo(sel.path[0].x, sel.path[0].y);
              for (let i = 1; i < sel.path.length; i++) {
                ctx.lineTo(sel.path[i].x, sel.path[i].y);
              }
              ctx.closePath();
              ctx.clip();
              ctx.clearRect(x, y, w, h);
            } else {
              ctx.clearRect(x, y, w, h);
            }
            ctx.restore();

            docStore.bumpCanvasRevision();
            const imgData = ctx.getImageData(x, y, w, h);
            void bridge
              .writeLayerPixels(
                x,
                y,
                w,
                h,
                new Uint8Array(imgData.data.buffer),
                currentDoc.active_layer_id,
                'Clear Selection'
              )
              .then(() => useDocumentStore.getState().refreshHistory())
              .catch((err) => toast.error('Clear selection failed', String(err)));
          }
        }
        return;
      }

      // Quick Numeric Opacity Keys (only for painting/fill tools)
      if (PAINT_OPACITY_TOOLS.has(editor.activeTool)) {
        if (e.key >= '1' && e.key <= '9') {
          editor.setBrushSettings({ opacity: Number(e.key) / 10 });
          return;
        } else if (e.key === '0') {
          editor.setBrushSettings({ opacity: 1.0 });
          return;
        }
      }

      // Single-Key Tool & View Shortcuts
      const lower = e.key.toLowerCase();
      if (e.key === '[') editor.decreaseBrushSize(5);
      else if (e.key === ']') editor.increaseBrushSize(5);
      else if (e.key === '{') {
        editor.setBrushSettings({ hardness: Math.max(0, editor.brushSettings.hardness - 0.1) });
      } else if (e.key === '}') {
        editor.setBrushSettings({ hardness: Math.min(1, editor.brushSettings.hardness + 0.1) });
      } else if (lower === 'x') editor.swapColors();
      else if (lower === 'd') {
        editor.setPrimaryColor('#000000');
        editor.setSecondaryColor('#ffffff');
      } else if (lower === 'f' && e.shiftKey) {
        editor.toggleCanvasFlipH();
      } else if (lower === 'v') editor.setActiveTool('move');
      else if (lower === 'c') editor.setActiveTool('crop');
      else if (lower === 'm') editor.setActiveTool('selection');
      else if (lower === 'l') editor.setActiveTool('lasso');
      else if (lower === 'b') editor.setActiveTool('brush');
      else if (lower === 'e') editor.setActiveTool('eraser');
      else if (lower === 'u') editor.setActiveTool('shape');
      else if (lower === 't') editor.setActiveTool('text');
      else if (lower === 'r') editor.setActiveTool(e.shiftKey ? 'blur' : 'smudge');
      else if (lower === 'o') editor.setActiveTool(e.shiftKey ? 'burn' : 'dodge');
      else if (lower === 'g') editor.setActiveTool(e.shiftKey ? 'paint_bucket' : 'gradient');
      else if (lower === 'i') editor.setActiveTool('eyedropper');
      else if (lower === 'h') editor.setActiveTool('hand');
      else if (lower === 'z') editor.setActiveTool('zoom');
    };

    const restoreSpaceTool = () => {
      if (isSpacePressedRef.current) {
        isSpacePressedRef.current = false;
        if (previousToolBeforeSpaceRef.current) {
          useEditorStore.getState().setActiveTool(previousToolBeforeSpaceRef.current);
          previousToolBeforeSpaceRef.current = null;
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') restoreSpaceTool();
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', restoreSpaceTool);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', restoreSpaceTool);
    };
  }, []);
};
