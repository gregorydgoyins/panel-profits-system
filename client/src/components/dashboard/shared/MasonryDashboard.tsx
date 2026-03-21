import { ReactNode, useMemo } from 'react';
import { motion } from 'framer-motion';

interface MasonryWidget {
  id: string;
  component: ReactNode;
  size?: string;
  priority?: number;
}

interface MasonryDashboardProps {
  widgets: MasonryWidget[];
  gap?: number;
}

interface PlacedWidget {
  widget: MasonryWidget;
  cols: number;
  rows: number;
  colStart: number;
  rowStart: number;
}

const GRID_COLS = 12;
const BASE_ROW_HEIGHT = 140;

const SIZE_TO_COLS: Record<string, number> = {
  'full': 12,
  'threeQuarters': 9,
  'twoThirds': 8,
  'half': 6,
  'third': 4,
  'quarter': 3,
};

const SIZE_TO_ROWS: Record<string, number> = {
  'full': 3,
  'threeQuarters': 3,
  'twoThirds': 3,
  'half': 3,
  'third': 3,
  'quarter': 3,
};

const SPECIAL_WIDGETS: Record<string, { cols: number; rows: number }> = {
  'streaming-ticker': { cols: 12, rows: 2 },
  'marquee-news': { cols: 12, rows: 1 },
  'cta-band': { cols: 12, rows: 1 },
  'narrative-intel': { cols: 6, rows: 3 },
  'creator-lineage': { cols: 6, rows: 3 },
  'character-momentum': { cols: 6, rows: 3 },
  'first-appearances': { cols: 6, rows: 3 },
  'grail-vault': { cols: 6, rows: 3 },
};

function getWidgetDimensions(widget: MasonryWidget): { cols: number; rows: number } {
  const special = SPECIAL_WIDGETS[widget.id];
  if (special) {
    return { cols: special.cols, rows: special.rows };
  }
  
  if (widget.size) {
    return {
      cols: SIZE_TO_COLS[widget.size] || 4,
      rows: SIZE_TO_ROWS[widget.size] || 3,
    };
  }
  
  return { cols: 4, rows: 3 };
}

function computeBandLayout(widgets: MasonryWidget[]): PlacedWidget[] {
  const placed: PlacedWidget[] = [];
  
  const widgetsWithDims = widgets.map(widget => ({
    widget,
    ...getWidgetDimensions(widget),
    priority: widget.priority ?? 50,
  }));
  
  const sortedWidgets = [...widgetsWithDims].sort((a, b) => a.priority - b.priority);
  
  let currentRow = 0;
  let currentCol = 0;
  let currentBandHeight = 0;
  
  for (const { widget, cols, rows } of sortedWidgets) {
    if (currentCol + cols > GRID_COLS) {
      currentRow += currentBandHeight;
      currentCol = 0;
      currentBandHeight = 0;
    }
    
    placed.push({
      widget,
      cols,
      rows,
      colStart: currentCol,
      rowStart: currentRow,
    });
    
    currentCol += cols;
    currentBandHeight = Math.max(currentBandHeight, rows);
    
    if (currentCol >= GRID_COLS) {
      currentRow += currentBandHeight;
      currentCol = 0;
      currentBandHeight = 0;
    }
  }
  
  return placed;
}

export function MasonryDashboard({ widgets, gap = 8 }: MasonryDashboardProps) {
  const placedWidgets = useMemo(() => computeBandLayout(widgets), [widgets]);

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.02,
        delayChildren: 0.05
      }
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 10, scale: 0.98 },
    visible: { 
      opacity: 1, 
      y: 0,
      scale: 1,
      transition: {
        type: 'spring',
        stiffness: 200,
        damping: 25
      }
    }
  };

  const autoHeightWidgets = new Set(['streaming-ticker', 'marquee-news', 'cta-band']);
  
  return (
    <motion.div
      className="w-full"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      style={{
        display: 'grid',
        gridTemplateColumns: `repeat(${GRID_COLS}, 1fr)`,
        gridAutoRows: `${BASE_ROW_HEIGHT}px`,
        gap: `${gap}px`,
        padding: '0',
      }}
    >
      {placedWidgets.map((placed) => {
        const isFullWidth = placed.cols === 12;
        const isAutoHeight = autoHeightWidgets.has(placed.widget.id);
        
        return (
          <motion.div
            key={placed.widget.id}
            variants={itemVariants}
            className={`relative ${isAutoHeight ? '' : 'overflow-hidden'} rounded-lg`}
            style={{
              gridColumn: `${placed.colStart + 1} / span ${placed.cols}`,
              gridRow: `${placed.rowStart + 1} / span ${placed.rows}`,
            }}
            whileHover={isFullWidth ? undefined : { 
              scale: 1.008, 
              zIndex: 20,
              boxShadow: '0 8px 32px rgba(16, 185, 129, 0.12)'
            }}
            transition={{ type: 'spring', stiffness: 400, damping: 30 }}
          >
            <div className={`w-full ${isAutoHeight ? '' : 'h-full'} flex flex-col`}>
              {placed.widget.component}
            </div>
          </motion.div>
        );
      })}
    </motion.div>
  );
}
