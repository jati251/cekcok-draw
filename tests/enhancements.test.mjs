import { describe, expect, it } from 'vitest';
import { createCanvas } from '@napi-rs/canvas';
import { normalizeHexColor } from '../src/utils/color';
import { computeTransformDrag } from '../src/features/canvas/utils/transformMath';
import { DEFAULT_WARP_CORNERS } from '../src/features/canvas/utils/transformUtils';
import {
  applyGaussianBlur,
  applyBrightnessContrast,
} from '../src/features/adjustments/utils/filters';
import { computeFitZoom } from '../src/features/canvas/hooks/useCanvasViewport';
import { createDocument } from '../src/services/api/documentApi';
import { writeLayerPixels } from '../src/services/api/layerApi';
import { undoWithLayers, redoWithLayers } from '../src/services/api/historyApi';

describe('color normalization', () => {
  it('normalizes 3-digit and 6-digit hex codes and rejects invalid inputs', () => {
    expect(normalizeHexColor('#f0A')).toBe('#ff00aa');
    expect(normalizeHexColor('0a84ff')).toBe('#0a84ff');
    expect(normalizeHexColor('#12')).toBeNull();
    expect(normalizeHexColor('#zzzzzz')).toBeNull();
  });
});

describe('transform drag math', () => {
  const baseState = {
    layerId: 'layer-1',
    isSelection: false,
    mode: 'free',
    x: 100,
    y: 100,
    width: 200,
    height: 100,
    rotation: 0,
    skewX: 0,
    skewY: 0,
    warpCorners: { ...DEFAULT_WARP_CORNERS },
  };

  it('rotates around the true screen center using viewportRect offset', () => {
    // Viewport starts at (300, 200), zoom = 1 => layer center is at screen (500, 350).
    // Pointer directly to the right at (600, 350) => 90 degrees clockwise from top stalk.
    const rotated = computeTransformDrag({
      dragMode: 'rotate',
      init: baseState,
      current: baseState,
      clientX: 600,
      clientY: 350,
      startClientX: 500,
      startClientY: 280,
      zoom: 1,
      viewportRect: { left: 300, top: 200 },
      keepAspect: true,
      shiftKey: false,
      ctrlOrMetaKey: false,
    });
    expect(rotated.rotation).toBe(90);
  });

  it('keeps bottom-right corner anchored when aspect-scaling from top-left (nw)', () => {
    const scaled = computeTransformDrag({
      dragMode: 'nw',
      init: baseState,
      current: baseState,
      clientX: 150,
      clientY: 120,
      startClientX: 100,
      startClientY: 100,
      zoom: 1,
      viewportRect: { left: 0, top: 0 },
      keepAspect: true,
      shiftKey: false,
      ctrlOrMetaKey: false,
    });
    // Bottom edge must remain at init.y + init.height = 200
    expect(scaled.y + scaled.height).toBe(200);
    // Right edge must remain at init.x + init.width = 300
    expect(scaled.x + scaled.width).toBe(300);
    expect(scaled.width / scaled.height).toBeCloseTo(2, 1);
  });
});

describe('filter robustness and performance', () => {
  it('clamps large Gaussian blur radius on tiny canvases without NaN corruption', () => {
    const canvas = createCanvas(4, 4);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = 'rgba(200, 100, 50, 1)';
    ctx.fillRect(0, 0, 4, 4);
    applyGaussianBlur(ctx, 4, 4, 50);
    const data = ctx.getImageData(0, 0, 4, 4).data;
    expect(data[0]).toBeGreaterThan(0);
    expect(data[3]).toBe(255);
  });

  it('applies LUT brightness/contrast and preserves transparent pixels', () => {
    const canvas = createCanvas(2, 1);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = 'rgba(100, 100, 100, 1)';
    ctx.fillRect(0, 0, 1, 1);
    applyBrightnessContrast(ctx, 2, 1, 20, 0);
    const data = ctx.getImageData(0, 0, 2, 1).data;
    expect(data[0]).toBeGreaterThan(100);
    expect(data[7]).toBe(0);
  });
});

describe('viewport fit calculation and history redo visibility', () => {
  it('computes accurate fit-to-screen zoom', () => {
    const z = computeFitZoom(1000, 600, 2000, 1000, 50);
    expect(z).toBeCloseTo(0.45, 2);
  });

  it('exposes future redo entries and tracks historyIndex across undo/redo', async () => {
    const doc = await createDocument('HistTest', 4, 4);
    await writeLayerPixels(
      0,
      0,
      1,
      1,
      new Uint8Array([255, 0, 0, 255]),
      doc.active_layer_id,
      'Dot'
    );
    const undone = await undoWithLayers();
    expect(undone.history.length).toBeGreaterThan(undone.historyIndex + 1);
    expect(undone.history[undone.historyIndex + 1].description).toBe('Dot');
    const redone = await redoWithLayers();
    expect(redone.historyIndex).toBe(redone.history.length - 1);
  });
});
