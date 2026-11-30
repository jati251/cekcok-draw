import { StoreSlice, HistorySlice } from './types';
import * as bridge from '@/services/tauriBridge';
import { useEditorStore } from '../editorStore';
import { SelectionArea } from '@/types';

const MAX_SELECTION_HISTORY = 120;
const selectionHistoryMap = new Map<string, SelectionArea | null>();

const rememberSelection = (historyId: string, selection: SelectionArea | null) => {
  if (selectionHistoryMap.size >= MAX_SELECTION_HISTORY) {
    const oldestKey = selectionHistoryMap.keys().next().value;
    if (oldestKey !== undefined) selectionHistoryMap.delete(oldestKey);
  }
  selectionHistoryMap.set(historyId, selection ? { ...selection } : null);
};

export const createHistorySlice: StoreSlice<HistorySlice> = (set, get) => ({
  recordHistorySelection: (historyId: string, selection: SelectionArea | null) => {
    rememberSelection(historyId, selection);
  },
  pushCanvasSnapshot: (description: string) => {
    void description;
    set({ isDirty: true });
  },
  triggerUndo: async () => {
    try {
      const result = await bridge.undoWithLayers();
      const activeEntry = result.history[result.historyIndex];
      if (activeEntry && selectionHistoryMap.has(activeEntry.id)) {
        const saved = selectionHistoryMap.get(activeEntry.id) ?? null;
        useEditorStore.getState().setSelection(saved ? { ...saved } : null);
      }
      set({
        doc: result.doc,
        history: result.history,
        historyIndex: result.historyIndex,
        canvasRevision: get().canvasRevision + 1,
        rustSyncRevision: get().rustSyncRevision + 1,
        pendingLayerPixels: result.layerPixels,
        isDirty: true,
      });
    } catch (err) {
      set({ error: String(err) });
    }
  },
  triggerRedo: async () => {
    try {
      const result = await bridge.redoWithLayers();
      const activeEntry = result.history[result.historyIndex];
      if (activeEntry && selectionHistoryMap.has(activeEntry.id)) {
        const saved = selectionHistoryMap.get(activeEntry.id) ?? null;
        useEditorStore.getState().setSelection(saved ? { ...saved } : null);
      }
      set({
        doc: result.doc,
        history: result.history,
        historyIndex: result.historyIndex,
        canvasRevision: get().canvasRevision + 1,
        rustSyncRevision: get().rustSyncRevision + 1,
        pendingLayerPixels: result.layerPixels,
        isDirty: true,
      });
    } catch (err) {
      set({ error: String(err) });
    }
  },
  jumpToHistoryIndex: async (index: number) => {
    const { historyIndex } = get();
    if (index === historyIndex) return;
    const action = index < historyIndex ? get().triggerUndo : get().triggerRedo;
    for (let step = Math.abs(index - historyIndex); step > 0; step -= 1) {
      await action();
    }
  },
  refreshHistory: async () => {
    try {
      const history = await bridge.getHistory();
      const currentSelection = useEditorStore.getState().selection;
      if (history.length > 0) {
        const lastEntry = history[history.length - 1];
        rememberSelection(lastEntry.id, currentSelection);
      }
      set({ history, historyIndex: Math.max(0, history.length - 1), isDirty: true });
    } catch (err) {
      set({ error: String(err) });
    }
  },
});
