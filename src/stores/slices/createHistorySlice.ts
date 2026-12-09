import { StoreSlice, HistorySlice } from './types';
import * as bridge from '@/services/tauriBridge';
import { useEditorStore } from '../editorStore';
import { SelectionArea } from '@/types';

const MAX_SELECTION_HISTORY = 120;
const selectionHistoryMap = new Map<string, SelectionArea | null>();
let historyOpQueue: Promise<void> = Promise.resolve();

const cloneSelection = (selection: SelectionArea | null): SelectionArea | null => {
  if (!selection) return null;
  return {
    ...selection,
    path: selection.path ? selection.path.map((pt) => ({ ...pt })) : undefined,
  };
};

const rememberSelection = (historyId: string, selection: SelectionArea | null) => {
  if (selectionHistoryMap.size >= MAX_SELECTION_HISTORY) {
    const oldestKey = selectionHistoryMap.keys().next().value;
    if (oldestKey !== undefined) selectionHistoryMap.delete(oldestKey);
  }
  selectionHistoryMap.set(historyId, cloneSelection(selection));
};

const enqueueHistoryOp = (task: () => Promise<void>): Promise<void> => {
  const next = historyOpQueue.then(task, task);
  historyOpQueue = next.catch(() => {});
  return next;
};

export const createHistorySlice: StoreSlice<HistorySlice> = (set, get) => ({
  recordHistorySelection: (historyId: string, selection: SelectionArea | null) => {
    rememberSelection(historyId, selection);
  },
  pushCanvasSnapshot: (description: string) => {
    void description;
    set({ isDirty: true });
  },
  triggerUndo: async () =>
    enqueueHistoryOp(async () => {
      try {
        const result = await bridge.undoWithLayers();
        const activeEntry = result.history[result.historyIndex];
        if (activeEntry && selectionHistoryMap.has(activeEntry.id)) {
          useEditorStore
            .getState()
            .setSelection(cloneSelection(selectionHistoryMap.get(activeEntry.id) ?? null));
        }
        set((state) => {
          const merged = state.pendingLayerPixels
            ? new Map([...state.pendingLayerPixels, ...result.layerPixels])
            : result.layerPixels;
          return {
            doc: result.doc,
            history: result.history,
            historyIndex: result.historyIndex,
            canvasRevision: state.canvasRevision + 1,
            rustSyncRevision: state.rustSyncRevision + 1,
            pendingLayerPixels: merged,
            isDirty: true,
          };
        });
      } catch (err) {
        set({ error: String(err) });
      }
    }),
  triggerRedo: async () =>
    enqueueHistoryOp(async () => {
      try {
        const result = await bridge.redoWithLayers();
        const activeEntry = result.history[result.historyIndex];
        if (activeEntry && selectionHistoryMap.has(activeEntry.id)) {
          useEditorStore
            .getState()
            .setSelection(cloneSelection(selectionHistoryMap.get(activeEntry.id) ?? null));
        }
        set((state) => {
          const merged = state.pendingLayerPixels
            ? new Map([...state.pendingLayerPixels, ...result.layerPixels])
            : result.layerPixels;
          return {
            doc: result.doc,
            history: result.history,
            historyIndex: result.historyIndex,
            canvasRevision: state.canvasRevision + 1,
            rustSyncRevision: state.rustSyncRevision + 1,
            pendingLayerPixels: merged,
            isDirty: true,
          };
        });
      } catch (err) {
        set({ error: String(err) });
      }
    }),
  jumpToHistoryIndex: async (index: number) =>
    enqueueHistoryOp(async () => {
      const { historyIndex } = get();
      if (index === historyIndex) return;
      const stepFn = index < historyIndex ? bridge.undoWithLayers : bridge.redoWithLayers;
      const steps = Math.abs(index - historyIndex);
      const accumulatedPixels = new Map<string, Uint8ClampedArray>(
        get().pendingLayerPixels ?? undefined
      );
      let latestResult: bridge.UndoRedoWithLayersResult | null = null;
      try {
        for (let step = 0; step < steps; step += 1) {
          latestResult = await stepFn();
          for (const [layerId, pixels] of latestResult.layerPixels) {
            accumulatedPixels.set(layerId, pixels);
          }
        }
        if (!latestResult) return;
        const activeEntry = latestResult.history[latestResult.historyIndex];
        if (activeEntry && selectionHistoryMap.has(activeEntry.id)) {
          useEditorStore
            .getState()
            .setSelection(cloneSelection(selectionHistoryMap.get(activeEntry.id) ?? null));
        }
        const finalResult = latestResult;
        set((state) => ({
          doc: finalResult.doc,
          history: finalResult.history,
          historyIndex: finalResult.historyIndex,
          canvasRevision: state.canvasRevision + 1,
          rustSyncRevision: state.rustSyncRevision + 1,
          pendingLayerPixels: accumulatedPixels,
          isDirty: true,
        }));
      } catch (err) {
        set({ error: String(err) });
      }
    }),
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
