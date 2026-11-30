import React from 'react';
import { useToastStore, ToastType } from '@/stores/toastStore';
import { useShallow } from 'zustand/react/shallow';
import { Info, CheckCircle2, AlertTriangle, AlertCircle, X } from 'lucide-react';

const icons: Record<ToastType, React.ReactNode> = {
  info: <Info size={14} className="text-ps-active" />,
  success: <CheckCircle2 size={14} className="text-emerald-500" />,
  warning: <AlertTriangle size={14} className="text-amber-500" />,
  error: <AlertCircle size={14} className="text-red-500" />,
};

const accents: Record<ToastType, string> = {
  info: 'border-l-ps-active',
  success: 'border-l-emerald-500',
  warning: 'border-l-amber-500',
  error: 'border-l-red-500',
};

export const ToastContainer: React.FC = () => {
  const { toasts, removeToast } = useToastStore(
    useShallow((s) => ({ toasts: s.toasts, removeToast: s.removeToast }))
  );

  if (toasts.length === 0) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-8 right-3 z-50 flex flex-col gap-1.5 pointer-events-none select-none max-w-xs w-full"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`pointer-events-auto bg-ps-surface/95 border border-ps-border border-l-2 ${accents[t.type]} rounded-md shadow-popover px-3 py-2 flex items-start gap-2.5 text-ps-text`}
        >
          <div className="flex-shrink-0 mt-0.5">{icons[t.type]}</div>
          <div className="flex-1 min-w-0">
            <div className="text-[11px] font-semibold text-ps-text truncate">{t.title}</div>
            {t.message && (
              <p className="text-[11px] text-ps-muted mt-0.5 leading-snug">{t.message}</p>
            )}
          </div>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => removeToast(t.id)}
            className="p-0.5 text-ps-muted hover:text-ps-text rounded hover:bg-ps-hover transition-colors"
          >
            <X size={12} />
          </button>
        </div>
      ))}
    </div>
  );
};
