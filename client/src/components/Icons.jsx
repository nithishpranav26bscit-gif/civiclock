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
  FileBadge2,
  Car,
  Briefcase,
  Home,
  HeartHandshake,
  Hammer,
  FileText,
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

export function ServiceIcon({ name, size = 20 }) {
  switch (name) {
    case 'file-badge':
      return <FileBadge2 size={size} />;
    case 'car':
      return <Car size={size} />;
    case 'droplets':
      return <Droplets size={size} />;
    case 'trash-2':
      return <Trash2 size={size} />;
    case 'briefcase':
      return <Briefcase size={size} />;
    case 'construction':
      return <Construction size={size} />;
    case 'lightbulb':
      return <Lightbulb size={size} />;
    case 'trees':
      return <Trees size={size} />;
    case 'home':
      return <Home size={size} />;
    case 'heart-handshake':
      return <HeartHandshake size={size} />;
    case 'hammer':
      return <Hammer size={size} />;
    case 'volume-2':
      return <Volume2 size={size} />;
    default:
      return <FileText size={size} />;
  }
}
