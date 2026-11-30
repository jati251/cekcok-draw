import React, { memo } from 'react';
import { useDocumentStore } from '@/stores/documentStore';
import { useEditorStore } from '@/stores/editorStore';
import { useShallow } from 'zustand/react/shallow';
import { formatPercentage } from '@/utils/formatters';
import { HardDrive, Tag, PenTool, Settings, Minus, Plus } from 'lucide-react';
import { Tooltip } from '@/components/ui/Tooltip';

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPod|iPad/.test(navigator.userAgent);
const MOD = isMac ? '⌘' : 'Ctrl+';

// Isolated high-frequency cursor coordinate readout so StatusBar never reconciles at 120Hz
const CursorReadout = memo(() => {
  const cursorPos = useEditorStore((s) => s.cursorPos);
  return (
    <div className="hidden sm:flex items-center gap-1.5 font-mono text-[10px] text-ps-muted">
      <span>
        <span className="text-ps-dim">X</span> {cursorPos.x}
      </span>
      <span>
        <span className="text-ps-dim">Y</span> {cursorPos.y}
      </span>
    </div>
  );
});
CursorReadout.displayName = 'CursorReadout';

// Isolated stylus telemetry readout
const StylusReadout = memo(() => {
  const telemetry = useEditorStore((s) => s.tabletTelemetry);
  const isPen = telemetry.pointerType === 'pen';
  const pressurePct = Math.round(telemetry.pressure * 100);

  return (
    <div className="hidden md:flex items-center gap-1.5 font-mono text-[10px] text-ps-muted">
      <PenTool size={10} className={isPen ? 'text-ps-active' : 'text-ps-dim'} />
      {isPen ? (
        <div className="flex items-center gap-1.5">
          <span className="text-ps-text font-medium">
            {telemetry.isEraser ? 'Eraser' : 'Stylus'}
          </span>
          <span className="text-emerald-500">{pressurePct}%</span>
          <div className="w-8 h-1 bg-ps-border rounded-full overflow-hidden">
            <div className="h-full bg-ps-active" style={{ width: `${pressurePct}%` }} />
          </div>
        </div>
      ) : (
        <span className="text-ps-dim">Stylus Ready</span>
      )}
    </div>
  );
});
StylusReadout.displayName = 'StylusReadout';

interface Props {
  onOpenUpdateModal?: () => void;
}

export const StatusBar: React.FC<Props> = ({ onOpenUpdateModal }) => {
  const { doc, isDirty } = useDocumentStore(
    useShallow((s) => ({
      doc: s.doc,
      isDirty: s.isDirty,
    }))
  );
  const { zoom, setZoom, requestFitView, setIsPreferencesOpen } = useEditorStore(
    useShallow((s) => ({
      zoom: s.zoom,
      setZoom: s.setZoom,
      requestFitView: s.requestFitView,
      setIsPreferencesOpen: s.setIsPreferencesOpen,
    }))
  );

  const totalTiles = doc
    ? Math.ceil(doc.width / 512) * Math.ceil(doc.height / 512) * doc.layers.length
    : 0;
  const estimatedRamMb = (totalTiles * 1.0).toFixed(1);

  return (
    <footer className="h-6 bg-ps-header border-t border-ps-border flex items-center justify-between px-2.5 text-[10px] text-ps-muted select-none z-30 flex-shrink-0">
      <div className="flex items-center gap-2.5 min-w-0 overflow-hidden">
        {/* Compact Native Zoom Controls */}
        <div className="flex items-center gap-0.5 font-mono">
          <Tooltip content="Zoom Out" shortcut={`${MOD}-`} position="top">
            <button
              type="button"
              onClick={() => setZoom((prev) => Math.max(0.05, prev / 1.2))}
              className="p-0.5 text-ps-muted hover:text-ps-text rounded hover:bg-ps-hover transition-colors"
            >
              <Minus size={10} />
            </button>
          </Tooltip>

          <Tooltip content="Fit to Screen" shortcut={`${MOD}0`} position="top">
            <button
              type="button"
              onClick={requestFitView}
              className="px-1 text-ps-text font-medium hover:text-ps-active transition-colors"
            >
              {formatPercentage(zoom)}
            </button>
          </Tooltip>

          <Tooltip content="Zoom In" shortcut={`${MOD}+`} position="top">
            <button
              type="button"
              onClick={() => setZoom((prev) => Math.min(32, prev * 1.2))}
              className="p-0.5 text-ps-muted hover:text-ps-text rounded hover:bg-ps-hover transition-colors"
            >
              <Plus size={10} />
            </button>
          </Tooltip>
        </div>

        <span className="w-px h-3 bg-ps-border" />

        {doc && (
          <>
            <div className="flex items-center gap-1.5 font-mono truncate">
              <span className="text-ps-text font-medium max-w-[160px] truncate">
                {doc.title || 'Untitled'}
                {isDirty && <span className="text-amber-500 ml-0.5">•</span>}
              </span>
              <span className="text-ps-dim">
                {doc.width}×{doc.height} px · {doc.dpi || 72} DPI
              </span>
            </div>
            <span className="w-px h-3 bg-ps-border hidden sm:block" />
          </>
        )}

        <CursorReadout />
        <span className="w-px h-3 bg-ps-border hidden md:block" />
        <StylusReadout />
      </div>

      <div className="flex items-center gap-2.5 font-mono flex-shrink-0 ml-2">
        <div className="hidden sm:flex items-center gap-1 text-ps-muted">
          <HardDrive size={10} className="text-emerald-500" />
          <span>
            {totalTiles} tiles (~{estimatedRamMb} MB)
          </span>
        </div>

        {onOpenUpdateModal && (
          <>
            <span className="w-px h-3 bg-ps-border hidden sm:block" />
            <button
              type="button"
              onClick={onOpenUpdateModal}
              className="flex items-center gap-1 text-ps-muted hover:text-ps-text transition-colors"
              title="Check for updates"
            >
              <Tag size={10} className="text-ps-active" />
              <span>v{__APP_VERSION__}</span>
            </button>
          </>
        )}

        <span className="w-px h-3 bg-ps-border" />

        <Tooltip content="Preferences" shortcut={`${MOD},`} position="left">
          <button
            type="button"
            onClick={() => setIsPreferencesOpen(true)}
            className="p-0.5 rounded text-ps-muted hover:text-ps-text hover:bg-ps-hover transition-colors"
          >
            <Settings size={11} />
          </button>
        </Tooltip>
      </div>
    </footer>
  );
};
