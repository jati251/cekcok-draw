import { useDocumentStore } from '@/stores/documentStore';
import { toast } from '@/stores/toastStore';
import { persistCanvas } from '@/features/canvas/utils/persistCanvas';
import {
  applyInvert,
  applyDesaturate,
  computeHistogram,
  computeAutoLevelsBounds,
  applyLevels,
} from '@/features/adjustments/utils/filters';
import { useKeyboardShortcuts } from './useKeyboardShortcuts';
import { useNativeMenuActions } from './useNativeMenuActions';

interface ShortcutActions {
  onOpenNewDoc: () => void;
  onOpenOpenFile?: () => void;
  onOpenCanvasSize?: () => void;
  onOpenExport: () => void;
  onOpenHueSaturation: () => void;
  onOpenUpdateModal?: () => void;
  onOpenHelpModal?: () => void;
}

const runQuickLayerOp = (
  label: string,
  op: (ctx: CanvasRenderingContext2D, width: number, height: number) => void
) => {
  const store = useDocumentStore.getState();
  const currentDoc = store.doc;
  if (!currentDoc?.active_layer_id) return;
  const activeLayer = currentDoc.layers.find((l) => l.id === currentDoc.active_layer_id);
  if (activeLayer?.locked) {
    toast.warning('Layer Locked', `Unlock '${activeLayer.name}' to apply ${label}.`);
    return;
  }

  const canvas = document.getElementById(
    `layer-canvas-${currentDoc.active_layer_id}`
  ) as HTMLCanvasElement | null;
  const ctx = canvas?.getContext('2d');
  if (!canvas || !ctx) return;

  store.pushCanvasSnapshot(label);
  op(ctx, currentDoc.width, currentDoc.height);
  store.bumpCanvasRevision();
  void persistCanvas(canvas, currentDoc, currentDoc.active_layer_id, label);
};

export const useAppShortcuts = ({
  onOpenNewDoc,
  onOpenOpenFile,
  onOpenCanvasSize,
  onOpenExport,
  onOpenHueSaturation,
  onOpenUpdateModal,
  onOpenHelpModal,
}: ShortcutActions) => {
  const handleInvert = () => runQuickLayerOp('Invert Colors', applyInvert);
  const handleDesaturate = () => runQuickLayerOp('Desaturate', applyDesaturate);
  const handleAutoTone = () =>
    runQuickLayerOp('Auto Tone (Levels)', (ctx, width, height) => {
      const { autoBlack, autoWhite } = computeAutoLevelsBounds(
        computeHistogram(ctx, width, height)
      );
      applyLevels(ctx, width, height, autoBlack, 1.0, autoWhite, 0, 255);
    });

  useKeyboardShortcuts({
    onOpenNewDoc,
    onOpenOpenFile,
    onOpenCanvasSize,
    onOpenExport,
    onOpenHueSaturation,
    onOpenHelpModal,
    handleInvert,
    handleDesaturate,
  });

  useNativeMenuActions({
    onOpenNewDoc,
    onOpenOpenFile,
    onOpenCanvasSize,
    onOpenExport,
    onOpenHueSaturation,
    onOpenUpdateModal,
    onOpenHelpModal,
    handleInvert,
    handleDesaturate,
    handleAutoTone,
  });
};
