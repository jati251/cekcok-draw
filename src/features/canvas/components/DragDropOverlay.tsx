import React from 'react';
import { Upload } from 'lucide-react';

interface Props {
  isDraggingOver: boolean;
  hasDocument: boolean;
}

export const DragDropOverlay: React.FC<Props> = ({ isDraggingOver, hasDocument }) => {
  if (!isDraggingOver) return null;

  return (
    <div className="absolute inset-0 z-50 pointer-events-none flex items-center justify-center bg-ps-active/15 backdrop-blur-[2px] border-2 border-dashed border-ps-active m-2 rounded-lg">
      <div className="bg-ps-surface border border-ps-border px-5 py-4 rounded-lg shadow-studio flex flex-col items-center gap-2 text-center">
        <Upload size={22} className="text-ps-active" />
        <div className="text-[13px] font-semibold text-ps-text">
          {hasDocument ? 'Drop to Import as New Layer' : 'Drop to Open Document'}
        </div>
        <div className="text-[11px] text-ps-muted">Supports PNG, JPEG, WebP, PSD, and .cdraw</div>
      </div>
    </div>
  );
};
