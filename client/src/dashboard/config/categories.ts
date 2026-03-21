export type CategoryId = 
  | 'dashboard'
  | 'markets'
  | 'portfolio'
  | 'news'
  | 'research'
  | 'learn'
  | 'analytics';

export interface Category {
  id: CategoryId;
  label: string;
  colorClass: string;
}

export const CATEGORIES: Category[] = [
  { id: 'dashboard', label: 'Dashboard', colorClass: 'category-dashboard' },
  { id: 'markets', label: 'Markets', colorClass: 'category-markets' },
  { id: 'portfolio', label: 'Portfolio', colorClass: 'category-portfolio' },
  { id: 'news', label: 'News', colorClass: 'category-news' },
  { id: 'research', label: 'Research', colorClass: 'category-research' },
  { id: 'learn', label: 'Learn', colorClass: 'category-learn' },
  { id: 'analytics', label: 'Analytics', colorClass: 'category-analytics' },
];

export const getCategoryById = (id: CategoryId): Category | undefined => {
  return CATEGORIES.find(cat => cat.id === id);
};
