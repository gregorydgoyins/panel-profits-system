import { useState } from 'react';
import { CategoryId } from './config/categories';
import { BroadcastBlock } from './broadcast';
import { Playfield } from './playfield';
import { Footer } from './Footer';
import styles from './AppShell.module.css';

export function AppShell() {
  const [activeCategory, setActiveCategory] = useState<CategoryId>('dashboard');

  return (
    <div className={styles.shell}>
      <main className={styles.main}>
        <BroadcastBlock />
        <Playfield />
      </main>
      
      <Footer />
    </div>
  );
}
