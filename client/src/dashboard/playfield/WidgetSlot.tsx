import type { ReactNode } from 'react';
import { WidgetSize, WIDGET_SIZE_CLASSES } from '../config/widgets';
import styles from './WidgetSlot.module.css';

interface WidgetSlotProps {
  title: string;
  size: WidgetSize;
  categoryClass: string;
  children?: ReactNode;
}

export function WidgetSlot({ title, size, categoryClass, children }: WidgetSlotProps) {
  return (
    <div className={`${styles.slot} ${WIDGET_SIZE_CLASSES[size]} ${categoryClass} rimlight`}>
      <div className={styles.header}>
        <span className={styles.title}>{title}</span>
        <span className={styles.size}>{size}</span>
      </div>
      <div className={styles.content}>
        {children || (
          <div className={styles.placeholder}>
            <span>Widget content placeholder</span>
          </div>
        )}
      </div>
    </div>
  );
}
