import type { ReactNode } from 'react';
import { Category } from '../config/categories';
import styles from './CategoryShell.module.css';

interface CategoryShellProps {
  category: Category;
  children?: ReactNode;
}

export function CategoryShell({ category, children }: CategoryShellProps) {
  return (
    <section className={`${styles.shell} ${category.colorClass} rimlight`}>
      <header className={styles.header}>
        <h3 className={styles.title}>{category.label}</h3>
        <span className={styles.indicator}></span>
      </header>
      <div className={styles.content}>
        {children || (
          <div className={styles.empty}>
            <span>{category.label} widgets placeholder</span>
          </div>
        )}
      </div>
    </section>
  );
}
