import { cn } from '@/lib/utils';

interface Milestone {
  day: number;
  label: string;
  isComplete?: boolean;
  isCurrent?: boolean;
}

interface ProgressTimelineProps {
  currentDay: number;
  totalDays: number;
  milestones: Milestone[];
  className?: string;
}

export function ProgressTimeline({ 
  currentDay, 
  totalDays, 
  milestones,
  className 
}: ProgressTimelineProps) {
  const progressPercent = Math.min((currentDay / totalDays) * 100, 100);

  return (
    <div className={cn("space-y-2", className)}>
      {/* Progress bar */}
      <div className="relative h-3 bg-muted rounded-full overflow-hidden">
        {/* Background track */}
        <div className="absolute inset-0 bg-gradient-to-r from-muted to-muted/50" />
        
        {/* Progress fill with gradient */}
        <div 
          className="absolute inset-y-0 left-0 bg-gradient-to-r from-farm-green to-farm-green-light rounded-full transition-all duration-700 ease-out"
          style={{ width: `${progressPercent}%` }}
        />
        
        {/* Milestone markers */}
        {milestones.map((milestone) => {
          const position = (milestone.day / totalDays) * 100;
          return (
            <div
              key={milestone.day}
              className={cn(
                "absolute top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full border-2 transition-all",
                milestone.isComplete 
                  ? "bg-farm-green border-farm-green-light" 
                  : milestone.isCurrent
                    ? "bg-farm-gold border-farm-gold animate-pulse"
                    : "bg-muted border-border"
              )}
              style={{ left: `calc(${position}% - 5px)` }}
            />
          );
        })}
      </div>

      {/* Milestone labels */}
      <div className="relative h-6">
        {milestones.map((milestone) => {
          const position = (milestone.day / totalDays) * 100;
          return (
            <div
              key={milestone.day}
              className="absolute -translate-x-1/2 text-center"
              style={{ left: `${position}%` }}
            >
              <span className={cn(
                "text-[10px] font-medium whitespace-nowrap",
                milestone.isComplete 
                  ? "text-farm-green" 
                  : milestone.isCurrent
                    ? "text-farm-gold"
                    : "text-muted-foreground"
              )}>
                {milestone.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
