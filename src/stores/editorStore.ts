import { create } from 'zustand';
import {
  ToolType,
  BrushSettings,
  ShapeSettings,
  TextSettings,
  SelectionArea,
  TabletTelemetry,
  TransformState,
} from '@/types';
import { hexToRgba, normalizeHexColor } from '@/utils/color';

export interface TextLayerData {
  text: string;
  x: number;
  y: number;
  fontSize: number;
  fontFamily: string;
  fontWeight: 'normal' | 'bold' | '600' | '800';
  color: string;
  align?: 'left' | 'center' | 'right';
}

export type ThemeMode = 'dark' | 'light' | 'system';
export type PasteboardShade = 'default' | 'dark' | 'light';
export type GradientType = 'linear' | 'radial';

const RECENT_COLORS_KEY = 'cekcok_recent_colors';
const CUSTOM_SWATCHES_KEY = 'cekcok_custom_swatches';
const AUTOSAVE_SEC_KEY = 'cekcok_autosave_sec';
const PASTEBOARD_KEY = 'cekcok_pasteboard_shade';

const loadStoredStringArray = (key: string, fallback: string[]): string[] => {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === 'string')
      : fallback;
  } catch {
    return fallback;
  }
};

const loadStoredNumber = (key: string, fallback: number): number => {
  if (typeof window === 'undefined') return fallback;
  const raw = Number(localStorage.getItem(key));
  return Number.isFinite(raw) && raw > 0 ? raw : fallback;
};

interface EditorState {
  theme: ThemeMode;
  pasteboardShade: PasteboardShade;
  autosaveIntervalSec: number;
  activeTool: ToolType;
  brushSettings: BrushSettings;
  shapeSettings: ShapeSettings;
  textSettings: TextSettings;
  smudgeStrength: number;
  gradientType: GradientType;
  primaryColor: string;
  secondaryColor: string;
  recentColors: string[];
  customSwatches: string[];
  zoom: number;
  pan: { x: number; y: number };
  canvasFlippedH: boolean;
  fitViewTrigger: number;
  cursorPos: { x: number; y: number };
  showGrid: boolean;
  showRulers: boolean;
  activePanel: 'layers' | 'history' | 'color' | 'adjustments' | 'all';
  activeAdjustmentTab: 'brightness' | 'huesat' | 'levels' | 'blur' | 'quick' | null;
  isSidebarCollapsed: boolean;
  isPreferencesOpen: boolean;
  isCommandPaletteOpen: boolean;
  selection: SelectionArea | null;
  activeTextNode: { x: number; y: number; text: string; layerId?: string } | null;
  textLayersData: Record<string, TextLayerData>;
  tabletTelemetry: TabletTelemetry;
  transformState: TransformState | null;
  cropBounds: { x: number; y: number; width: number; height: number } | null;

  bucketTolerance: number;
  bucketContiguous: boolean;

  setTheme: (theme: ThemeMode) => void;
  setPasteboardShade: (shade: PasteboardShade) => void;
  setAutosaveIntervalSec: (seconds: number) => void;
  setBucketTolerance: (tolerance: number) => void;
  setBucketContiguous: (contiguous: boolean) => void;
  setGradientType: (type: GradientType) => void;
  setActiveTool: (tool: ToolType) => void;
  setBrushSettings: (settings: Partial<BrushSettings>) => void;
  setShapeSettings: (settings: Partial<ShapeSettings>) => void;
  setTextSettings: (settings: Partial<TextSettings>) => void;
  setSmudgeStrength: (strength: number) => void;
  increaseBrushSize: (delta?: number) => void;
  decreaseBrushSize: (delta?: number) => void;
  setPrimaryColor: (hex: string) => void;
  setSecondaryColor: (hex: string) => void;
  swapColors: () => void;
  addCustomSwatch: (hex: string) => void;
  removeCustomSwatch: (hex: string) => void;
  setZoom: (zoom: number | ((prev: number) => number)) => void;
  setPan: (
    pan: { x: number; y: number } | ((prev: { x: number; y: number }) => { x: number; y: number })
  ) => void;
  toggleCanvasFlipH: () => void;
  requestFitView: () => void;
  setCursorPos: (pos: { x: number; y: number }) => void;
  setShowGrid: (show: boolean) => void;
  setShowRulers: (show: boolean) => void;
  setIsSidebarCollapsed: (collapsed: boolean) => void;
  setIsPreferencesOpen: (open: boolean) => void;
  setIsCommandPaletteOpen: (open: boolean) => void;
  setActivePanel: (panel: 'layers' | 'history' | 'color' | 'adjustments' | 'all') => void;
  setActiveAdjustmentTab: (
    tab: 'brightness' | 'huesat' | 'levels' | 'blur' | 'quick' | null
  ) => void;
  setSelection: (selection: SelectionArea | null) => void;
  setActiveTextNode: (
    node: { x: number; y: number; text: string; layerId?: string } | null
  ) => void;
  setTextLayerData: (layerId: string, data: TextLayerData) => void;
  removeTextLayerData: (layerId: string) => void;
  setTabletTelemetry: (telemetry: Partial<TabletTelemetry>) => void;
  setTransformState: (transform: TransformState | null) => void;
  setCropBounds: (bounds: { x: number; y: number; width: number; height: number } | null) => void;
  resetView: () => void;
}

export const useEditorStore = create<EditorState>((set) => ({
  theme:
    typeof window !== 'undefined'
      ? (localStorage.getItem('cekcok_theme') as ThemeMode) || 'dark'
      : 'dark',
  pasteboardShade:
    typeof window !== 'undefined'
      ? (localStorage.getItem(PASTEBOARD_KEY) as PasteboardShade) || 'default'
      : 'default',
  autosaveIntervalSec: loadStoredNumber(AUTOSAVE_SEC_KEY, 45),
  activeTool: 'brush',
  brushSettings: {
    type: 'round_soft',
    size: 28,
    hardness: 0.8,
    opacity: 1.0,
    flow: 1.0,
    spacing: 0.15,
    color: [10, 132, 255, 255],
    angle: 45,
    grain: 0.5,
    scatter: 0.5,
    pressureSize: true,
    pressureOpacity: true,
    pressureFlow: false,
    smoothing: 0.15,
    pressureCurve: 'linear',
    minPressureSize: 0.08,
  },
  shapeSettings: {
    type: 'rectangle',
    fill: true,
    stroke: true,
    strokeWidth: 4,
    radius: 8,
  },
  textSettings: {
    fontFamily: '-apple-system, BlinkMacSystemFont, sans-serif',
    fontSize: 36,
    fontWeight: 'normal',
    align: 'left',
  },
  smudgeStrength: 0.5,
  gradientType: 'linear',
  primaryColor: '#0a84ff',
  secondaryColor: '#ffffff',
  recentColors: loadStoredStringArray(RECENT_COLORS_KEY, ['#0a84ff', '#ffffff', '#000000']),
  customSwatches: loadStoredStringArray(CUSTOM_SWATCHES_KEY, []),
  zoom: 1.0,
  pan: { x: 0, y: 0 },
  canvasFlippedH: false,
  fitViewTrigger: 0,
  cursorPos: { x: 0, y: 0 },
  showGrid: false,
  showRulers: true,
  isSidebarCollapsed: false,
  isPreferencesOpen: false,
  isCommandPaletteOpen: false,
  activePanel: 'all',
  activeAdjustmentTab: null,
  selection: null,
  activeTextNode: null,
  textLayersData: {},
  tabletTelemetry: {
    isStylus: false,
    pointerType: 'none',
    pressure: 0,
    tiltX: 0,
    tiltY: 0,
    isEraser: false,
  },
  transformState: null,
  cropBounds: null,
  bucketTolerance: 32,
  bucketContiguous: true,

  setTheme: (theme) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('cekcok_theme', theme);
    }
    set({ theme });
  },
  setPasteboardShade: (pasteboardShade) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem(PASTEBOARD_KEY, pasteboardShade);
    }
    set({ pasteboardShade });
  },
  setAutosaveIntervalSec: (seconds) => {
    const clamped = Math.max(15, Math.min(600, Math.round(seconds)));
    if (typeof window !== 'undefined') {
      localStorage.setItem(AUTOSAVE_SEC_KEY, String(clamped));
    }
    set({ autosaveIntervalSec: clamped });
  },
  setBucketTolerance: (bucketTolerance) =>
    set({ bucketTolerance: Math.max(0, Math.min(255, bucketTolerance)) }),
  setBucketContiguous: (bucketContiguous) => set({ bucketContiguous }),
  setGradientType: (gradientType) => set({ gradientType }),

  setActiveTool: (activeTool) =>
    set((state) => ({
      activeTool,
      activeTextNode: activeTool === 'text' ? state.activeTextNode : null,
      cropBounds: activeTool === 'crop' ? state.cropBounds : null,
    })),
  setBrushSettings: (settings) =>
    set((state) => ({
      brushSettings: { ...state.brushSettings, ...settings },
    })),
  setShapeSettings: (settings) =>
    set((state) => ({
      shapeSettings: { ...state.shapeSettings, ...settings },
    })),
  setTextSettings: (settings) =>
    set((state) => ({
      textSettings: { ...state.textSettings, ...settings },
    })),
  setSmudgeStrength: (smudgeStrength) => set({ smudgeStrength }),
  increaseBrushSize: (delta = 5) =>
    set((state) => ({
      brushSettings: {
        ...state.brushSettings,
        size: Math.min(500, state.brushSettings.size + delta),
      },
    })),
  decreaseBrushSize: (delta = 5) =>
    set((state) => ({
      brushSettings: {
        ...state.brushSettings,
        size: Math.max(1, state.brushSettings.size - delta),
      },
    })),
  setPrimaryColor: (rawHex) =>
    set((state) => {
      const normalized = normalizeHexColor(rawHex);
      if (!normalized) return state;
      const nextRecent = [
        normalized,
        ...state.recentColors.filter((c) => c.toLowerCase() !== normalized),
      ].slice(0, 10);
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem(RECENT_COLORS_KEY, JSON.stringify(nextRecent));
        } catch {
          // ignore quota error
        }
      }
      return {
        primaryColor: normalized,
        recentColors: nextRecent,
        brushSettings: {
          ...state.brushSettings,
          color: hexToRgba(normalized, Math.round(state.brushSettings.opacity * 255)),
        },
      };
    }),
  setSecondaryColor: (rawHex) =>
    set((state) => {
      const normalized = normalizeHexColor(rawHex);
      if (!normalized) return state;
      return { secondaryColor: normalized };
    }),
  swapColors: () =>
    set((state) => {
      const nextPrimary = state.secondaryColor;
      const nextSecondary = state.primaryColor;
      return {
        primaryColor: nextPrimary,
        secondaryColor: nextSecondary,
        brushSettings: {
          ...state.brushSettings,
          color: hexToRgba(nextPrimary, Math.round(state.brushSettings.opacity * 255)),
        },
      };
    }),
  addCustomSwatch: (rawHex) =>
    set((state) => {
      const normalized = normalizeHexColor(rawHex);
      if (!normalized) return state;
      if (state.customSwatches.includes(normalized)) return state;
      const next = [normalized, ...state.customSwatches].slice(0, 24);
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem(CUSTOM_SWATCHES_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
      }
      return { customSwatches: next };
    }),
  removeCustomSwatch: (hex) =>
    set((state) => {
      const next = state.customSwatches.filter((c) => c.toLowerCase() !== hex.toLowerCase());
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem(CUSTOM_SWATCHES_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
      }
      return { customSwatches: next };
    }),
  setZoom: (zoom) =>
    set((state) => ({
      zoom:
        typeof zoom === 'function'
          ? Math.min(32, Math.max(0.05, zoom(state.zoom)))
          : Math.min(32, Math.max(0.05, zoom)),
    })),
  setPan: (pan) =>
    set((state) => ({
      pan: typeof pan === 'function' ? pan(state.pan) : pan,
    })),
  toggleCanvasFlipH: () => set((state) => ({ canvasFlippedH: !state.canvasFlippedH })),
  requestFitView: () => set((state) => ({ fitViewTrigger: state.fitViewTrigger + 1 })),
  setCursorPos: (cursorPos) =>
    set((state) =>
      state.cursorPos.x === cursorPos.x && state.cursorPos.y === cursorPos.y ? state : { cursorPos }
    ),
  setShowGrid: (showGrid) => set({ showGrid }),
  setShowRulers: (showRulers) => set({ showRulers }),
  setIsSidebarCollapsed: (isSidebarCollapsed) => set({ isSidebarCollapsed }),
  setIsPreferencesOpen: (isPreferencesOpen) => set({ isPreferencesOpen }),
  setIsCommandPaletteOpen: (isCommandPaletteOpen) => set({ isCommandPaletteOpen }),
  setActivePanel: (activePanel) => set({ activePanel, isSidebarCollapsed: false }),
  setActiveAdjustmentTab: (activeAdjustmentTab) =>
    set({
      activeAdjustmentTab,
      isSidebarCollapsed: false,
      activePanel: 'all',
    }),
  setSelection: (selection) => set({ selection }),
  setActiveTextNode: (activeTextNode) => set({ activeTextNode }),
  setTextLayerData: (layerId, data) =>
    set((state) => ({
      textLayersData: { ...state.textLayersData, [layerId]: data },
    })),
  removeTextLayerData: (layerId) =>
    set((state) => {
      const next = { ...state.textLayersData };
      delete next[layerId];
      return { textLayersData: next };
    }),
  setTabletTelemetry: (telemetry) =>
    set((state) => {
      const curr = state.tabletTelemetry;
      if (
        (telemetry.pointerType === undefined || telemetry.pointerType === curr.pointerType) &&
        (telemetry.pressure === undefined ||
          Math.abs(telemetry.pressure - curr.pressure) < 0.005) &&
        (telemetry.tiltX === undefined || telemetry.tiltX === curr.tiltX) &&
        (telemetry.tiltY === undefined || telemetry.tiltY === curr.tiltY) &&
        (telemetry.isStylus === undefined || telemetry.isStylus === curr.isStylus) &&
        (telemetry.isEraser === undefined || telemetry.isEraser === curr.isEraser)
      ) {
        return state;
      }
      return {
        tabletTelemetry: { ...curr, ...telemetry },
      };
    }),
  setTransformState: (transformState) => set({ transformState }),
  setCropBounds: (cropBounds) => set({ cropBounds }),
  resetView: () => set({ zoom: 1.0, pan: { x: 0, y: 0 }, canvasFlippedH: false }),
}));
