import type { ComponentType } from 'react';
import { CategoryId } from './categories';

export type WidgetSize = 'S' | 'M' | 'L' | 'XL';

export interface WidgetContract {
  id: string;
  category: CategoryId;
  size: WidgetSize;
  title: string;
  component: ComponentType;
  canInterrupt: boolean;
}

export const WIDGET_SIZE_CLASSES: Record<WidgetSize, string> = {
  S: 'widget-size-s',
  M: 'widget-size-m',
  L: 'widget-size-l',
  XL: 'widget-size-xl',
};
