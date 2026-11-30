import React from 'react';
import { useDocumentStore } from '@/stores/documentStore';
import { useShallow } from 'zustand/react/shallow';
import { Undo, Redo } from 'lucide-react';

export const HistoryPanel: React.FC = () => {
  const { history, historyIndex, triggerUndo, triggerRedo, jumpToHistoryIndex } = useDocumentStore(
    useShallow((s) => ({
      history: s.history,
      historyIndex: s.historyIndex,
      triggerUndo: s.triggerUndo,
      triggerRedo: s.triggerRedo,
      jumpToHistoryIndex: s.jumpToHistoryIndex,
    }))
  );

  const canUndo = historyIndex > 0;
  const canRedo = historyIndex < history.length - 1;

  return (
    <div className="flex flex-col h-44 bg-transparent text-xs select-none">
      <div className="h-7 px-2.5 bg-ps-bg/60 border-b border-ps-border flex items-center justify-between text-ps-muted">
        <span className="text-[10px] font-mono">
          {history.length > 0 ? `${historyIndex + 1} / ${history.length}` : '0 states'}
        </span>
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            disabled={!canUndo}
            onClick={() => void triggerUndo()}
            className="p-1 text-ps-muted hover:text-ps-text disabled:opacity-30 rounded hover:bg-ps-hover transition-colors cursor-pointer disabled:cursor-not-allowed"
            title="Undo"
          >
            <Undo size={12} />
          </button>
          <button
            type="button"
            disabled={!canRedo}
            onClick={() => void triggerRedo()}
            className="p-1 text-ps-muted hover:text-ps-text disabled:opacity-30 rounded hover:bg-ps-hover transition-colors cursor-pointer disabled:cursor-not-allowed"
            title="Redo"
          >
            <Redo size={12} />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-1.5 space-y-0.5">
        {history.length === 0 ? (
          <div className="text-ps-dim text-center py-5 text-[11px]">No history states</div>
        ) : (
          history.map((action, idx) => {
            const isActive = idx === historyIndex;
            const isFuture = idx > historyIndex;

            return (
              <button
                type="button"
                key={`${action.id}-${idx}`}
                onClick={() => void jumpToHistoryIndex(idx)}
                className={`w-full flex items-center justify-between px-2 py-1 rounded-[4px] text-left text-[11px] transition-colors ${
                  isActive
                    ? 'bg-ps-active text-white font-medium'
                    : isFuture
                      ? 'text-ps-dim hover:bg-ps-hover opacity-65'
                      : 'text-ps-text hover:bg-ps-hover'
                }`}
              >
                <span className={`truncate ${isFuture ? 'line-through' : ''}`}>
                  {action.description}
                </span>
                <span
                  className={`text-[9px] font-mono ml-2 flex-shrink-0 ${
                    isActive ? 'text-white/80' : 'text-ps-dim'
                  }`}
                >
                  #{idx + 1}
                </span>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};
