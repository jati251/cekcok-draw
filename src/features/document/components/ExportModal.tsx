import React, { useState, useMemo, useId } from 'react';
import { useDocumentStore } from '@/stores/documentStore';
import {
  compositeAndDownloadDocument,
  compositeVisibleLayersToCanvas,
  ExportFormat,
} from '@/features/document/utils/export';
import { NativeDialog } from '@/components/ui/NativeDialog';
import { toast } from '@/stores/toastStore';
import { X, Download, FileImage, Layers } from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

const FORMATS: {
  id: ExportFormat;
  label: string;
  desc: string;
  badge: string;
}[] = [
  { id: 'psd', label: 'Photoshop PSD', desc: 'Layered RGB document', badge: 'Layers' },
  { id: 'pdf', label: 'PDF Document', desc: 'Flattened print resolution', badge: 'Print' },
  { id: 'png', label: 'PNG Image', desc: 'Lossless with alpha channel', badge: 'Lossless' },
  { id: 'jpeg', label: 'JPEG Photo', desc: 'Compressed photo raster', badge: 'Lossy' },
  { id: 'webp', label: 'WebP Image', desc: 'High-efficiency modern raster', badge: 'Modern' },
  { id: 'bmp', label: 'BMP Bitmap', desc: 'Uncompressed 24-bit bitmap', badge: 'Raw' },
  { id: 'tiff', label: 'TIFF Print', desc: 'Publishing raster format', badge: 'Print' },
  { id: 'svg', label: 'SVG Wrapper', desc: 'Vector container with raster', badge: 'Vector' },
  { id: 'cdraw', label: 'Cekcok Project', desc: 'Native multi-layer archive', badge: 'Project' },
];

export const ExportModal: React.FC<Props> = ({ isOpen, onClose }) => {
  const doc = useDocumentStore((state) => state.doc);
  const titleId = useId();
  const [exporting, setExporting] = useState(false);
  const [format, setFormat] = useState<ExportFormat>('png');
  const [quality, setQuality] = useState(0.92);
  const [transparentBg, setTransparentBg] = useState(true);

  const previewUrl = useMemo(() => {
    if (!isOpen || !doc) return null;
    try {
      const isTransparent =
        (format === 'png' || format === 'webp' || format === 'svg' || format === 'tiff') &&
        transparentBg;
      return compositeVisibleLayersToCanvas(doc, isTransparent, 160).toDataURL('image/png');
    } catch {
      return null;
    }
  }, [isOpen, doc, format, transparentBg]);

  if (!isOpen || !doc) return null;

  const handleExport = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      await compositeAndDownloadDocument(doc, {
        format,
        quality,
        transparentBg: ['png', 'webp', 'svg', 'tiff', 'psd'].includes(format) && transparentBg,
      });
      onClose();
    } catch (error) {
      toast.error('Export failed', String(error));
    } finally {
      setExporting(false);
    }
  };

  const selectedFormatObj = FORMATS.find((f) => f.id === format) || FORMATS[0];

  return (
    <NativeDialog isOpen={isOpen} onClose={onClose} labelledBy={titleId}>
      <div className="max-h-[88vh] w-[540px] max-w-[94vw] bg-ps-panel border border-ps-border rounded-lg shadow-studio flex flex-col overflow-hidden text-ps-text">
        <div className="h-10 px-4 bg-ps-header border-b border-ps-border flex items-center justify-between flex-shrink-0">
          <h1 id={titleId} className="flex items-center gap-2 text-[12px] font-semibold">
            <Download size={14} className="text-ps-active" />
            <span>Export Document</span>
          </h1>
          <button
            type="button"
            aria-label="Close dialog"
            onClick={onClose}
            className="text-ps-muted hover:text-ps-text p-1 rounded hover:bg-ps-hover transition-colors"
          >
            <X size={14} />
          </button>
        </div>

        <div className="p-4 space-y-3.5 overflow-y-auto flex-1">
          <div className="flex gap-3.5">
            <div className="flex-1 space-y-1">
              <div className="text-[10px] font-semibold text-ps-muted uppercase tracking-wider mb-1.5">
                Format
              </div>
              <div className="space-y-1 max-h-[280px] overflow-y-auto pr-1">
                {FORMATS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFormat(f.id)}
                    className={`w-full px-2.5 py-1.5 rounded-[5px] border text-left flex items-center justify-between transition-colors ${
                      format === f.id
                        ? 'border-ps-active bg-ps-active/10'
                        : 'border-ps-border bg-ps-surface hover:bg-ps-hover'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <FileImage
                        size={14}
                        className={format === f.id ? 'text-ps-active' : 'text-ps-muted'}
                      />
                      <div className="min-w-0">
                        <div className="text-[12px] font-medium text-ps-text truncate">
                          {f.label}
                        </div>
                        <div className="text-[10px] text-ps-muted truncate">{f.desc}</div>
                      </div>
                    </div>
                    <span className="text-[9px] uppercase font-mono text-ps-muted px-1.5 py-0.5 bg-ps-panel rounded border border-ps-border flex-shrink-0 ml-2">
                      {f.badge}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="w-[176px] flex flex-col justify-between flex-shrink-0">
              <div>
                <div className="text-[10px] font-semibold text-ps-muted uppercase tracking-wider mb-1.5">
                  Preview
                </div>
                <div className="w-full h-[156px] border border-ps-border rounded-[5px] flex items-center justify-center p-2 viewport-checkerboard overflow-hidden">
                  {previewUrl ? (
                    <img
                      src={previewUrl}
                      alt="Export Preview"
                      className="max-h-full max-w-full object-contain shadow-sm"
                    />
                  ) : (
                    <span className="text-[11px] text-ps-muted">Preview unavailable</span>
                  )}
                </div>
              </div>

              <div className="p-2.5 bg-ps-surface border border-ps-border rounded-[5px] space-y-1 text-[11px] text-ps-muted mt-2">
                <div className="flex justify-between">
                  <span>Size</span>
                  <span className="text-ps-text font-mono">
                    {doc.width}×{doc.height}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Layers</span>
                  <span className="text-ps-text font-mono flex items-center gap-1">
                    <Layers size={10} /> {doc.layers.length}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Color</span>
                  <span className="text-ps-text">sRGB 8-bit</span>
                </div>
              </div>
            </div>
          </div>

          {(format === 'jpeg' || format === 'webp') && (
            <div className="p-2.5 bg-ps-surface border border-ps-border rounded-[5px] space-y-1.5">
              <div className="flex justify-between items-center text-[11px]">
                <span className="font-medium text-ps-text">Quality</span>
                <span className="font-mono text-ps-muted">{Math.round(quality * 100)}%</span>
              </div>
              <input
                type="range"
                min="0.1"
                max="1.0"
                step="0.01"
                value={quality}
                onChange={(e) => setQuality(Number(e.target.value))}
                className="w-full"
              />
            </div>
          )}

          {(format === 'png' || format === 'webp' || format === 'svg' || format === 'tiff') && (
            <label className="p-2.5 bg-ps-surface border border-ps-border rounded-[5px] flex items-center justify-between cursor-pointer">
              <div>
                <span className="block text-[11px] font-medium text-ps-text">
                  Preserve Transparency
                </span>
                <span className="block text-[10px] text-ps-muted">
                  Export transparent regions without white fill
                </span>
              </div>
              <input
                type="checkbox"
                checked={transparentBg}
                onChange={(e) => setTransparentBg(e.target.checked)}
              />
            </label>
          )}
        </div>

        <div className="px-4 py-3 bg-ps-header border-t border-ps-border flex justify-end gap-2 flex-shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 h-8 border border-ps-border bg-ps-surface hover:bg-ps-hover rounded-[5px] text-[12px] font-medium text-ps-text transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void handleExport()}
            disabled={exporting}
            className="px-4 h-8 bg-ps-active hover:bg-ps-active-hover disabled:opacity-50 text-white rounded-[5px] text-[12px] font-medium flex items-center gap-1.5 transition-colors"
          >
            <Download size={12} />
            <span>
              {exporting ? 'Exporting…' : `Export ${selectedFormatObj.label.split(' ')[0]}`}
            </span>
          </button>
        </div>
      </div>
    </NativeDialog>
  );
};
