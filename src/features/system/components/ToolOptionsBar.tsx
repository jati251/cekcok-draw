import React from 'react';
import { useEditorStore } from '@/stores/editorStore';
import { useShallow } from 'zustand/react/shallow';
import {
  Grid,
  Compass,
  Save,
  SlidersHorizontal,
  FlipHorizontal2,
  Command,
  Download,
  HelpCircle,
} from 'lucide-react';
import { useDocumentStore } from '@/stores/documentStore';
import { saveProjectFile } from '@/features/document/utils/project';
import { TOOLS } from '@/config/tools';
import { BrushOptions, BrushSecondaryOptions } from '@/features/tools/components/BrushOptions';
import {
  EraserOptions,
  SmudgeOptions,
  ToneToolOptions,
  GradientOptions,
  SelectionToolOptions,
  BucketOptions,
} from '@/features/tools/components/MiscToolOptions';
import { ShapeOptions } from '@/features/tools/components/ShapeOptions';
import { TextOptions } from '@/features/tools/components/TextOptions';
import { Tooltip } from '@/components/ui/Tooltip';
import { ToolIcon } from '@/components/ui/ToolIcon';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { isTauriEnvironment } from '@/services/tauriBridge';

interface Props {
  onOpenHelp?: () => void;
  onOpenExport?: () => void;
}

export const ToolOptionsBar: React.FC<Props> = ({ onOpenHelp, onOpenExport }) => {
  const {
    activeTool,
    setActiveTool,
    brushSettings,
    setBrushSettings,
    shapeSettings,
    setShapeSettings,
    textSettings,
    setTextSettings,
    smudgeStrength,
    setSmudgeStrength,
    gradientType,
    setGradientType,
    showGrid,
    setShowGrid,
    showRulers,
    setShowRulers,
    canvasFlippedH,
    toggleCanvasFlipH,
    setIsCommandPaletteOpen,
    bucketTolerance,
    setBucketTolerance,
    bucketContiguous,
    setBucketContiguous,
  } = useEditorStore(
    useShallow((s) => ({
      activeTool: s.activeTool,
      setActiveTool: s.setActiveTool,
      brushSettings: s.brushSettings,
      setBrushSettings: s.setBrushSettings,
      shapeSettings: s.shapeSettings,
      setShapeSettings: s.setShapeSettings,
      textSettings: s.textSettings,
      setTextSettings: s.setTextSettings,
      smudgeStrength: s.smudgeStrength,
      setSmudgeStrength: s.setSmudgeStrength,
      gradientType: s.gradientType,
      setGradientType: s.setGradientType,
      showGrid: s.showGrid,
      setShowGrid: s.setShowGrid,
      showRulers: s.showRulers,
      setShowRulers: s.setShowRulers,
      canvasFlippedH: s.canvasFlippedH,
      toggleCanvasFlipH: s.toggleCanvasFlipH,
      setIsCommandPaletteOpen: s.setIsCommandPaletteOpen,
      bucketTolerance: s.bucketTolerance,
      setBucketTolerance: s.setBucketTolerance,
      bucketContiguous: s.bucketContiguous,
      setBucketContiguous: s.setBucketContiguous,
    }))
  );
  const isDirty = useDocumentStore((s) => s.isDirty);

  const isMac =
    typeof navigator !== 'undefined' && /Mac|iPhone|iPod|iPad/.test(navigator.userAgent);
  const isMacDesktop = isMac && isTauriEnvironment();
  const modKey = isMac ? '⌘' : 'Ctrl+';
  const toolDef = TOOLS.find((t) => t.type === activeTool);

  const handleMouseDown = async (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (target.closest('button, input, select, textarea, [data-no-drag]')) return;

    if (isTauriEnvironment()) {
      try {
        if (e.detail === 2) {
          await getCurrentWindow().toggleMaximize();
        } else {
          await getCurrentWindow().startDragging();
        }
      } catch (err) {
        console.error('Window drag error:', err);
      }
    }
  };

  return (
    <header
      data-tauri-drag-region
      onMouseDown={handleMouseDown}
      className={`bg-ps-header border-b border-ps-border text-xs text-ps-text select-none z-40 relative ${
        isMacDesktop ? 'pl-[78px]' : 'pl-2.5'
      }`}
    >
      {/* Row 1: Unified Native Titlebar & Tool Context Bar */}
      <div className="h-9 flex items-center pr-2.5 gap-2">
        {/* Active Tool Indicator */}
        <div
          data-tauri-drag-region
          className="h-full w-32 flex items-center justify-between border-r border-ps-border pr-2 flex-shrink-0 cursor-default"
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-5 h-5 rounded-[4px] bg-ps-active/15 text-ps-active flex items-center justify-center flex-shrink-0">
              <ToolIcon name={toolDef?.iconName || 'Paintbrush'} size={13} />
            </span>
            <span className="font-medium text-[11px] text-ps-text truncate">
              {toolDef?.label.replace(' Tool', '') || activeTool.replace('_', ' ')}
            </span>
          </div>
          {toolDef?.shortcut && (
            <kbd className="px-1 py-0.5 rounded bg-ps-surface text-ps-muted border border-ps-border text-[9px] font-mono leading-none flex-shrink-0">
              {toolDef.shortcut.split(' ')[0]}
            </kbd>
          )}
        </div>

        {/* Scrollable Contextual Tool Options */}
        <div className="flex-1 min-w-0 overflow-x-auto no-scrollbar flex items-center gap-1.5 h-full">
          {activeTool === 'brush' && (
            <BrushOptions
              brushSettings={brushSettings}
              setBrushSettings={setBrushSettings}
              setActiveTool={setActiveTool}
            />
          )}
          {activeTool === 'eraser' && (
            <EraserOptions brushSettings={brushSettings} setBrushSettings={setBrushSettings} />
          )}
          {activeTool === 'smudge' && (
            <SmudgeOptions
              brushSettings={brushSettings}
              setBrushSettings={setBrushSettings}
              smudgeStrength={smudgeStrength}
              setSmudgeStrength={setSmudgeStrength}
            />
          )}
          {activeTool === 'blur' && (
            <ToneToolOptions
              label="Strength"
              brushSettings={brushSettings}
              setBrushSettings={setBrushSettings}
            />
          )}
          {(activeTool === 'dodge' || activeTool === 'burn') && (
            <ToneToolOptions
              label="Exposure"
              brushSettings={brushSettings}
              setBrushSettings={setBrushSettings}
            />
          )}
          {activeTool === 'shape' && (
            <ShapeOptions shapeSettings={shapeSettings} setShapeSettings={setShapeSettings} />
          )}
          {activeTool === 'text' && (
            <TextOptions textSettings={textSettings} setTextSettings={setTextSettings} />
          )}
          {activeTool === 'paint_bucket' && (
            <BucketOptions
              bucketTolerance={bucketTolerance}
              setBucketTolerance={setBucketTolerance}
              bucketContiguous={bucketContiguous}
              setBucketContiguous={setBucketContiguous}
              brushSettings={brushSettings}
              setBrushSettings={setBrushSettings}
            />
          )}
          {activeTool === 'gradient' && (
            <GradientOptions
              gradientType={gradientType}
              setGradientType={setGradientType}
              brushSettings={brushSettings}
              setBrushSettings={setBrushSettings}
            />
          )}
          {(activeTool === 'selection' || activeTool === 'lasso') && <SelectionToolOptions />}

          <div
            data-tauri-drag-region
            className="flex-1 h-full min-w-4 self-stretch cursor-default"
          />
        </div>

        {/* Right Native Action Strip */}
        <div className="flex items-center gap-1 pl-2 border-l border-ps-border flex-shrink-0">
          <div className="flex items-center bg-ps-bg border border-ps-border rounded-[5px] p-0.5 h-6">
            <Tooltip content="Toggle Pixel Grid" shortcut={`${modKey}'`}>
              <button
                type="button"
                aria-pressed={showGrid}
                onClick={() => setShowGrid(!showGrid)}
                className={`h-5 px-1.5 rounded-[3px] flex items-center justify-center transition-colors ${
                  showGrid
                    ? 'bg-ps-active text-white'
                    : 'text-ps-muted hover:text-ps-text hover:bg-ps-hover'
                }`}
              >
                <Grid size={12} />
              </button>
            </Tooltip>

            <Tooltip content="Toggle Rulers" shortcut={`${modKey}R`}>
              <button
                type="button"
                aria-pressed={showRulers}
                onClick={() => setShowRulers(!showRulers)}
                className={`h-5 px-1.5 rounded-[3px] flex items-center justify-center transition-colors ${
                  showRulers
                    ? 'bg-ps-active text-white'
                    : 'text-ps-muted hover:text-ps-text hover:bg-ps-hover'
                }`}
              >
                <Compass size={12} />
              </button>
            </Tooltip>

            <Tooltip content="Mirror Canvas View" shortcut="Shift+F">
              <button
                type="button"
                aria-pressed={canvasFlippedH}
                onClick={toggleCanvasFlipH}
                className={`h-5 px-1.5 rounded-[3px] flex items-center justify-center transition-colors ${
                  canvasFlippedH
                    ? 'bg-ps-active text-white'
                    : 'text-ps-muted hover:text-ps-text hover:bg-ps-hover'
                }`}
              >
                <FlipHorizontal2 size={12} />
              </button>
            </Tooltip>
          </div>

          <Tooltip content="Command Palette" shortcut={`${modKey}K`}>
            <button
              type="button"
              onClick={() => setIsCommandPaletteOpen(true)}
              className="h-6 px-2 rounded-[5px] bg-ps-surface border border-ps-border hover:bg-ps-hover text-ps-muted hover:text-ps-text flex items-center gap-1 text-[10px] font-mono transition-colors"
            >
              <Command size={11} />
              <span>{modKey}K</span>
            </button>
          </Tooltip>

          <Tooltip content="Save Project" shortcut={`${modKey}S`}>
            <button
              type="button"
              onClick={() => void saveProjectFile(false)}
              className={`h-6 px-2 rounded-[5px] text-[11px] font-medium flex items-center gap-1 border transition-colors ${
                isDirty
                  ? 'bg-ps-active border-ps-active text-white hover:bg-ps-active-hover'
                  : 'bg-ps-surface border-ps-border text-ps-text hover:bg-ps-hover'
              }`}
            >
              <Save size={11} />
              <span>Save</span>
            </button>
          </Tooltip>

          {onOpenExport && (
            <Tooltip content="Export Document" shortcut={`${isMac ? '⇧⌘E' : 'Ctrl+Shift+E'}`}>
              <button
                type="button"
                onClick={onOpenExport}
                className="h-6 px-2 rounded-[5px] bg-ps-surface border border-ps-border hover:bg-ps-hover text-ps-text text-[11px] font-medium flex items-center gap-1 transition-colors"
              >
                <Download size={11} />
                <span>Export</span>
              </button>
            </Tooltip>
          )}

          {onOpenHelp && (
            <Tooltip content="Help & Shortcuts" shortcut="F1">
              <button
                type="button"
                onClick={onOpenHelp}
                className="w-6 h-6 rounded-[5px] bg-ps-surface border border-ps-border hover:bg-ps-hover text-ps-muted hover:text-ps-text flex items-center justify-center transition-colors"
              >
                <HelpCircle size={12} />
              </button>
            </Tooltip>
          )}
        </div>
      </div>

      {/* Row 2: Secondary Brush Dynamics Sub-Bar */}
      {activeTool === 'brush' && (
        <div
          data-tauri-drag-region
          className="h-8 flex items-center pr-2.5 gap-2 border-t border-ps-border bg-ps-panel text-[11px]"
        >
          <div
            data-tauri-drag-region
            className="h-full w-32 flex items-center gap-2 border-r border-ps-border pr-2 flex-shrink-0 cursor-default text-ps-muted"
          >
            <SlidersHorizontal size={11} className="text-ps-dim flex-shrink-0" />
            <span className="font-semibold text-[10px] uppercase tracking-wider">Stroke</span>
          </div>

          <div className="flex-1 min-w-0 overflow-x-auto no-scrollbar flex items-center gap-1.5 h-full">
            <BrushSecondaryOptions
              brushSettings={brushSettings}
              setBrushSettings={setBrushSettings}
            />
            <div
              data-tauri-drag-region
              className="flex-1 h-full min-w-4 self-stretch cursor-default"
            />
          </div>
        </div>
      )}
    </header>
  );
};
