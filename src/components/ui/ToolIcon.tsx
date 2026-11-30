import React from 'react';
import {
  Move,
  Scan,
  Lasso,
  Paintbrush,
  Eraser,
  Flame,
  Droplet,
  Square,
  Type,
  Sun,
  Moon,
  Blend,
  PaintBucket,
  Pipette,
  Hand,
  ZoomIn,
  Crop,
} from 'lucide-react';

interface ToolIconProps {
  name: string;
  size?: number;
  className?: string;
}

export const ToolIcon: React.FC<ToolIconProps> = ({ name, size = 15, className }) => {
  switch (name) {
    case 'Move':
      return <Move size={size} className={className} />;
    case 'Scan':
      return <Scan size={size} className={className} />;
    case 'Lasso':
      return <Lasso size={size} className={className} />;
    case 'Crop':
      return <Crop size={size} className={className} />;
    case 'Paintbrush':
      return <Paintbrush size={size} className={className} />;
    case 'Eraser':
      return <Eraser size={size} className={className} />;
    case 'Flame':
      return <Flame size={size} className={className} />;
    case 'Droplet':
      return <Droplet size={size} className={className} />;
    case 'Square':
      return <Square size={size} className={className} />;
    case 'Type':
      return <Type size={size} className={className} />;
    case 'Sun':
      return <Sun size={size} className={className} />;
    case 'Moon':
      return <Moon size={size} className={className} />;
    case 'Blend':
      return <Blend size={size} className={className} />;
    case 'PaintBucket':
      return <PaintBucket size={size} className={className} />;
    case 'Pipette':
      return <Pipette size={size} className={className} />;
    case 'Hand':
      return <Hand size={size} className={className} />;
    case 'ZoomIn':
      return <ZoomIn size={size} className={className} />;
    default:
      return <Paintbrush size={size} className={className} />;
  }
};
