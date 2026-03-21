import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"
import { resolveAssetType, type DisplayUnit } from '@/shared/utils/tickerTypeResolver';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatPrice(value: number | string | null | undefined): string {
  if (value === null || value === undefined) return '$0.00';
  const num = typeof value === 'string' ? parseFloat(value) : value;
  if (isNaN(num)) return '$0.00';
  return `$${num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatPriceCompact(value: number | string | null | undefined): string {
  if (value === null || value === undefined) return '$0.00';
  const num = typeof value === 'string' ? parseFloat(value) : value;
  if (isNaN(num)) return '$0.00';
  if (num >= 1000000) return `$${(num / 1000000).toFixed(2)}M`;
  if (num >= 1000) return `$${(num / 1000).toFixed(2)}K`;
  return `$${num.toFixed(2)}`;
}

/**
 * Format an index/composite/exposure value (no currency symbol)
 * Use for: Team composites, Character indices, Location indices, etc.
 */
export function formatIndex(value: number | string | null | undefined): string {
  if (value === null || value === undefined) return '—';
  const num = typeof value === 'string' ? parseFloat(value) : value;
  if (isNaN(num)) return '—';
  return num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/**
 * Format an index value with compact notation for large numbers
 */
export function formatIndexCompact(value: number | string | null | undefined): string {
  if (value === null || value === undefined) return '—';
  const num = typeof value === 'string' ? parseFloat(value) : value;
  if (isNaN(num)) return '—';
  if (num >= 1000000) return `${(num / 1000000).toFixed(2)}M`;
  if (num >= 1000) return `${(num / 1000).toFixed(2)}K`;
  return num.toFixed(2);
}

/**
 * SEMANTIC FORMATTER: Format a value based on its display unit
 * This is the CANONICAL way to format any value in the UI
 * 
 * @param value - The numeric value to format
 * @param displayUnit - The display unit type (USD, INDEX, EXPOSURE, SIGNAL)
 * @returns Formatted string with or without currency symbol based on type
 */
export function formatDisplayValue(
  value: number | string | null | undefined, 
  displayUnit: DisplayUnit
): string {
  if (displayUnit === 'USD') {
    return formatPrice(value);
  }
  return formatIndex(value);
}

/**
 * SEMANTIC FORMATTER: Format a value based on ticker symbol
 * Automatically determines display unit from ticker prefix
 * 
 * @param value - The numeric value to format
 * @param symbol - The ticker symbol (e.g., "TEAM-XMEN", "STK-ACCO1")
 * @returns Formatted string with or without currency symbol based on asset type
 */
export function formatByTicker(
  value: number | string | null | undefined,
  symbol: string
): string {
  const assetInfo = resolveAssetType(symbol);
  return formatDisplayValue(value, assetInfo.displayUnit);
}

/**
 * SEMANTIC FORMATTER: Format a value with compact notation based on ticker symbol
 */
export function formatByTickerCompact(
  value: number | string | null | undefined,
  symbol: string
): string {
  const assetInfo = resolveAssetType(symbol);
  if (assetInfo.displayUnit === 'USD') {
    return formatPriceCompact(value);
  }
  return formatIndexCompact(value);
}
