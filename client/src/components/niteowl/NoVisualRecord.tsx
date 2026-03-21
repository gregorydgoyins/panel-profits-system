import { ImageOff } from 'lucide-react';

interface NoVisualRecordProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const sizeClasses = {
  sm: 'w-12 h-12',
  md: 'w-20 h-20',
  lg: 'w-32 h-32',
};

const iconSizes = {
  sm: 'w-4 h-4',
  md: 'w-6 h-6',
  lg: 'w-10 h-10',
};

const textSizes = {
  sm: 'text-[8px]',
  md: 'text-[10px]',
  lg: 'text-xs',
};

export function NoVisualRecord({ size = 'md', className = '' }: NoVisualRecordProps) {
  return (
    <div 
      className={`
        ${sizeClasses[size]} 
        ${className}
        flex flex-col items-center justify-center 
        bg-gray-900/30 
        border border-gray-800/50 
        rounded
      `}
    >
      <ImageOff className={`${iconSizes[size]} text-gray-600`} />
      <span className={`${textSizes[size]} text-gray-600 mt-1 text-center leading-tight`}>
        No visual record
      </span>
    </div>
  );
}
