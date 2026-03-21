import { HotCoversWidget } from '@/components/dashboard/comics/HotCoversWidget';
import { ComicOfTheDayWidget } from '@/components/dashboard/comics/ComicOfTheDayWidget';
import { TopComicsGalleryWidget } from '@/components/dashboard/comics/TopComicsGalleryWidget';
import { ComicSeriesHotWidget } from '@/components/dashboard/comics/ComicSeriesHotWidget';
import { GrailVaultWidget } from '@/components/dashboard/comics/GrailVaultWidget';
import { KeyIssueShowcaseWidget } from '@/components/dashboard/comics/KeyIssueShowcaseWidget';
import styles from './Playfield.module.css';

export function Playfield() {
  return (
    <section className={styles.playfield}>
      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4 p-4">
        <div className="xl:col-span-2 h-[400px]">
          <HotCoversWidget />
        </div>
        
        <div className="h-[400px]">
          <ComicOfTheDayWidget />
        </div>
        
        <div className="h-[400px]">
          <KeyIssueShowcaseWidget />
        </div>
        
        <div className="h-[400px]">
          <GrailVaultWidget />
        </div>
        
        <div className="h-[400px]">
          <ComicSeriesHotWidget />
        </div>
        
        <div className="xl:col-span-3 h-[450px]">
          <TopComicsGalleryWidget />
        </div>
      </div>
    </section>
  );
}
