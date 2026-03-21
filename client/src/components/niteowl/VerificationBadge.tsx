import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Shield, ShieldCheck } from 'lucide-react';

interface VerificationBadgeProps {
  isVerified: boolean;
  sourceCount?: number;
  size?: 'sm' | 'md';
}

export function VerificationBadge({ isVerified, sourceCount = 1, size = 'sm' }: VerificationBadgeProps) {
  const iconSize = size === 'sm' ? 'w-3 h-3' : 'w-4 h-4';
  
  if (isVerified) {
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <span className="inline-flex items-center gap-1 text-[10px] text-emerald-400/80">
              <ShieldCheck className={iconSize} />
              <span className="sr-only">Verified</span>
            </span>
          </TooltipTrigger>
          <TooltipContent side="top" className="max-w-[200px] text-xs">
            <p className="font-medium">Verified Image</p>
            <p className="text-muted-foreground mt-1">
              Confirmed by {sourceCount} independent source{sourceCount > 1 ? 's' : ''}. 
              Higher confidence in authenticity.
            </p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }
  
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="inline-flex items-center gap-1 text-[10px] text-gray-500">
            <Shield className={iconSize} />
            <span className="sr-only">Single Source</span>
          </span>
        </TooltipTrigger>
        <TooltipContent side="top" className="max-w-[200px] text-xs">
          <p className="font-medium">Single Source</p>
          <p className="text-muted-foreground mt-1">
            This image has been recorded from one source only. 
            Not yet independently verified.
          </p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
