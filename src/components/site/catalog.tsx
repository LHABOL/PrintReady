import { Calculator, FileImage, Grid3x3, Ruler, Scissors, type LucideIcon } from 'lucide-react';
import type { ToolId } from '@/i18n/routes';

export interface ToolMeta {
  id: ToolId;
  icon: LucideIcon;
  category: 'dimensions' | 'preparation' | 'print' | 'pdf';
  nav: 'image' | 'print' | 'pdf';
  tier: 'free';
  related: ToolId[];
}

export const TOOL_META: Record<ToolId, ToolMeta> = {
  resize: { id: 'resize', icon: Ruler, category: 'dimensions', nav: 'image', tier: 'free', related: ['dpi', 'labels', 'pdf'] },
  labels: { id: 'labels', icon: Grid3x3, category: 'print', nav: 'print', tier: 'free', related: ['trim', 'resize', 'pdf'] },
  trim: { id: 'trim', icon: Scissors, category: 'preparation', nav: 'image', tier: 'free', related: ['labels', 'resize'] },
  dpi: { id: 'dpi', icon: Calculator, category: 'preparation', nav: 'print', tier: 'free', related: ['resize', 'labels'] },
  pdf: { id: 'pdf', icon: FileImage, category: 'pdf', nav: 'pdf', tier: 'free', related: ['labels', 'resize'] },
};

/** Homepage order (spec §9.5). The "print multiple images" card maps to the label sheet tool. */
export const POPULAR: ToolId[] = ['resize', 'labels', 'trim', 'dpi', 'pdf'];
