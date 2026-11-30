import React from 'react';
import { useDocumentStore } from '@/stores/documentStore';
import { useShallow } from 'zustand/react/shallow';
import { useEditorStore } from '@/stores/editorStore';
import { LayerMetadata } from '@/types';
import { useModalDismiss } from '@/hooks';
import { initiateFreeTransform } from '@/features/canvas/utils/transformUtils';

interface Props {
  x: number;
  y: number;
  layer: LayerMetadata;
  onClose: () => void;
  onStartRename: () => void;
}

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPod|iPad/.test(navigator.userAgent);
const MOD = isMac ? '⌘' : 'Ctrl+';

export const LayerContextMenu: React.FC<Props> = ({ x, y, layer, onClose, onStartRename }) => {
  const {
    doc,
    selectLayer,
    rasterizeLayer,
    deleteLayer,
    toggleLayerLock,
    toggleLayerVisibility,
    mergeDown,
    clearLayer,
    selectedLayerIds,
    deleteSelectedLayers,
    mergeSelectedLayers,
    duplicateLayer,
  } = useDocumentStore(
    useShallow((s) => ({
      doc: s.doc,
      selectLayer: s.selectLayer,
      rasterizeLayer: s.rasterizeLayer,
      deleteLayer: s.deleteLayer,
      toggleLayerLock: s.toggleLayerLock,
      toggleLayerVisibility: s.toggleLayerVisibility,
      mergeDown: s.mergeDown,
      clearLayer: s.clearLayer,
      selectedLayerIds: s.selectedLayerIds,
      deleteSelectedLayers: s.deleteSelectedLayers,
      mergeSelectedLayers: s.mergeSelectedLayers,
      duplicateLayer: s.duplicateLayer,
    }))
  );

  const menuRef = React.useRef<HTMLDivElement>(null);
  const [pos, setPos] = React.useState<{ left: number; top: number }>({
    left: Math.max(8, Math.min(window.innerWidth - 220, x)),
    top: Math.max(8, Math.min(window.innerHeight - 300, y)),
  });

  React.useLayoutEffect(() => {
    if (!menuRef.current) return;
    const rect = menuRef.current.getBoundingClientRect();
    const padding = 10;
    let targetLeft = x;
    let targetTop = y;

    if (targetLeft + rect.width > window.innerWidth - padding) targetLeft = x - rect.width;
    if (targetTop + rect.height > window.innerHeight - padding) targetTop = y - rect.height;

    setPos({
      left: Math.max(padding, Math.min(window.innerWidth - rect.width - padding, targetLeft)),
      top: Math.max(padding, Math.min(window.innerHeight - rect.height - padding, targetTop)),
    });
  }, [x, y]);

  useModalDismiss({ onClose });

  const hasMultipleSelected = selectedLayerIds.length > 1 && selectedLayerIds.includes(layer.id);
  const isOnlyLayer = (doc?.layers.length ?? 0) <= 1;
  const isBottomLayer = doc?.layers[0]?.id === layer.id;
  const isTextLayer = layer.layer_type === 'text' || layer.name.startsWith('Text');

  const runOnThisLayer = async (fn: () => void | Promise<void>) => {
    if (doc?.active_layer_id !== layer.id) {
      await selectLayer(layer.id);
    }
    await fn();
    onClose();
  };

  const itemClass =
    'w-full text-left px-2 py-1 rounded-[4px] hover:bg-ps-active hover:text-white flex justify-between items-center text-[12px] text-ps-text disabled:opacity-40 disabled:cursor-not-allowed transition-colors group';
  const kbdClass = 'text-ps-dim group-hover:text-white/80 text-[10px] font-mono';

  return (
    <>
      <div
        className="fixed inset-0 z-50"
        onClick={onClose}
        onContextMenu={(e) => {
          e.preventDefault();
          onClose();
        }}
      />
      <div
        ref={menuRef}
        style={{ left: `${pos.left}px`, top: `${pos.top}px` }}
        onContextMenu={(e) => e.preventDefault()}
        className="fixed z-50 w-52 max-h-[calc(100vh-24px)] overflow-y-auto bg-ps-surface border border-ps-border rounded-lg shadow-popover p-1.5 text-xs select-none text-ps-text"
      >
        <div className="px-2 py-1 text-[10px] font-semibold text-ps-muted uppercase tracking-wider border-b border-ps-border truncate mb-1">
          {hasMultipleSelected ? `${selectedLayerIds.length} Layers Selected` : layer.name}
        </div>

        <div className="space-y-0.5">
          {!hasMultipleSelected && isTextLayer && (
            <>
              <button
                type="button"
                onClick={() => {
                  const textData = useEditorStore.getState().textLayersData[layer.id];
                  useEditorStore.getState().setActiveTool('text');
                  if (textData) {
                    useEditorStore.getState().setTextSettings({
                      fontSize: textData.fontSize,
                      fontFamily: textData.fontFamily,
                      fontWeight: textData.fontWeight,
                      align: textData.align,
                    });
                    useEditorStore.getState().setPrimaryColor(textData.color);
                    useEditorStore.getState().setActiveTextNode({
                      x: textData.x,
                      y: textData.y,
                      text: textData.text,
                      layerId: layer.id,
                    });
                  } else {
                    useEditorStore.getState().setActiveTextNode({
                      x: Math.round((doc?.width || 800) / 4),
                      y: Math.round((doc?.height || 600) / 4),
                      text: layer.name,
                      layerId: layer.id,
                    });
                  }
                  onClose();
                }}
                className={itemClass}
              >
                <span>Edit Text...</span>
                <kbd className={kbdClass}>T</kbd>
              </button>

              <button
                type="button"
                onClick={() => {
                  void rasterizeLayer(layer.id);
                  useEditorStore.getState().removeTextLayerData(layer.id);
                  onClose();
                }}
                className={itemClass}
              >
                <span>Rasterize Type</span>
              </button>

              <div className="border-t border-ps-border my-1" />
            </>
          )}

          {!hasMultipleSelected && (
            <>
              <button
                type="button"
                onClick={() => {
                  initiateFreeTransform(layer.id);
                  onClose();
                }}
                className={itemClass}
              >
                <span>Free Transform</span>
                <kbd className={kbdClass}>{MOD}T</kbd>
              </button>

              <button
                type="button"
                onClick={() => {
                  void duplicateLayer(layer.id);
                  onClose();
                }}
                className={itemClass}
              >
                <span>Duplicate Layer</span>
                <kbd className={kbdClass}>{MOD}J</kbd>
              </button>

              <button
                type="button"
                onClick={() => {
                  onStartRename();
                  onClose();
                }}
                className={itemClass}
              >
                <span>Rename Layer...</span>
              </button>

              <div className="border-t border-ps-border my-1" />

              <button
                type="button"
                onClick={() => {
                  void toggleLayerLock(layer.id);
                  onClose();
                }}
                className={itemClass}
              >
                <span>{layer.locked ? 'Unlock Layer' : 'Lock Layer'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  void toggleLayerVisibility(layer.id);
                  onClose();
                }}
                className={itemClass}
              >
                <span>{layer.visible ? 'Hide Layer' : 'Show Layer'}</span>
              </button>

              <button
                type="button"
                disabled={isBottomLayer}
                onClick={() => {
                  void useDocumentStore.getState().toggleLayerClipping(layer.id);
                  onClose();
                }}
                className={itemClass}
              >
                <span>{layer.is_clipped ? 'Release Clipping Mask' : 'Create Clipping Mask'}</span>
              </button>
            </>
          )}

          {hasMultipleSelected ? (
            <button
              type="button"
              onClick={() => {
                void mergeSelectedLayers();
                onClose();
              }}
              className={itemClass}
            >
              <span>Merge Selected Layers</span>
              <kbd className={kbdClass}>{MOD}E</kbd>
            </button>
          ) : (
            <button
              type="button"
              disabled={isBottomLayer}
              onClick={() => {
                void mergeDown(layer.id);
                onClose();
              }}
              className={itemClass}
            >
              <span>Merge Down</span>
              <kbd className={kbdClass}>{MOD}E</kbd>
            </button>
          )}

          <div className="border-t border-ps-border my-1" />

          <button
            type="button"
            onClick={() =>
              void runOnThisLayer(() => useDocumentStore.getState().flipActiveLayer('horizontal'))
            }
            className={itemClass}
          >
            <span>Flip Horizontal</span>
          </button>

          <button
            type="button"
            onClick={() =>
              void runOnThisLayer(() => useDocumentStore.getState().flipActiveLayer('vertical'))
            }
            className={itemClass}
          >
            <span>Flip Vertical</span>
          </button>

          <button
            type="button"
            onClick={() =>
              void runOnThisLayer(() => useDocumentStore.getState().rotateActiveLayer(90))
            }
            className={itemClass}
          >
            <span>Rotate 90° CW</span>
          </button>

          <button
            type="button"
            onClick={() =>
              void runOnThisLayer(() => useDocumentStore.getState().rotateActiveLayer(270))
            }
            className={itemClass}
          >
            <span>Rotate 90° CCW</span>
          </button>

          <div className="border-t border-ps-border my-1" />

          <button
            type="button"
            onClick={() => {
              void clearLayer(layer.id);
              onClose();
            }}
            className={itemClass}
          >
            <span>Clear Layer Pixels</span>
          </button>

          <div className="border-t border-ps-border my-1" />

          {hasMultipleSelected ? (
            <button
              type="button"
              onClick={() => {
                void deleteSelectedLayers();
                onClose();
              }}
              className="w-full text-left px-2 py-1 rounded-[4px] hover:bg-red-600 hover:text-white flex justify-between items-center text-[12px] text-red-500 transition-colors group"
            >
              <span>Delete {selectedLayerIds.length} Layers</span>
              <kbd className={kbdClass}>Del</kbd>
            </button>
          ) : (
            <button
              type="button"
              disabled={isOnlyLayer}
              onClick={() => {
                void deleteLayer(layer.id);
                onClose();
              }}
              className="w-full text-left px-2 py-1 rounded-[4px] hover:bg-red-600 hover:text-white flex justify-between items-center text-[12px] text-red-500 disabled:opacity-40 disabled:cursor-not-allowed transition-colors group"
            >
              <span>Delete Layer</span>
              <kbd className={kbdClass}>Del</kbd>
            </button>
          )}
        </div>
      </div>
    </>
  );
};
