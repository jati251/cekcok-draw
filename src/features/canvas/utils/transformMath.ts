import { TransformState, WarpCorners } from '@/types';

export type TransformDragMode =
  | 'move'
  | 'rotate'
  | 'nw'
  | 'n'
  | 'ne'
  | 'e'
  | 'se'
  | 's'
  | 'sw'
  | 'w'
  | 'warp-tl'
  | 'warp-tr'
  | 'warp-bl'
  | 'warp-br';

export const WARP_CORNER_KEYS: Partial<Record<TransformDragMode, keyof WarpCorners>> = {
  'warp-tl': 'topLeft',
  'warp-tr': 'topRight',
  'warp-bl': 'bottomLeft',
  'warp-br': 'bottomRight',
};

export const SCALE_HANDLES: Array<{
  mode: TransformDragMode;
  left: number | string;
  top: number | string;
  cursor: string;
  title?: string;
}> = [
  { mode: 'nw', left: 0, top: 0, cursor: 'cursor-nwse-resize' },
  {
    mode: 'n',
    left: '50%',
    top: 0,
    cursor: 'cursor-ns-resize',
    title: 'Drag to scale · Ctrl/⌘+drag to skew X',
  },
  { mode: 'ne', left: '100%', top: 0, cursor: 'cursor-nesw-resize' },
  {
    mode: 'e',
    left: '100%',
    top: '50%',
    cursor: 'cursor-ew-resize',
    title: 'Drag to scale · Ctrl/⌘+drag to skew Y',
  },
  { mode: 'se', left: '100%', top: '100%', cursor: 'cursor-nwse-resize' },
  {
    mode: 's',
    left: '50%',
    top: '100%',
    cursor: 'cursor-ns-resize',
    title: 'Drag to scale · Ctrl/⌘+drag to skew X',
  },
  { mode: 'sw', left: 0, top: '100%', cursor: 'cursor-nesw-resize' },
  {
    mode: 'w',
    left: 0,
    top: '50%',
    cursor: 'cursor-ew-resize',
    title: 'Drag to scale · Ctrl/⌘+drag to skew Y',
  },
];

interface DragUpdateInput {
  dragMode: TransformDragMode;
  init: TransformState;
  current: TransformState;
  clientX: number;
  clientY: number;
  startClientX: number;
  startClientY: number;
  zoom: number;
  viewportRect: { left: number; top: number } | null;
  keepAspect: boolean;
  shiftKey: boolean;
  ctrlOrMetaKey: boolean;
}

export function computeTransformDrag(input: DragUpdateInput): TransformState {
  const {
    dragMode,
    init,
    current,
    clientX,
    clientY,
    startClientX,
    startClientY,
    zoom,
    viewportRect,
    keepAspect,
    shiftKey,
    ctrlOrMetaKey,
  } = input;

  const dx = (clientX - startClientX) / zoom;
  const dy = (clientY - startClientY) / zoom;

  if (dragMode === 'move') {
    return {
      ...current,
      x: Math.round(init.x + dx),
      y: Math.round(init.y + dy),
    };
  }

  if (dragMode === 'rotate') {
    const originLeft = viewportRect?.left ?? 0;
    const originTop = viewportRect?.top ?? 0;
    const centerScreenX = originLeft + (init.x + init.width / 2) * zoom;
    const centerScreenY = originTop + (init.y + init.height / 2) * zoom;
    const rad = Math.atan2(clientY - centerScreenY, clientX - centerScreenX);
    let deg = Math.round((rad * 180) / Math.PI) + 90;
    if (shiftKey) deg = Math.round(deg / 15) * 15;
    return {
      ...current,
      rotation: ((deg % 360) + 360) % 360,
    };
  }

  const cornerKey = WARP_CORNER_KEYS[dragMode];
  if (cornerKey) {
    const initCorner = init.warpCorners[cornerKey];
    return {
      ...current,
      warpCorners: {
        ...current.warpCorners,
        [cornerKey]: {
          dx: Math.round(initCorner.dx + dx),
          dy: Math.round(initCorner.dy + dy),
        },
      },
    };
  }

  if (ctrlOrMetaKey) {
    if (dragMode === 'n' || dragMode === 's') {
      let skew = Math.round(Math.atan2(dx, Math.max(1, init.height / 2)) * (180 / Math.PI));
      if (shiftKey) skew = Math.round(skew / 15) * 15;
      return { ...current, skewX: skew };
    }
    if (dragMode === 'e' || dragMode === 'w') {
      let skew = Math.round(Math.atan2(dy, Math.max(1, init.width / 2)) * (180 / Math.PI));
      if (shiftKey) skew = Math.round(skew / 15) * 15;
      return { ...current, skewY: skew };
    }
  }

  let newW = init.width;
  let newH = init.height;
  let newX = init.x;
  let newY = init.y;

  if (dragMode.includes('e')) newW = Math.max(10, init.width + dx);
  if (dragMode.includes('s')) newH = Math.max(10, init.height + dy);
  if (dragMode.includes('w')) {
    newW = Math.max(10, init.width - dx);
    newX = init.x + (init.width - newW);
  }
  if (dragMode.includes('n')) {
    newH = Math.max(10, init.height - dy);
    newY = init.y + (init.height - newH);
  }

  // Keep aspect ratio while preserving the opposite anchored corner for nw / ne / sw / se
  if (
    (keepAspect || shiftKey) &&
    (dragMode === 'se' || dragMode === 'nw' || dragMode === 'ne' || dragMode === 'sw')
  ) {
    const ratio = init.width / Math.max(1, init.height);
    newH = Math.max(10, newW / ratio);
    if (dragMode.includes('n')) {
      newY = init.y + (init.height - newH);
    }
  }

  return {
    ...current,
    x: Math.round(newX),
    y: Math.round(newY),
    width: Math.round(newW),
    height: Math.round(newH),
  };
}
