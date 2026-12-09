import React from 'react';
import { ToolOptionsBar } from '@/features/system/components/ToolOptionsBar';
import { ToolBar } from '@/features/system/components/ToolBar';
import { CanvasViewport } from '@/features/canvas/components/CanvasViewport';
import { StudioSidebar } from '@/features/system/components/StudioSidebar';
import { StatusBar } from '@/features/system/components/StatusBar';

interface StudioWorkspaceProps {
  onOpenHelp: () => void;
  onOpenExport: () => void;
  onOpenUpdateModal: () => void;
}

export const StudioWorkspace: React.FC<StudioWorkspaceProps> = ({
  onOpenHelp,
  onOpenExport,
  onOpenUpdateModal,
}) => (
  <>
    <ToolOptionsBar onOpenHelp={onOpenHelp} onOpenExport={onOpenExport} />
    <div className="flex flex-1 overflow-hidden relative">
      <ToolBar />
      <CanvasViewport />
      <StudioSidebar />
    </div>
    <StatusBar onOpenUpdateModal={onOpenUpdateModal} />
  </>
);

export default StudioWorkspace;
