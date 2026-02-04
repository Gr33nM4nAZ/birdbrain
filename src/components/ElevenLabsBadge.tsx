import { Mic, ExternalLink, Info } from 'lucide-react';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

const AFFILIATE_LINK = 'https://try.elevenlabs.io/BirdBrain';

interface ElevenLabsBadgeProps {
  className?: string;
  variant?: 'inline' | 'banner';
}

export function ElevenLabsBadge({ className, variant = 'inline' }: ElevenLabsBadgeProps) {
  // Banner variant: Full-width, prominent, industry-standard "powered by" style
  if (variant === 'banner') {
    return (
      <a
        href={AFFILIATE_LINK}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(
          "flex items-center justify-center gap-2 py-2.5 px-4",
          "bg-muted/40 hover:bg-muted/60 rounded-lg",
          "text-sm text-muted-foreground hover:text-foreground",
          "transition-all group border border-border/50",
          "w-full",
          className
        )}
      >
        <Mic className="h-4 w-4 flex-shrink-0" />
        <span className="whitespace-nowrap">Voice powered by</span>
        <span className="font-semibold text-foreground whitespace-nowrap">ElevenLabs</span>
        <ExternalLink className="h-3.5 w-3.5 flex-shrink-0 opacity-60 group-hover:opacity-100 transition-opacity" />
      </a>
    );
  }

  // Inline variant: Compact, for tighter layouts (original design)
  return (
    <div className={cn("flex items-center gap-1.5 text-xs text-muted-foreground", className)}>
      <span>Voice powered by</span>
      <Tooltip>
        <TooltipTrigger asChild>
          <a
            href={AFFILIATE_LINK}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-medium text-foreground/80 hover:text-foreground transition-colors underline-offset-2 hover:underline"
          >
            ElevenLabs
            <Info className="h-3 w-3 opacity-60" />
          </a>
        </TooltipTrigger>
        <TooltipContent side="top" className="max-w-[250px] text-center">
          <p className="text-sm">
            Professional AI voice transcription.
          </p>
          <a
            href={AFFILIATE_LINK}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
          >
            Try ElevenLabs for your projects
            <ExternalLink className="h-3 w-3" />
          </a>
        </TooltipContent>
      </Tooltip>
    </div>
  );
}
