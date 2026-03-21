import { ReactNode } from 'react';
import { Eye } from 'lucide-react';
import {
  WelcomeBanner,
  NewsTicker,
  AssetTicker,
  NavBar,
  MarketClocks,
} from '../dashboard/broadcast';
import { Footer } from '../dashboard/Footer';
import styles from '../dashboard/AppShell.module.css';

interface IntelligenceLayoutProps {
  children: ReactNode;
}

export function IntelligenceLayout({ children }: IntelligenceLayoutProps) {
  return (
    <div className={styles.shell}>
      <div className={styles.broadcastStack}>
        <WelcomeBanner />
        <NewsTicker />
        <AssetTicker />
        <NavBar 
          activeCategory="analytics" 
          onCategoryClick={() => {}} 
        />
        <MarketClocks />
      </div>
      
      <div 
        className="sticky top-0 z-40 bg-black/95 border-b px-4 py-2 flex items-center justify-center gap-2"
        style={{ borderColor: 'rgba(139, 92, 246, 0.3)' }}
      >
        <Eye className="w-3 h-3 text-violet-400/70" />
        <span 
          className="text-[10px] uppercase tracking-[0.3em] font-light"
          style={{ color: 'rgba(139, 92, 246, 0.6)' }}
        >
          Observation Only — No Trade Actions Available
        </span>
        <Eye className="w-3 h-3 text-violet-400/70" />
      </div>
      
      <main 
        className={styles.main}
        style={{ 
          borderLeft: '2px solid rgba(139, 92, 246, 0.15)',
          borderRight: '2px solid rgba(139, 92, 246, 0.15)',
        }}
      >
        <div className="px-4 py-6">
          {children}
        </div>
      </main>
      
      <Footer />
    </div>
  );
}
