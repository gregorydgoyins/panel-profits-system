import React, { useEffect } from 'react';
import { DataCategory, getCategoryColor, DATA_CATEGORIES } from './categories';

interface RimlightCardProps {
  category: DataCategory;
  tier?: 'primary' | 'secondary' | 'tertiary';
  children: React.ReactNode;
  className?: string;
  noPadding?: boolean;
}

const isDev = import.meta.env.DEV;
const VALID_CATEGORIES = Object.values(DATA_CATEGORIES);

export function RimlightCard({ 
  category, 
  tier = 'primary',
  children, 
  className = '',
  noPadding = false,
}: RimlightCardProps) {
  const colors = getCategoryColor(category);
  
  useEffect(() => {
    if (isDev) {
      if (!category) {
        console.error(
          '[Design System] RimlightCard rendered without data-category. ' +
          'All cards MUST declare a category for rimlight styling. ' +
          `Valid categories: ${VALID_CATEGORIES.join(', ')}`
        );
      } else if (!VALID_CATEGORIES.includes(category)) {
        console.error(
          `[Design System] Invalid data-category "${category}". ` +
          `Valid categories: ${VALID_CATEGORIES.join(', ')}`
        );
      }
    }
  }, [category]);
  
  const getTierStyles = () => {
    switch (tier) {
      case 'primary':
        return {
          border: `2px solid rgba(${colors.primaryRGB}, 1)`,
          boxShadow: `0 0 0 1px rgba(${colors.primaryRGB}, 0.3), 0 0 12px rgba(${colors.primaryRGB}, 0.15)`,
        };
      case 'secondary':
        return {
          border: `1px solid rgba(${colors.primaryRGB}, 0.4)`,
          boxShadow: `0 0 8px rgba(${colors.primaryRGB}, 0.1)`,
        };
      case 'tertiary':
        return {
          border: `1px solid rgba(${colors.primaryRGB}, 0.2)`,
          boxShadow: 'none',
        };
      default:
        return {
          border: `2px solid rgba(${colors.primaryRGB}, 1)`,
          boxShadow: `0 0 0 1px rgba(${colors.primaryRGB}, 0.3), 0 0 12px rgba(${colors.primaryRGB}, 0.15)`,
        };
    }
  };
  
  const tierStyles = getTierStyles();
  
  return (
    <div
      data-category={category}
      data-tier={tier}
      className={`bg-black/60 rounded ${className}`}
      style={{
        ...tierStyles,
        transition: 'box-shadow 0.2s ease, border-color 0.2s ease',
        ...(noPadding ? {} : { padding: '16px' }),
      }}
    >
      {children}
    </div>
  );
}

interface RimlightHeaderProps {
  category: DataCategory;
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  actions?: React.ReactNode;
}

export function RimlightHeader({ 
  category, 
  title, 
  subtitle,
  icon,
  actions,
}: RimlightHeaderProps) {
  const colors = getCategoryColor(category);
  
  return (
    <div 
      className="flex items-center justify-between pb-3 mb-4"
      style={{ borderBottom: `1px solid rgba(${colors.primaryRGB}, 0.2)` }}
    >
      <div className="flex items-center gap-3">
        {icon && (
          <div 
            className="w-8 h-8 rounded flex items-center justify-center"
            style={{ backgroundColor: `rgba(${colors.primaryRGB}, 0.15)` }}
          >
            <span style={{ color: colors.primary }}>{icon}</span>
          </div>
        )}
        <div>
          <h3 
            className="text-sm font-light tracking-wide"
            style={{ color: colors.primary }}
          >
            {title}
          </h3>
          {subtitle && (
            <p className="text-[10px] text-zinc-500 uppercase tracking-wider mt-0.5">
              {subtitle}
            </p>
          )}
        </div>
      </div>
      {actions && <div>{actions}</div>}
    </div>
  );
}

interface RimlightSectionProps {
  category: DataCategory;
  children: React.ReactNode;
  className?: string;
}

export function RimlightSection({ category, children, className = '' }: RimlightSectionProps) {
  const colors = getCategoryColor(category);
  
  return (
    <div
      data-category={category}
      className={`relative ${className}`}
      style={{
        borderLeft: `2px solid rgba(${colors.primaryRGB}, 0.4)`,
        paddingLeft: '16px',
      }}
    >
      {children}
    </div>
  );
}
