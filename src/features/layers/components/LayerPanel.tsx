import React, { useState } from 'react';
import { useDocumentStore } from '@/stores/documentStore';
import { useShallow } from 'zustand/react/shallow';
import { useEditorStore } from '@/stores/editorStore';
import { BLEND_MODES } from '@/config/blendModes';
import { Eye, EyeOff, Lock, Unlock, Shapes, Image as ImageIcon } from 'lucide-react';
import { BlendMode, LayerMetadata } from '@/types';
import { LayerThumbnail } from '@/features/layers/components/LayerThumbnail';
import { LayerContextMenu } from '@/features/layers/components/LayerContextMenu';
import { Tooltip } from '@/components/ui/Tooltip';

const BLEND_MODE_ABBR: Record<string, string> = {
  normal: 'N',
  multiply: 'M',
  screen: 'S',
  overlay: 'O',
  darken: 'Dk',
  lighten: 'Lt',
  color_dodge: 'CD',
  color_burn: 'CB',
  linear_dodge: 'LA',
  vivid_light: 'VL',
  hard_light: 'HL',
  soft_light: 'SL',
  difference: 'Df',
  exclusion: 'Ex',
  hue: 'H',
  saturation: 'St',
  color: 'C',
  luminosity: 'L',
};

export const LayerPanel: React.FC = () => {
  const {
    doc,
    selectedLayerIds,
    selectLayer,
    changeLayerOpacity,
    toggleLayerVisibility,
    toggleLayerLock,
    renameLayer,
    changeLayerBlendMode,
    toggleSelectLayer,
    selectLayerRange,
    reorderLayer,
  } = useDocumentStore(
    useShallow((s) => ({
      doc: s.doc,
      selectedLayerIds: s.selectedLayerIds,
      selectLayer: s.selectLayer,
      changeLayerOpacity: s.changeLayerOpacity,
      toggleLayerVisibility: s.toggleLayerVisibility,
      toggleLayerLock: s.toggleLayerLock,
      renameLayer: s.renameLayer,
      changeLayerBlendMode: s.changeLayerBlendMode,
      toggleSelectLayer: s.toggleSelectLayer,
      selectLayerRange: s.selectLayerRange,
      reorderLayer: s.reorderLayer,
    }))
  );

  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    layer: LayerMetadata;
  } | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<{ id: string; position: 'above' | 'below' } | null>(
    null
  );

  if (!doc) return null;

  const visualLayers = [...doc.layers].reverse();
  const activeLayer = doc.layers.find((l) => l.id === doc.active_layer_id);

  const handleStartRename = (layer: LayerMetadata) => {
    setRenamingId(layer.id);
    setRenameText(layer.name);
  };

  const handleFinishRename = () => {
    if (renamingId && renameText.trim()) {
      void renameLayer(renamingId, renameText.trim());
    }
    setRenamingId(null);
  };

  const handleDropOnLayer = (targetId: string, position: 'above' | 'below') => {
    if (!draggedId || draggedId === targetId) {
      setDraggedId(null);
      setDropTarget(null);
      return;
    }
    const fromDocIdx = doc.layers.findIndex((l) => l.id === draggedId);
    const targetDocIdx = doc.layers.findIndex((l) => l.id === targetId);
    if (fromDocIdx !== -1 && targetDocIdx !== -1) {
      // Visual top = higher doc index; visual bottom = lower doc index
      let toIdx = position === 'above' ? targetDocIdx : targetDocIdx - 1;
      if (fromDocIdx > targetDocIdx) {
        toIdx = position === 'above' ? targetDocIdx + 1 : targetDocIdx;
      }
      toIdx = Math.max(0, Math.min(doc.layers.length - 1, toIdx));
      if (fromDocIdx !== toIdx) {
        void reorderLayer(draggedId, toIdx);
      }
    }
    setDraggedId(null);
    setDropTarget(null);
  };

  return (
    <div className="flex flex-col h-full bg-transparent text-xs select-none relative">
      {/* Blend Mode & Opacity Control Strip */}
      <div className="px-2.5 py-2 border-b border-ps-border bg-ps-panel space-y-1.5 flex-shrink-0">
        <div className="flex items-center gap-2">
          <label
            htmlFor="layer-blend-select"
            className="text-ps-muted text-[10px] font-medium w-11 flex-shrink-0"
          >
            Blend
          </label>
          <select
            id="layer-blend-select"
            value={activeLayer?.blend_mode || 'normal'}
            onChange={(e) => {
              if (activeLayer)
                void changeLayerBlendMode(activeLayer.id, e.target.value as BlendMode);
            }}
            disabled={!activeLayer}
            className="flex-1 bg-ps-surface border border-ps-border rounded-[4px] px-2 py-0.5 text-ps-text focus:outline-none focus:border-ps-active text-[11px] font-medium cursor-pointer"
          >
            {BLEND_MODES.map((mode) => (
              <option key={mode.value} value={mode.value}>
                {mode.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <label
            htmlFor="layer-opacity-slider"
            className="text-ps-muted text-[10px] font-medium w-11 flex-shrink-0"
          >
            Opacity
          </label>
          <input
            id="layer-opacity-slider"
            type="range"
            min="0"
            max="1"
            step="0.01"
            value={activeLayer?.opacity ?? 1}
            onChange={(e) => {
              if (activeLayer) void changeLayerOpacity(activeLayer.id, Number(e.target.value));
            }}
            disabled={!activeLayer}
            className="flex-1"
          />
          <span className="font-mono text-[11px] w-8 text-right text-ps-text">
            {Math.round((activeLayer?.opacity ?? 1) * 100)}%
          </span>
        </div>
      </div>

      {/* Native Dense Layer List with HTML5 Drag-and-Drop Reorder */}
      <div className="flex-1 overflow-y-auto p-1.5 space-y-0.5 min-h-[120px]">
        {visualLayers.map((layer) => {
          const isPrimaryActive = layer.id === doc.active_layer_id;
          const isSelected = selectedLayerIds.includes(layer.id) || isPrimaryActive;
          const isText = layer.name.startsWith('Text') || layer.layer_type === 'text';
          const isShape = layer.name.startsWith('Shape') || layer.layer_type === 'shape';
          const isDropAbove = dropTarget?.id === layer.id && dropTarget.position === 'above';
          const isDropBelow = dropTarget?.id === layer.id && dropTarget.position === 'below';

          return (
            <div
              key={layer.id}
              draggable={renamingId !== layer.id}
              onDragStart={(e) => {
                setDraggedId(layer.id);
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', layer.id);
              }}
              onDragOver={(e) => {
                if (!draggedId || draggedId === layer.id) return;
                e.preventDefault();
                const rect = e.currentTarget.getBoundingClientRect();
                const position = e.clientY < rect.top + rect.height / 2 ? 'above' : 'below';
                setDropTarget({ id: layer.id, position });
              }}
              onDragLeave={() => {
                if (dropTarget?.id === layer.id) setDropTarget(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                handleDropOnLayer(layer.id, dropTarget?.position ?? 'above');
              }}
              onDragEnd={() => {
                setDraggedId(null);
                setDropTarget(null);
              }}
              onClick={(e) => {
                if (e.shiftKey) selectLayerRange(layer.id);
                else if (e.metaKey || e.ctrlKey) toggleSelectLayer(layer.id);
                else void selectLayer(layer.id);
              }}
              onContextMenu={(e) => {
                e.preventDefault();
                setContextMenu({ x: e.clientX, y: e.clientY, layer });
              }}
              className={`group flex items-center justify-between px-2 py-1.5 rounded-[5px] cursor-default border transition-colors relative ${
                isPrimaryActive
                  ? 'bg-ps-active/15 border-ps-active/50 text-ps-text'
                  : isSelected
                    ? 'bg-ps-active/10 border-ps-active/25 text-ps-text'
                    : 'bg-transparent border-transparent text-ps-text hover:bg-ps-hover'
              } ${draggedId === layer.id ? 'opacity-45' : ''} ${
                isDropAbove ? 'border-t-2 border-t-ps-active' : ''
              } ${isDropBelow ? 'border-b-2 border-b-ps-active' : ''}`}
            >
              <div className="flex items-center gap-2 min-w-0 flex-1">
                {layer.is_clipped && (
                  <span className="text-ps-active text-[11px] font-mono pl-0.5" title="Clipped">
                    ↳
                  </span>
                )}

                <LayerThumbnail layerId={layer.id} />

                {isText ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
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
                    }}
                    className="rounded-[3px] bg-purple-500/15 text-purple-500 font-serif font-bold text-[10px] w-4 h-4 flex items-center justify-center flex-shrink-0"
                    title="Edit Text Layer"
                  >
                    T
                  </button>
                ) : isShape ? (
                  <Shapes size={12} className="text-amber-500 flex-shrink-0" />
                ) : (
                  <ImageIcon size={12} className="text-ps-dim flex-shrink-0" />
                )}

                {renamingId === layer.id ? (
                  <input
                    autoFocus
                    type="text"
                    value={renameText}
                    onChange={(e) => setRenameText(e.target.value)}
                    onBlur={handleFinishRename}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleFinishRename();
                      if (e.key === 'Escape') setRenamingId(null);
                    }}
                    onClick={(e) => e.stopPropagation()}
                    className="bg-ps-surface border border-ps-active rounded px-1.5 py-0.5 text-[11px] text-ps-text outline-none w-full min-w-0"
                  />
                ) : (
                  <span
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      handleStartRename(layer);
                    }}
                    title="Double-click to rename"
                    className={`text-[11px] truncate cursor-text ${
                      isPrimaryActive ? 'font-semibold' : 'font-normal'
                    } ${!layer.visible ? 'opacity-50' : ''}`}
                  >
                    {layer.name}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1 flex-shrink-0 pl-1">
                {layer.blend_mode !== 'normal' && (
                  <span
                    title={`Blend Mode: ${layer.blend_mode}`}
                    className="px-1 h-4 rounded-[3px] font-mono text-[9px] font-semibold flex items-center justify-center bg-ps-surface text-ps-muted border border-ps-border"
                  >
                    {BLEND_MODE_ABBR[layer.blend_mode] || 'N'}
                  </span>
                )}

                <Tooltip content={layer.locked ? 'Unlock Layer' : 'Lock Layer'} position="left">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void toggleLayerLock(layer.id);
                    }}
                    className={`p-1 rounded transition-colors ${
                      layer.locked
                        ? 'text-amber-500'
                        : 'text-ps-dim opacity-0 group-hover:opacity-100 hover:text-ps-text'
                    }`}
                  >
                    {layer.locked ? <Lock size={11} /> : <Unlock size={11} />}
                  </button>
                </Tooltip>

                <Tooltip content={layer.visible ? 'Hide Layer' : 'Show Layer'} position="left">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void toggleLayerVisibility(layer.id);
                    }}
                    className={`p-1 rounded transition-colors ${
                      layer.visible
                        ? 'text-ps-muted hover:text-ps-text'
                        : 'text-ps-dim opacity-60 hover:opacity-100'
                    }`}
                  >
                    {layer.visible ? <Eye size={12} /> : <EyeOff size={12} />}
                  </button>
                </Tooltip>
              </div>
            </div>
          );
        })}
      </div>

      {contextMenu && (
        <LayerContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          layer={contextMenu.layer}
          onClose={() => setContextMenu(null)}
          onStartRename={() => handleStartRename(contextMenu.layer)}
        />
      )}
    </div>
  );
};
