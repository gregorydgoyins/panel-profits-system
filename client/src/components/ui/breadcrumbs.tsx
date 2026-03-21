import { Link } from 'wouter';
import { ChevronRight, Home } from 'lucide-react';

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

interface BreadcrumbsProps {
  items: BreadcrumbItem[];
  className?: string;
}

export function Breadcrumbs({ items, className = '' }: BreadcrumbsProps) {
  return (
    <nav 
      aria-label="Breadcrumb" 
      className={`flex items-center gap-1 text-sm mb-6 ${className}`}
      style={{ fontFamily: 'Hind, sans-serif' }}
    >
      <Link href="/">
        <span className="flex items-center gap-1.5 px-2 py-1 rounded text-gray-400 hover:text-white transition-colors cursor-pointer secondary-rimlight secondary-purple">
          <Home className="w-3.5 h-3.5" />
          <span>Home</span>
        </span>
      </Link>
      
      {items.map((item, index) => (
        <span key={index} className="flex items-center gap-1">
          <ChevronRight className="w-3.5 h-3.5 text-gray-600" />
          {item.href ? (
            <Link href={item.href}>
              <span className="px-2 py-1 rounded text-gray-400 hover:text-white transition-colors cursor-pointer secondary-rimlight secondary-purple">
                {item.label}
              </span>
            </Link>
          ) : (
            <span className="px-2 py-1 text-white truncate max-w-[300px]">
              {item.label}
            </span>
          )}
        </span>
      ))}
    </nav>
  );
}
