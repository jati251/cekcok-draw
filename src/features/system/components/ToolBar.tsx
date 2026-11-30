import React from 'react';
import { ArrowLeftRight } from 'lucide-react';
import { useEditorStore } from '@/stores/editorStore';
import { useShallow } from 'zustand/react/shallow';
import { TOOLS } from '@/config/tools';
import { Tooltip } from '@/components/ui/Tooltip';
import { ToolIcon } from '@/components/ui/ToolIcon';

const CATEGORIES = ['Select', 'Paint', 'Vector', 'Tone', 'View'] as const;

export const ToolBar: React.FC = () => {
  const {
    activeTool,
    setActiveTool,
    primaryColor,
    secondaryColor,
    setPrimaryColor,
    setSecondaryColor,
    swapColors,
  } = useEditorStore(
    useShallow((s) => ({
      activeTool: s.activeTool,
      setActiveTool: s.setActiveTool,
      primaryColor: s.primaryColor,
      secondaryColor: s.secondaryColor,
      setPrimaryColor: s.setPrimaryColor,
      setSecondaryColor: s.setSecondaryColor,
      swapColors: s.swapColors,
    }))
  );

  return (
    <aside className="w-[62px] bg-ps-panel border-r border-ps-border flex flex-col items-center py-2 justify-between select-none z-30 flex-shrink-0">
      {/* Compact 2-Column Native Tool Palette */}
      <div className="grid grid-cols-2 gap-1 w-full px-1.5 overflow-y-auto content-start justify-items-center no-scrollbar">
        {CATEGORIES.map((cat, catIdx) => {
          const catTools = TOOLS.filter((t) => t.category === cat);
          return (
            <React.Fragment key={cat}>
              {catIdx > 0 && <div className="col-span-2 w-7 mx-auto h-px bg-ps-border my-1" />}
              {catTools.map((tool) => {
                const isActive = activeTool === tool.type;
                return (
                  <Tooltip
                    key={tool.type}
                    content={tool.label}
                    shortcut={tool.shortcut}
                    position="right"
                  >
                    <button
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => setActiveTool(tool.type)}
                      className={`w-6 h-6 flex items-center justify-center rounded-[5px] transition-colors ${
                        isActive
                          ? 'bg-ps-active text-white'
                          : 'text-ps-muted hover:text-ps-text hover:bg-ps-hover'
                      }`}
                    >
                      <ToolIcon name={tool.iconName} size={14} />
                    </button>
                  </Tooltip>
                );
              })}
            </React.Fragment>
          );
        })}
      </div>

      {/* Classic Overlapping Foreground / Background Swatch Well */}
      <div className="flex flex-col items-center w-full px-1.5 border-t border-ps-border pt-2.5 pb-1 gap-1.5">
        <div className="relative w-9 h-9">
          <Tooltip content="Background Color" position="right">
            <label
              className="absolute bottom-0 right-0 w-5 h-5 rounded-[3px] border border-ps-border cursor-pointer shadow-sm block overflow-hidden"
              style={{ backgroundColor: secondaryColor }}
            >
              <input
                type="color"
                aria-label="Secondary color"
                value={secondaryColor}
                onChange={(e) => setSecondaryColor(e.target.value)}
                className="sr-only"
              />
            </label>
          </Tooltip>

          <Tooltip content="Foreground Color" position="right">
            <label
              className="absolute top-0.5 left-0.5 w-6 h-6 rounded-[4px] border-2 border-white ring-1 ring-black/35 cursor-pointer shadow-sm z-10 block overflow-hidden"
              style={{ backgroundColor: primaryColor }}
            >
              <input
                type="color"
                aria-label="Primary color"
                value={primaryColor}
                onChange={(e) => setPrimaryColor(e.target.value)}
                className="sr-only"
              />
            </label>
          </Tooltip>
        </div>

        <div className="flex items-center gap-1">
          <Tooltip content="Default Black & White" shortcut="D" position="right">
            <button
              type="button"
              onClick={() => {
                setPrimaryColor('#000000');
                setSecondaryColor('#ffffff');
              }}
              className="w-5 h-5 flex items-center justify-center text-ps-muted hover:text-ps-text rounded hover:bg-ps-hover transition-colors"
            >
              <div className="w-3 h-3 border border-ps-dim rounded-[2px] relative overflow-hidden">
                <div className="w-1.5 h-1.5 bg-black absolute top-0 left-0" />
                <div className="w-1.5 h-1.5 bg-white absolute bottom-0 right-0" />
              </div>
            </button>
          </Tooltip>

          <Tooltip content="Swap Colors" shortcut="X" position="right">
            <button
              type="button"
              onClick={swapColors}
              className="w-5 h-5 flex items-center justify-center text-ps-muted hover:text-ps-text rounded hover:bg-ps-hover transition-colors"
            >
              <ArrowLeftRight size={11} />
            </button>
          </Tooltip>
        </div>
      </div>
    </aside>
  );
};
