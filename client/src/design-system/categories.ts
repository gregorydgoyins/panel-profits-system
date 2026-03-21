export const DATA_CATEGORIES = {
  MARKET: 'market',
  PORTFOLIO: 'portfolio', 
  INTELLIGENCE: 'intelligence',
  NARRATIVE: 'narrative',
  IDENTITY: 'identity',
  NEWS: 'news',
  LEARNING: 'learning',
  ACTION: 'action',
} as const;

export type DataCategory = typeof DATA_CATEGORIES[keyof typeof DATA_CATEGORIES];

export const CATEGORY_COLORS: Record<DataCategory, { 
  primary: string; 
  primaryRGB: string;
  secondary: string;
  secondaryRGB: string;
}> = {
  market: {
    primary: '#3B82F6',
    primaryRGB: '59, 130, 246',
    secondary: '#1E40AF',
    secondaryRGB: '30, 64, 175',
  },
  portfolio: {
    primary: '#FB923C',
    primaryRGB: '251, 146, 60',
    secondary: '#C2410C',
    secondaryRGB: '194, 65, 12',
  },
  intelligence: {
    primary: '#8B5CF6',
    primaryRGB: '139, 92, 246',
    secondary: '#5B21B6',
    secondaryRGB: '91, 33, 182',
  },
  narrative: {
    primary: '#EC4899',
    primaryRGB: '236, 72, 153',
    secondary: '#9D174D',
    secondaryRGB: '157, 23, 77',
  },
  identity: {
    primary: '#A855F7',
    primaryRGB: '168, 85, 247',
    secondary: '#7C3AED',
    secondaryRGB: '124, 58, 237',
  },
  news: {
    primary: '#22C55E',
    primaryRGB: '34, 197, 94',
    secondary: '#15803D',
    secondaryRGB: '21, 128, 61',
  },
  learning: {
    primary: '#06B6D4',
    primaryRGB: '6, 182, 212',
    secondary: '#0E7490',
    secondaryRGB: '14, 116, 144',
  },
  action: {
    primary: '#EF4444',
    primaryRGB: '239, 68, 68',
    secondary: '#B91C1C',
    secondaryRGB: '185, 28, 28',
  },
};

export function getCategoryColor(category: DataCategory) {
  return CATEGORY_COLORS[category] || CATEGORY_COLORS.market;
}
