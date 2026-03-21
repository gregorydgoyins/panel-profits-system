import { ReactNode } from 'react';

interface MosaicLayoutProps {
  children: ReactNode;
  className?: string;
  columns?: 3 | 4 | 6 | 12;
}

/**
 * Mosaic Layout System - TRUE masonry with NO gaps
 * Uses CSS Grid with dense auto-placement to fill all holes
 */
export function MosaicLayout({ children, className = '', columns = 3 }: MosaicLayoutProps) {
  const getGridCols = () => {
    switch (columns) {
      case 12: return 'grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-12';
      case 6: return 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6';
      case 4: return 'grid-cols-1 sm:grid-cols-2 md:grid-cols-4';
      default: return 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3';
    }
  };

  return (
    <div
      className={`grid ${getGridCols()} gap-0 w-full ${className}`}
      style={{
        gridAutoFlow: 'dense',
        gridAutoRows: 'minmax(280px, auto)',
      }}
    >
      {children}
    </div>
  );
}

interface MosaicItemProps {
  children: ReactNode;
  span?: 1 | 2 | 3 | 4 | 6;
  rowSpan?: 1 | 2 | 3;
  className?: string;
}

/**
 * Mosaic Item - Individual widget with pixel-perfect positioning
 * Uses grid-auto-flow: dense to auto-fill gaps
 */
export function MosaicItem({ children, span = 1, rowSpan = 1, className = '' }: MosaicItemProps) {
  const getColSpanClass = () => {
    switch (span) {
      case 6: return 'col-span-1 sm:col-span-2 md:col-span-3 lg:col-span-6';
      case 4: return 'col-span-1 sm:col-span-2 md:col-span-4';
      case 3: return 'col-span-1 md:col-span-2 lg:col-span-3';
      case 2: return 'col-span-1 md:col-span-2';
      default: return 'col-span-1';
    }
  };
  
  const getRowSpanClass = () => {
    switch (rowSpan) {
      case 3: return 'row-span-3';
      case 2: return 'row-span-2';
      default: return 'row-span-1';
    }
  };

  const getMinHeight = () => {
    switch (rowSpan) {
      case 3: return '840px';
      case 2: return '560px';
      default: return '280px';
    }
  };

  return (
    <div
      className={`mosaic-item flex flex-col p-1 ${getColSpanClass()} ${getRowSpanClass()} ${className}`}
      style={{
        minHeight: getMinHeight(),
      }}
    >
      <div className="flex-1 h-full">
        {children}
      </div>
    </div>
  );
}

/**
 * Full-width mosaic section - spans all columns
 */
export function MosaicSection({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div 
      className={`w-full p-1 ${className}`} 
      style={{ gridColumn: '1 / -1' }}
    >
      {children}
    </div>
  );
}

/**
 * Mosaic Row - Explicit row container for precise control
 */
export function MosaicRow({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div 
      className={`contents ${className}`}
      style={{ display: 'contents' }}
    >
      {children}
    </div>
  );
}
