import { CATEGORIES, CategoryId } from '../config/categories';
import styles from './NavBar.module.css';

interface NavBarProps {
  activeCategory?: CategoryId;
  onCategoryClick?: (id: CategoryId) => void;
}

export function NavBar({ activeCategory = 'dashboard', onCategoryClick }: NavBarProps) {
  return (
    <nav className={styles.nav}>
      <div className={styles.items}>
        {CATEGORIES.map((category) => (
          <button
            key={category.id}
            className={`${styles.item} ${category.colorClass} ${activeCategory === category.id ? styles.active : ''}`}
            onClick={() => onCategoryClick?.(category.id)}
          >
            <span className={styles.label}>{category.label}</span>
            <span className={styles.indicator}></span>
          </button>
        ))}
      </div>
    </nav>
  );
}
