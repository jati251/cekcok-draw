import React, { useId } from 'react';
import { BookOpen, X, Keyboard, Layers, Zap } from 'lucide-react';
import { NativeDialog } from '@/components/ui/NativeDialog';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPod|iPad/.test(navigator.userAgent);
const MOD = isMac ? '⌘' : 'Ctrl+';

export const HelpDialog: React.FC<Props> = ({ isOpen, onClose }) => {
  const titleId = useId();

  return (
    <NativeDialog isOpen={isOpen} onClose={onClose} labelledBy={titleId}>
      <div className="w-[600px] max-w-[94vw] max-h-[84vh] overflow-hidden bg-ps-panel border border-ps-border rounded-lg shadow-studio flex flex-col text-ps-text">
        <div className="h-10 px-4 bg-ps-header border-b border-ps-border flex items-center justify-between flex-shrink-0">
          <h1 id={titleId} className="flex items-center gap-2 text-[12px] font-semibold">
            <BookOpen size={14} className="text-ps-active" />
            <span>Help & Keyboard Reference</span>
          </h1>
          <button
            type="button"
            aria-label="Close help dialog"
            onClick={onClose}
            className="text-ps-muted hover:text-ps-text p-1 rounded hover:bg-ps-hover transition-colors"
          >
            <X size={14} />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5 text-[12px] text-ps-muted">
          <section className="space-y-1.5">
            <h2 className="text-ps-text font-semibold flex items-center gap-1.5 text-[13px]">
              <Zap size={14} className="text-amber-500" />
              <span>Sparse Tile Engine</span>
            </h2>
            <p className="leading-relaxed">
              CekcokDraw stores pixel layers in 512×512 sparse tiles with Copy-on-Write (CoW)
              history, allocating memory only for painted regions and sharing unchanged tiles across
              undo/redo snapshots.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="text-ps-text font-semibold flex items-center gap-1.5 text-[13px]">
              <Layers size={14} className="text-ps-active" />
              <span>Pro Studio Tips</span>
            </h2>
            <ul className="list-disc pl-5 space-y-1 leading-relaxed">
              <li>
                Press <kbd className="font-mono text-ps-text">{MOD}K</kbd> anytime to open the
                Command Palette for instant access to tools, filters, and layer actions.
              </li>
              <li>
                Hold <kbd className="font-mono text-ps-text">Space</kbd> to pan, use{' '}
                <kbd className="font-mono text-ps-text">{MOD}+Scroll</kbd> for cursor-anchored zoom,
                and <kbd className="font-mono text-ps-text">Shift+F</kbd> to mirror-preview your
                canvas.
              </li>
              <li>
                Enable brush <strong className="text-ps-text">Symmetry</strong> in the toolbar to
                paint with live axis guides.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-ps-text font-semibold flex items-center gap-1.5 text-[13px]">
              <Keyboard size={14} className="text-emerald-500" />
              <span>Essential Shortcuts</span>
            </h2>
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-ps-surface p-3 rounded-[5px] border border-ps-border space-y-1.5 text-[11px]">
                <div className="text-ps-text font-semibold mb-1">Tools</div>
                {[
                  ['Move', 'V'],
                  ['Marquee / Lasso', 'M / L'],
                  ['Brush / Eraser', 'B / E'],
                  ['Gradient / Bucket', 'G / ⇧G'],
                  ['Shape / Type', 'U / T'],
                  ['Eyedropper', 'I'],
                  ['Crop', 'C'],
                ].map(([label, key]) => (
                  <div key={label} className="flex justify-between">
                    <span>{label}</span>
                    <kbd className="font-mono text-ps-text">{key}</kbd>
                  </div>
                ))}
              </div>
              <div className="bg-ps-surface p-3 rounded-[5px] border border-ps-border space-y-1.5 text-[11px]">
                <div className="text-ps-text font-semibold mb-1">Actions</div>
                {[
                  ['Command Palette', `${MOD}K`],
                  ['Undo / Redo', `${MOD}Z / ⇧${MOD}Z`],
                  ['Save Project', `${MOD}S`],
                  ['New Layer', `⇧${MOD}N`],
                  ['Free Transform', `${MOD}T`],
                  ['Fit to Screen', `${MOD}0`],
                  ['Deselect', `${MOD}D`],
                ].map(([label, key]) => (
                  <div key={label} className="flex justify-between">
                    <span>{label}</span>
                    <kbd className="font-mono text-ps-text">{key}</kbd>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>

        <div className="px-4 py-2.5 border-t border-ps-border bg-ps-header flex justify-end flex-shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 h-7 bg-ps-active hover:bg-ps-active-hover text-white rounded-[5px] text-[11px] font-medium transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </NativeDialog>
  );
};
