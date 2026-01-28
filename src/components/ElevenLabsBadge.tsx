import { Info, ExternalLink } from 'lucide-react';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';

const AFFILIATE_LINK = 'https://try.elevenlabs.io/BirdBrain';

interface ElevenLabsBadgeProps {
  className?: string;
}

export function ElevenLabsBadge({ className }: ElevenLabsBadgeProps) {
  return (
    <div className={`flex items-center gap-1.5 text-xs text-muted-foreground ${className}`}>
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
