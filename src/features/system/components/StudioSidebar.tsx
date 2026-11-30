import React, { useState } from 'react';
import { ColorPicker } from '@/features/adjustments/components/ColorPicker';
import { HistoryPanel } from '@/features/document/components/HistoryPanel';
import { LayerPanel } from '@/features/layers/components/LayerPanel';
import { LayerActionsBar } from '@/features/layers/components/LayerActionsBar';
import { AdjustmentsPanel } from '@/features/adjustments/components/AdjustmentsPanel';
import { CanvasNavigator } from '@/features/canvas/components/CanvasNavigator';
import {
  ChevronDown,
  ChevronRight,
  Palette,
  History,
  Layers,
  Sliders,
  Compass,
  PanelRightClose,
  PanelRightOpen,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import { useEditorStore } from '@/stores/editorStore';
import { useShallow } from 'zustand/react/shallow';
import { useDocumentStore } from '@/stores/documentStore';
import { Tooltip } from '@/components/ui/Tooltip';

export const StudioSidebar: React.FC = () => {
  const {
    activePanel,
    setActivePanel,
    activeAdjustmentTab,
    setActiveAdjustmentTab,
    isSidebarCollapsed,
    setIsSidebarCollapsed,
    primaryColor,
  } = useEditorStore(
    useShallow((s) => ({
      activePanel: s.activePanel,
      setActivePanel: s.setActivePanel,
      activeAdjustmentTab: s.activeAdjustmentTab,
      setActiveAdjustmentTab: s.setActiveAdjustmentTab,
      isSidebarCollapsed: s.isSidebarCollapsed,
      setIsSidebarCollapsed: s.setIsSidebarCollapsed,
      primaryColor: s.primaryColor,
    }))
  );
  const layerCount = useDocumentStore((s) => s.doc?.layers.length ?? 0);

  const [expandNavigator, setExpandNavigator] = useState(false);
  const [expandColor, setExpandColor] = useState(true);
  const [expandAdjustments, setExpandAdjustments] = useState(false);
  const [expandHistory, setExpandHistory] = useState(false);
  const [expandLayers, setExpandLayers] = useState(true);

  // Derive open state when an adjustment tab is triggered via shortcut or native menu
  const isAdjustmentsOpen = expandAdjustments || activeAdjustmentTab !== null;

  const handleToggleAdjustments = () => {
    if (isAdjustmentsOpen) {
      setExpandAdjustments(false);
      setActiveAdjustmentTab(null);
    } else {
      setExpandAdjustments(true);
    }
  };

  const handleToggleAll = (expand: boolean) => {
    setExpandNavigator(expand);
    setExpandColor(expand);
    setExpandAdjustments(expand);
    if (!expand) setActiveAdjustmentTab(null);
    setExpandHistory(expand);
    setExpandLayers(true);
  };

  if (isSidebarCollapsed) {
    return (
      <aside className="w-10 bg-ps-panel border-l border-ps-border flex flex-col items-center py-2 gap-1.5 z-20 select-none flex-shrink-0">
        <Tooltip content="Expand Inspector" position="left">
          <button
            type="button"
            onClick={() => setIsSidebarCollapsed(false)}
            className="w-7 h-7 flex items-center justify-center text-ps-muted hover:text-ps-text rounded-[5px] hover:bg-ps-hover transition-colors"
          >
            <PanelRightOpen size={14} />
          </button>
        </Tooltip>

        <div className="w-5 h-px bg-ps-border my-0.5" />

        {(
          [
            {
              label: 'Navigator',
              icon: <Compass size={14} />,
              open: () => setExpandNavigator(true),
            },
            { label: 'Color', icon: <Palette size={14} />, open: () => setExpandColor(true) },
            {
              label: 'Adjustments',
              icon: <Sliders size={14} />,
              open: () => setExpandAdjustments(true),
            },
            { label: 'History', icon: <History size={14} />, open: () => setExpandHistory(true) },
            { label: 'Layers', icon: <Layers size={14} />, open: () => setExpandLayers(true) },
          ] as const
        ).map((item) => (
          <Tooltip key={item.label} content={item.label} position="left">
            <button
              type="button"
              onClick={() => {
                setIsSidebarCollapsed(false);
                item.open();
                setActivePanel('all');
              }}
              className="w-7 h-7 flex items-center justify-center rounded-[5px] text-ps-muted hover:text-ps-text hover:bg-ps-hover transition-colors"
            >
              {item.icon}
            </button>
          </Tooltip>
        ))}
      </aside>
    );
  }

  const sectionHeaderClass =
    'h-7 px-2.5 bg-ps-header/80 hover:bg-ps-hover flex items-center justify-between text-[11px] font-medium text-ps-text transition-colors flex-shrink-0 w-full';

  return (
    <aside className="w-[272px] bg-ps-panel border-l border-ps-border flex flex-col z-20 select-none relative h-full flex-shrink-0">
      {/* Inspector Header */}
      <div className="h-8 px-2.5 bg-ps-header border-b border-ps-border flex items-center justify-between flex-shrink-0">
        <span className="font-semibold text-ps-muted text-[10px] uppercase tracking-wider">
          Inspector
        </span>

        <div className="flex items-center gap-0.5">
          <Tooltip content="Collapse Sections" position="left">
            <button
              type="button"
              onClick={() => handleToggleAll(false)}
              className="p-1 text-ps-muted hover:text-ps-text rounded hover:bg-ps-hover transition-colors"
            >
              <Minimize2 size={12} />
            </button>
          </Tooltip>

          <Tooltip content="Expand All Sections" position="left">
            <button
              type="button"
              onClick={() => handleToggleAll(true)}
              className="p-1 text-ps-muted hover:text-ps-text rounded hover:bg-ps-hover transition-colors"
            >
              <Maximize2 size={12} />
            </button>
          </Tooltip>

          <div className="w-px h-3 bg-ps-border mx-0.5" />

          <Tooltip content="Collapse Inspector" position="left">
            <button
              type="button"
              onClick={() => setIsSidebarCollapsed(true)}
              className="p-1 text-ps-muted hover:text-ps-text rounded hover:bg-ps-hover transition-colors"
            >
              <PanelRightClose size={13} />
            </button>
          </Tooltip>
        </div>
      </div>

      {/* Stacked Native Disclosure Panels */}
      <div className="flex-1 flex flex-col min-h-0 overflow-y-auto divide-y divide-ps-border">
        {/* 1. Navigator */}
        {activePanel === 'all' && (
          <section className="flex flex-col flex-shrink-0">
            <button
              type="button"
              onClick={() => setExpandNavigator((v) => !v)}
              className={sectionHeaderClass}
            >
              <div className="flex items-center gap-1.5">
                {expandNavigator ? (
                  <ChevronDown size={12} className="text-ps-muted" />
                ) : (
                  <ChevronRight size={12} className="text-ps-muted" />
                )}
                <Compass size={12} className="text-ps-active" />
                <span>Navigator</span>
              </div>
            </button>
            {expandNavigator && <CanvasNavigator />}
          </section>
        )}

        {/* 2. Color */}
        {(activePanel === 'all' || activePanel === 'color') && (
          <section className="flex flex-col flex-shrink-0">
            <button
              type="button"
              onClick={() => setExpandColor((v) => !v)}
              className={sectionHeaderClass}
            >
              <div className="flex items-center gap-1.5">
                {expandColor ? (
                  <ChevronDown size={12} className="text-ps-muted" />
                ) : (
                  <ChevronRight size={12} className="text-ps-muted" />
                )}
                <Palette size={12} className="text-ps-active" />
                <span>Color</span>
              </div>
              <div className="flex items-center gap-1.5 font-mono text-[10px] text-ps-muted">
                <span
                  className="w-2.5 h-2.5 rounded-[2px] border border-ps-border inline-block"
                  style={{ backgroundColor: primaryColor }}
                />
                <span>{primaryColor.toUpperCase()}</span>
              </div>
            </button>
            {expandColor && (
              <div className="p-2.5">
                <ColorPicker />
              </div>
            )}
          </section>
        )}

        {/* 3. Adjustments */}
        {(activePanel === 'all' || activePanel === 'adjustments') && (
          <section className="flex flex-col flex-shrink-0">
            <button type="button" onClick={handleToggleAdjustments} className={sectionHeaderClass}>
              <div className="flex items-center gap-1.5">
                {isAdjustmentsOpen ? (
                  <ChevronDown size={12} className="text-ps-muted" />
                ) : (
                  <ChevronRight size={12} className="text-ps-muted" />
                )}
                <Sliders size={12} className="text-ps-active" />
                <span>Adjustments</span>
              </div>
            </button>
            {isAdjustmentsOpen && <AdjustmentsPanel />}
          </section>
        )}

        {/* 4. History */}
        {(activePanel === 'all' || activePanel === 'history') && (
          <section className="flex flex-col flex-shrink-0">
            <button
              type="button"
              onClick={() => setExpandHistory((v) => !v)}
              className={sectionHeaderClass}
            >
              <div className="flex items-center gap-1.5">
                {expandHistory ? (
                  <ChevronDown size={12} className="text-ps-muted" />
                ) : (
                  <ChevronRight size={12} className="text-ps-muted" />
                )}
                <History size={12} className="text-ps-active" />
                <span>History</span>
              </div>
            </button>
            {expandHistory && <HistoryPanel />}
          </section>
        )}

        {/* 5. Layers */}
        {(activePanel === 'all' || activePanel === 'layers') && (
          <section className="flex-1 flex flex-col min-h-[260px] overflow-hidden">
            <button
              type="button"
              onClick={() => setExpandLayers((v) => !v)}
              className={sectionHeaderClass}
            >
              <div className="flex items-center gap-1.5">
                {expandLayers ? (
                  <ChevronDown size={12} className="text-ps-muted" />
                ) : (
                  <ChevronRight size={12} className="text-ps-muted" />
                )}
                <Layers size={12} className="text-ps-active" />
                <span>Layers</span>
              </div>
              <span className="font-mono text-[10px] text-ps-muted">{layerCount}</span>
            </button>
            {expandLayers && (
              <div className="flex-1 overflow-hidden">
                <LayerPanel />
              </div>
            )}
          </section>
        )}
      </div>

      {(activePanel === 'all' || activePanel === 'layers') && <LayerActionsBar />}
    </aside>
  );
};
