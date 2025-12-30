import { Flame } from 'lucide-react';
import { cn } from '@/lib/utils';

interface StreakBadgeProps {
  currentStreak: number;
  bestStreak?: number;
  showBest?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function StreakBadge({ 
  currentStreak, 
  bestStreak, 
  showBest = false, 
  size = 'md',
  className 
}: StreakBadgeProps) {
  const isActive = currentStreak > 0;
  
  const sizeClasses = {
    sm: 'text-sm gap-1',
    md: 'text-base gap-1.5',
    lg: 'text-lg gap-2',
  };
  
  const iconSizes = {
    sm: 'h-4 w-4',
    md: 'h-5 w-5',
    lg: 'h-6 w-6',
  };

  return (
    <div className={cn('flex items-center', sizeClasses[size], className)}>
      <div className="relative">
        <Flame 
          className={cn(
            iconSizes[size],
            isActive 
              ? 'text-farm-terracotta fill-farm-terracotta/30 animate-pulse' 
              : 'text-muted-foreground/40'
          )} 
        />
        {isActive && currentStreak >= 7 && (
          <div className="absolute -top-0.5 -right-0.5 h-2 w-2 bg-farm-gold rounded-full animate-ping" />
        )}
      </div>
      <div className="flex flex-col leading-none">
        <span className={cn(
          'font-bold font-heading',
          isActive ? 'text-farm-terracotta' : 'text-muted-foreground'
        )}>
          {currentStreak} day{currentStreak !== 1 ? 's' : ''}
        </span>
        {showBest && bestStreak !== undefined && bestStreak > currentStreak && (
          <span className="text-[10px] text-muted-foreground">
            Best: {bestStreak}
          </span>
        )}
      </div>
    </div>
  );
}
