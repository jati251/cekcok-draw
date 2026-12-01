import React from 'react';
import { Clock, FileBox } from 'lucide-react';
import { DocumentPreset } from '@/config/presets';
import { RecentProject } from '@/features/document/utils/recentProjects';
import { openProjectFromPath } from '@/features/document/utils/project';

const formatRelativeTime = (timestamp: number, currentTime: number) => {
  const diff = Math.floor((currentTime - timestamp) / 1000);
  if (diff < 60) return 'Just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
};

const formatAspectBadge = (width: number, height: number) => {
  if (width === height) return '1:1';
  return width > height ? 'Landscape' : 'Portrait';
};

export const HomeRecentProjects: React.FC<{ projects: RecentProject[]; now: number }> = ({
  projects,
  now,
}) => {
  if (projects.length === 0) return null;
  return (
    <section className="space-y-1.5">
      <div className="flex items-center gap-1.5 text-[10px] font-semibold text-ps-muted uppercase tracking-wider">
        <Clock size={11} />
        <span>Recent Documents</span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
        {projects.slice(0, 6).map((project) => (
          <button
            key={project.path}
            type="button"
            onClick={() => void openProjectFromPath(project.path)}
            className="flex items-center gap-2 p-2 rounded-[6px] bg-ps-panel hover:bg-ps-hover border border-ps-border text-left transition-colors group"
          >
            <div className="w-7 h-7 rounded-[4px] bg-ps-surface border border-ps-border flex items-center justify-center text-ps-muted group-hover:text-ps-active flex-shrink-0">
              <FileBox size={13} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-medium text-ps-text truncate">{project.title}</div>
              <div className="text-[10px] text-ps-muted truncate" title={project.path}>
                {project.path.split('/').pop()} · {formatRelativeTime(project.lastOpenedAt, now)}
              </div>
            </div>
          </button>
        ))}
      </div>
    </section>
  );
};

interface Props {
  presets: DocumentPreset[];
  searchQuery: string;
  onSelectPreset: (preset: DocumentPreset) => void;
  onNewCustomDoc: () => void;
}

export const HomePresetGrid: React.FC<Props> = ({
  presets,
  searchQuery,
  onSelectPreset,
  onNewCustomDoc,
}) => {
  return (
    <section className="space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-semibold text-ps-muted uppercase tracking-wider">
          Quick Start Templates
        </span>
        <button
          type="button"
          onClick={onNewCustomDoc}
          className="text-[10px] font-medium text-ps-active hover:underline"
        >
          Custom Size…
        </button>
      </div>

      {presets.length === 0 ? (
        <div className="py-8 rounded-[6px] bg-ps-panel border border-ps-border text-center text-[11px] text-ps-muted">
          No presets match &ldquo;{searchQuery}&rdquo;.
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
          {presets.map((preset) => {
            const maxBox = 40;
            const scale = Math.min(maxBox / preset.width, maxBox / preset.height);
            const thumbW = Math.max(14, Math.round(preset.width * scale));
            const thumbH = Math.max(14, Math.round(preset.height * scale));

            return (
              <button
                key={preset.name}
                type="button"
                onClick={() => onSelectPreset(preset)}
                className="flex flex-col rounded-[6px] bg-ps-panel hover:bg-ps-hover border border-ps-border hover:border-ps-active/70 overflow-hidden text-left transition-colors group"
              >
                <div className="w-full h-14 bg-ps-pasteboard/80 border-b border-ps-border-subtle flex items-center justify-between px-3">
                  <div className="flex-1 flex items-center justify-center">
                    <div
                      style={{ width: `${thumbW}px`, height: `${thumbH}px` }}
                      className="bg-white border border-black/25 shadow-sm group-hover:border-ps-active transition-colors"
                    />
                  </div>
                  <span className="text-[9px] font-mono text-ps-dim">
                    {formatAspectBadge(preset.width, preset.height)}
                  </span>
                </div>

                <div className="px-2.5 py-2 space-y-0.5">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-[11px] font-medium text-ps-text truncate">
                      {preset.name}
                    </span>
                    <span className="text-[9px] font-mono uppercase text-ps-muted bg-ps-surface px-1 py-0.5 rounded-[3px] border border-ps-border leading-none flex-shrink-0">
                      {preset.category}
                    </span>
                  </div>
                  <div className="text-[10px] font-mono text-ps-muted">
                    {preset.width} × {preset.height} px · {preset.dpi ?? 72} DPI
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
};
