import React from 'react';
import { useDocumentStore } from '@/stores/documentStore';
import { useShallow } from 'zustand/react/shallow';
import { Copy, ArrowDown, ChevronUp, ChevronDown, Plus, Trash2 } from 'lucide-react';
import { Tooltip } from '@/components/ui/Tooltip';

export const LayerActionsBar: React.FC = () => {
  const {
    doc,
    addNewLayer,
    duplicateLayer,
    deleteLayer,
    mergeDown,
    reorderLayer,
    selectedLayerIds,
    deleteSelectedLayers,
    mergeSelectedLayers,
  } = useDocumentStore(
    useShallow((s) => ({
      doc: s.doc,
      addNewLayer: s.addNewLayer,
      duplicateLayer: s.duplicateLayer,
      deleteLayer: s.deleteLayer,
      mergeDown: s.mergeDown,
      reorderLayer: s.reorderLayer,
      selectedLayerIds: s.selectedLayerIds,
      deleteSelectedLayers: s.deleteSelectedLayers,
      mergeSelectedLayers: s.mergeSelectedLayers,
    }))
  );

  const isMac =
    typeof navigator !== 'undefined' && /Mac|iPhone|iPod|iPad/.test(navigator.userAgent);
  const modKey = isMac ? '⌘' : 'Ctrl+';

  if (!doc) return null;

  const activeLayer = doc.layers.find((l) => l.id === doc.active_layer_id);
  const btnClass =
    'p-1.5 text-ps-muted hover:text-ps-text hover:bg-ps-hover rounded-[4px] disabled:opacity-30 disabled:cursor-not-allowed transition-colors';

  return (
    <div className="h-8 px-2 bg-ps-header border-t border-ps-border flex items-center justify-between flex-shrink-0">
      <div className="flex items-center gap-0.5">
        <Tooltip content="Duplicate Layer" shortcut={`${modKey}J`} position="top">
          <button
            type="button"
            onClick={() => {
              if (activeLayer) void duplicateLayer(activeLayer.id);
            }}
            className={btnClass}
          >
            <Copy size={13} />
          </button>
        </Tooltip>

        <Tooltip
          content={
            selectedLayerIds.length > 1
              ? `Merge Selected (${selectedLayerIds.length})`
              : 'Merge Down'
          }
          shortcut={`${modKey}E`}
          position="top"
        >
          <button
            type="button"
            onClick={() => {
              if (selectedLayerIds.length > 1) void mergeSelectedLayers();
              else if (activeLayer) void mergeDown(activeLayer.id);
            }}
            disabled={
              selectedLayerIds.length > 1
                ? false
                : !activeLayer || doc.layers[0]?.id === activeLayer.id
            }
            className={btnClass}
          >
            <ArrowDown size={13} />
          </button>
        </Tooltip>

        <div className="w-px h-3.5 bg-ps-border mx-1" />

        <Tooltip content="Move Layer Up" position="top">
          <button
            type="button"
            onClick={() => {
              if (activeLayer) {
                const idx = doc.layers.findIndex((l) => l.id === activeLayer.id);
                if (idx < doc.layers.length - 1) void reorderLayer(activeLayer.id, idx + 1);
              }
            }}
            disabled={!activeLayer || doc.layers[doc.layers.length - 1]?.id === activeLayer.id}
            className={btnClass}
          >
            <ChevronUp size={14} />
          </button>
        </Tooltip>

        <Tooltip content="Move Layer Down" position="top">
          <button
            type="button"
            onClick={() => {
              if (activeLayer) {
                const idx = doc.layers.findIndex((l) => l.id === activeLayer.id);
                if (idx > 0) void reorderLayer(activeLayer.id, idx - 1);
              }
            }}
            disabled={!activeLayer || doc.layers[0]?.id === activeLayer.id}
            className={btnClass}
          >
            <ChevronDown size={14} />
          </button>
        </Tooltip>
      </div>

      <div className="flex items-center gap-0.5">
        <Tooltip content="New Layer" shortcut={`${isMac ? '⇧⌘N' : 'Ctrl+Shift+N'}`} position="top">
          <button
            type="button"
            onClick={() => void addNewLayer()}
            className="p-1.5 text-ps-active hover:bg-ps-active hover:text-white rounded-[4px] transition-colors"
          >
            <Plus size={14} />
          </button>
        </Tooltip>

        <Tooltip
          content={
            selectedLayerIds.length > 1
              ? `Delete Selected (${selectedLayerIds.length})`
              : 'Delete Layer'
          }
          position="top"
        >
          <button
            type="button"
            onClick={() => {
              if (selectedLayerIds.length > 1) void deleteSelectedLayers();
              else if (activeLayer) void deleteLayer(activeLayer.id);
            }}
            disabled={doc.layers.length <= 1}
            className="p-1.5 text-ps-muted hover:text-red-500 hover:bg-red-500/10 rounded-[4px] disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          >
            <Trash2 size={13} />
          </button>
        </Tooltip>
      </div>
    </div>
  );
};
