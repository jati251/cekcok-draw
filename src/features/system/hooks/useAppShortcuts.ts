import { useDocumentStore } from '@/stores/documentStore';
import { toast } from '@/stores/toastStore';
import * as bridge from '@/services/tauriBridge';
import {
  applyInvert,
  applyDesaturate,
  computeHistogram,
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
  const imgData = ctx.getImageData(0, 0, currentDoc.width, currentDoc.height);
  void bridge
    .writeLayerPixels(
      0,
      0,
      currentDoc.width,
      currentDoc.height,
      new Uint8Array(imgData.data.buffer),
      currentDoc.active_layer_id,
      label
    )
    .then(() => useDocumentStore.getState().refreshHistory())
    .catch((err) => toast.error(`${label} failed`, String(err)));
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
      const hist = computeHistogram(ctx, width, height);
      let autoBlack = 0;
      let autoWhite = 255;
      for (let i = 0; i < 256; i++) {
        if (hist[i] > 10) {
          autoBlack = i;
          break;
        }
      }
      for (let i = 255; i >= 0; i--) {
        if (hist[i] > 10) {
          autoWhite = i;
          break;
        }
      }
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
