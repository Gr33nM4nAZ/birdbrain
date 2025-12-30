import { useEffect, useState } from 'react';
import { Trophy } from 'lucide-react';
import { cn } from '@/lib/utils';

interface PointsEarnedProps {
  points: number;
  showAnimation?: boolean;
  onAnimationComplete?: () => void;
  className?: string;
}

export function PointsEarned({ 
  points, 
  showAnimation = false, 
  onAnimationComplete,
  className 
}: PointsEarnedProps) {
  const [isAnimating, setIsAnimating] = useState(showAnimation);

  useEffect(() => {
    if (showAnimation) {
      setIsAnimating(true);
      const timer = setTimeout(() => {
        setIsAnimating(false);
        onAnimationComplete?.();
      }, 1500);
      return () => clearTimeout(timer);
    }
  }, [showAnimation, onAnimationComplete]);

  if (isAnimating) {
    return (
      <div className={cn(
        'fixed inset-0 flex items-center justify-center z-50 pointer-events-none',
        className
      )}>
        <div className="animate-bounce">
          <div className="bg-farm-gold text-white px-6 py-3 rounded-xl shadow-lg flex items-center gap-2 animate-scale-in">
            <Trophy className="h-6 w-6" />
            <span className="text-2xl font-bold font-heading">+{points} pts!</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={cn('flex items-center gap-1.5 text-farm-gold', className)}>
      <Trophy className="h-4 w-4" />
      <span className="font-semibold">{points} pts</span>
    </div>
  );
}

interface PointsDisplayProps {
  totalPoints: number;
  todayPoints?: number;
  className?: string;
}

export function PointsDisplay({ totalPoints, todayPoints, className }: PointsDisplayProps) {
  return (
    <div className={cn('flex items-center gap-3', className)}>
      <div className="flex items-center gap-1.5">
        <Trophy className="h-5 w-5 text-farm-gold" />
        <div className="flex flex-col leading-none">
          <span className="font-bold font-heading text-foreground">{totalPoints}</span>
          <span className="text-[10px] text-muted-foreground">total pts</span>
        </div>
      </div>
      {todayPoints !== undefined && todayPoints > 0 && (
        <div className="text-xs text-farm-green font-medium bg-farm-green/10 px-2 py-0.5 rounded">
          +{todayPoints} today
        </div>
      )}
    </div>
  );
}
