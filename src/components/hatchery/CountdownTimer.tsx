import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';

interface CountdownTimerProps {
  targetDate: Date;
  className?: string;
  showSeconds?: boolean;
  onComplete?: () => void;
}

interface TimeLeft {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isOverdue: boolean;
}

function calculateTimeLeft(targetDate: Date): TimeLeft {
  const now = new Date();
  const difference = targetDate.getTime() - now.getTime();
  const isOverdue = difference < 0;
  const absDiff = Math.abs(difference);

  return {
    days: Math.floor(absDiff / (1000 * 60 * 60 * 24)),
    hours: Math.floor((absDiff / (1000 * 60 * 60)) % 24),
    minutes: Math.floor((absDiff / (1000 * 60)) % 60),
    seconds: Math.floor((absDiff / 1000) % 60),
    isOverdue,
  };
}

export function CountdownTimer({ 
  targetDate, 
  className,
  showSeconds = false,
  onComplete,
}: CountdownTimerProps) {
  const [timeLeft, setTimeLeft] = useState<TimeLeft>(() => calculateTimeLeft(targetDate));

  useEffect(() => {
    const timer = setInterval(() => {
      const newTimeLeft = calculateTimeLeft(targetDate);
      setTimeLeft(newTimeLeft);
      
      if (!newTimeLeft.isOverdue && newTimeLeft.days === 0 && newTimeLeft.hours === 0 && newTimeLeft.minutes === 0 && newTimeLeft.seconds === 0) {
        onComplete?.();
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [targetDate, onComplete]);

  const TimeBlock = ({ value, label }: { value: number; label: string }) => (
    <div className="flex flex-col items-center">
      <span className={cn(
        "text-xl font-bold font-heading tabular-nums",
        timeLeft.isOverdue ? "text-status-danger" : "text-foreground"
      )}>
        {String(value).padStart(2, '0')}
      </span>
      <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
        {label}
      </span>
    </div>
  );

  return (
    <div className={cn("flex items-center gap-3", className)}>
      {timeLeft.isOverdue && (
        <span className="text-xs font-medium text-status-danger mr-1">OVERDUE</span>
      )}
      <TimeBlock value={timeLeft.days} label="Days" />
      <span className="text-muted-foreground">:</span>
      <TimeBlock value={timeLeft.hours} label="Hrs" />
      <span className="text-muted-foreground">:</span>
      <TimeBlock value={timeLeft.minutes} label="Min" />
      {showSeconds && (
        <>
          <span className="text-muted-foreground">:</span>
          <TimeBlock value={timeLeft.seconds} label="Sec" />
        </>
      )}
    </div>
  );
}
