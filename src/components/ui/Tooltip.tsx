import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';

interface TooltipProps {
  content: string;
  shortcut?: string;
  position?: 'top' | 'bottom' | 'left' | 'right';
  children: React.ReactNode;
  delayMs?: number;
}

export const Tooltip: React.FC<TooltipProps> = ({
  content,
  shortcut,
  position = 'bottom',
  children,
  delayMs = 300,
}) => {
  const [visible, setVisible] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const triggerRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const calculatePosition = () => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    let top = 0;
    let left = 0;

    switch (position) {
      case 'top':
        top = rect.top - 6;
        left = rect.left + rect.width / 2;
        break;
      case 'bottom':
        top = rect.bottom + 6;
        left = rect.left + rect.width / 2;
        break;
      case 'left':
        top = rect.top + rect.height / 2;
        left = rect.left - 6;
        break;
      case 'right':
        top = rect.top + rect.height / 2;
        left = rect.right + 6;
        break;
    }
    setCoords({ top, left });
  };

  const show = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      calculatePosition();
      setVisible(true);
    }, delayMs);
  };

  const hide = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setVisible(false);
  };

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const translateClasses = {
    top: '-translate-x-1/2 -translate-y-full',
    bottom: '-translate-x-1/2 translate-y-0',
    left: '-translate-x-full -translate-y-1/2',
    right: 'translate-x-0 -translate-y-1/2',
  }[position];

  return (
    <div
      ref={triggerRef}
      className="inline-flex items-center justify-center"
      onMouseEnter={show}
      onMouseLeave={hide}
      onMouseDown={hide}
      onFocus={show}
      onBlur={hide}
    >
      {React.isValidElement<React.HTMLAttributes<HTMLElement>>(children) &&
      typeof children.type === 'string' &&
      ['button', 'input', 'a'].includes(children.type)
        ? React.cloneElement(children, { 'aria-label': children.props['aria-label'] ?? content })
        : children}
      {visible &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="tooltip"
            style={{ top: `${coords.top}px`, left: `${coords.left}px` }}
            className={`fixed z-[9999] pointer-events-none whitespace-nowrap bg-ps-surface border border-ps-border text-ps-text text-[11px] font-medium px-2 py-1 rounded-[5px] shadow-popover flex items-center gap-1.5 ${translateClasses}`}
          >
            <span>{content}</span>
            {shortcut && (
              <kbd className="px-1 py-0.5 bg-ps-panel text-ps-muted font-mono text-[10px] leading-none rounded border border-ps-border">
                {shortcut}
              </kbd>
            )}
          </div>,
          document.body
        )}
    </div>
  );
};
