import React from 'react';
import {
  Construction,
  Lightbulb,
  Droplets,
  Trash2,
  Trees,
  TrafficCone,
  Volume2,
  ClipboardList,
} from 'lucide-react';

export function CategoryIcon({ category, size = 16 }) {
  switch (category) {
    case 'roads':
      return <Construction size={size} />;
    case 'lighting':
      return <Lightbulb size={size} />;
    case 'water':
      return <Droplets size={size} />;
    case 'sanitation':
      return <Trash2 size={size} />;
    case 'parks':
      return <Trees size={size} />;
    case 'traffic':
      return <TrafficCone size={size} />;
    case 'noise':
      return <Volume2 size={size} />;
    default:
      return <ClipboardList size={size} />;
  }
}
