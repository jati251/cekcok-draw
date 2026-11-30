import { useState, useRef, useCallback, useEffect } from 'react';
import { useDocumentStore } from '@/stores/documentStore';
import { useShallow } from 'zustand/react/shallow';
import { toast } from '@/stores/toastStore';
import * as filters from '@/features/adjustments/utils/filters';
import { persistCanvas } from '@/features/canvas/utils/persistCanvas';

export type AdjustmentTab = 'brightness' | 'huesat' | 'levels' | 'blur' | 'quick';

export interface LivePreviewParams {
  b?: number;
  c?: number;
  h?: number;
  s?: number;
  l?: number;
  r?: number;
  inBlack?: number;
  inGamma?: number;
  inWhite?: number;
  outBlack?: number;
  outWhite?: number;
}

export const useAdjustmentsState = (currentTab: AdjustmentTab) => {
  const { doc, bumpCanvasRevision, pushCanvasSnapshot } = useDocumentStore(
    useShallow((s) => ({
      doc: s.doc,
      bumpCanvasRevision: s.bumpCanvasRevision,
      pushCanvasSnapshot: s.pushCanvasSnapshot,
    }))
  );

  const [brightness, setBrightness] = useState(0);
  const [contrast, setContrast] = useState(0);
  const [hue, setHue] = useState(0);
  const [saturation, setSaturation] = useState(0);
  const [lightness, setLightness] = useState(0);
  const [blurRadius, setBlurRadius] = useState(4);

  const [inBlack, setInBlack] = useState(0);
  const [inGamma, setInGamma] = useState(1.0);
  const [inWhite, setInWhite] = useState(255);
  const [outBlack, setOutBlack] = useState(0);
  const [outWhite, setOutWhite] = useState(255);

  const baselineDataRef = useRef<ImageData | null>(null);
  const activeLayerRef = useRef<string | null>(null);
  const rafRef = useRef<number | null>(null);

  const resetSliders = useCallback(() => {
    setBrightness(0);
    setContrast(0);
    setHue(0);
    setSaturation(0);
    setLightness(0);
    setBlurRadius(4);
    setInBlack(0);
    setInGamma(1.0);
    setInWhite(255);
    setOutBlack(0);
    setOutWhite(255);
  }, []);

  const restoreBaselinePixels = useCallback(
    (layerId: string | null) => {
      if (!layerId || !baselineDataRef.current) return;
      const canvas = document.getElementById(`layer-canvas-${layerId}`) as HTMLCanvasElement | null;
      const ctx = canvas?.getContext('2d');
      if (ctx) {
        ctx.putImageData(baselineDataRef.current, 0, 0);
        bumpCanvasRevision();
      }
      baselineDataRef.current = null;
    },
    [bumpCanvasRevision]
  );

  const captureBaseline = useCallback(() => {
    if (!doc?.active_layer_id) return null;
    const canvas = document.getElementById(
      `layer-canvas-${doc.active_layer_id}`
    ) as HTMLCanvasElement | null;
    if (!canvas || canvas.width === 0 || canvas.height === 0) return null;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    try {
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
      baselineDataRef.current = data;
      activeLayerRef.current = doc.active_layer_id;
      return data;
    } catch {
      return null;
    }
  }, [doc]);

  // Restore uncommitted preview when switching active layers or unmounting
  useEffect(() => {
    const prevLayerId = activeLayerRef.current;
    if (prevLayerId && prevLayerId !== doc?.active_layer_id) {
      restoreBaselinePixels(prevLayerId);
      resetSliders();
    }
    activeLayerRef.current = doc?.active_layer_id || null;
  }, [doc?.active_layer_id, resetSliders, restoreBaselinePixels]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      restoreBaselinePixels(activeLayerRef.current);
    };
  }, [restoreBaselinePixels]);

  const runLivePreview = useCallback(
    (tab: AdjustmentTab, params?: LivePreviewParams) => {
      if (!doc?.active_layer_id) return;
      const layer = doc.layers.find((l) => l.id === doc.active_layer_id);
      if (layer?.locked) return;

      const canvas = document.getElementById(
        `layer-canvas-${doc.active_layer_id}`
      ) as HTMLCanvasElement | null;
      const ctx = canvas?.getContext('2d');
      if (!canvas || !ctx) return;

      let base = baselineDataRef.current;
      if (!base) {
        base = captureBaseline();
        if (!base) return;
      }

      ctx.putImageData(base, 0, 0);

      const bVal = params?.b ?? brightness;
      const cVal = params?.c ?? contrast;
      const hVal = params?.h ?? hue;
      const sVal = params?.s ?? saturation;
      const lVal = params?.l ?? lightness;
      const rVal = params?.r ?? blurRadius;
      const ibVal = params?.inBlack ?? inBlack;
      const igVal = params?.inGamma ?? inGamma;
      const iwVal = params?.inWhite ?? inWhite;
      const obVal = params?.outBlack ?? outBlack;
      const owVal = params?.outWhite ?? outWhite;

      switch (tab) {
        case 'brightness':
          if (bVal !== 0 || cVal !== 0) {
            filters.applyBrightnessContrast(ctx, doc.width, doc.height, bVal, cVal);
          }
          break;
        case 'huesat':
          if (hVal !== 0 || sVal !== 0 || lVal !== 0) {
            filters.applyHueSaturation(ctx, doc.width, doc.height, hVal, sVal, lVal);
          }
          break;
        case 'blur':
          if (rVal > 0) {
            filters.applyGaussianBlur(ctx, doc.width, doc.height, rVal);
          }
          break;
        case 'levels':
          filters.applyLevels(ctx, doc.width, doc.height, ibVal, igVal, iwVal, obVal, owVal);
          break;
        default:
          break;
      }

      bumpCanvasRevision();
    },
    [
      blurRadius,
      brightness,
      bumpCanvasRevision,
      captureBaseline,
      contrast,
      doc,
      hue,
      inBlack,
      inGamma,
      inWhite,
      lightness,
      outBlack,
      outWhite,
      saturation,
    ]
  );

  // Throttle interactive slider drags to 1 frame per rAF
  const applyLivePreview = useCallback(
    (tab: AdjustmentTab, params?: LivePreviewParams) => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        runLivePreview(tab, params);
      });
    },
    [runLivePreview]
  );

  const handleApplyCommit = async () => {
    if (!doc?.active_layer_id) return;
    const layer = doc.layers.find((l) => l.id === doc.active_layer_id);
    if (layer?.locked) {
      toast.warning('Layer Locked', 'Unlock the layer before applying adjustments.');
      return;
    }

    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    const canvas = document.getElementById(
      `layer-canvas-${doc.active_layer_id}`
    ) as HTMLCanvasElement | null;
    if (!canvas) return;

    runLivePreview(currentTab);
    pushCanvasSnapshot(`${currentTab} adjustment`);
    await persistCanvas(canvas, doc, doc.active_layer_id, `${currentTab} adjustment`);

    baselineDataRef.current = null;
    resetSliders();
  };

  const handleReset = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    restoreBaselinePixels(doc?.active_layer_id || null);
    resetSliders();
  };

  const handleQuickFilter = async (type: 'invert' | 'desaturate') => {
    if (!doc?.active_layer_id) return;
    const layer = doc.layers.find((l) => l.id === doc.active_layer_id);
    if (layer?.locked) {
      toast.warning('Layer Locked', 'Unlock the layer before applying filters.');
      return;
    }

    const canvas = document.getElementById(
      `layer-canvas-${doc.active_layer_id}`
    ) as HTMLCanvasElement | null;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    pushCanvasSnapshot(type === 'invert' ? 'Invert Colors' : 'Desaturate');
    if (type === 'invert') filters.applyInvert(ctx, doc.width, doc.height);
    else filters.applyDesaturate(ctx, doc.width, doc.height);
    bumpCanvasRevision();

    await persistCanvas(
      canvas,
      doc,
      doc.active_layer_id,
      type === 'invert' ? 'Invert Colors' : 'Desaturate'
    );
    baselineDataRef.current = null;
  };

  const handleAutoLevels = () => {
    if (!doc?.active_layer_id) return;
    const layer = doc.layers.find((l) => l.id === doc.active_layer_id);
    if (layer?.locked) {
      toast.warning('Layer Locked', 'Unlock the layer before applying Auto Tone.');
      return;
    }
    const canvas = document.getElementById(
      `layer-canvas-${doc.active_layer_id}`
    ) as HTMLCanvasElement | null;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const hist = filters.computeHistogram(ctx, doc.width, doc.height);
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

    setInBlack(autoBlack);
    setInWhite(autoWhite);
    setInGamma(1.0);
    runLivePreview('levels', { inBlack: autoBlack, inWhite: autoWhite, inGamma: 1.0 });
  };

  return {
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
  };
};
