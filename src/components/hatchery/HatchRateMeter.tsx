import { cn } from '@/lib/utils';

interface HatchRateMeterProps {
  rate: number; // 0-100
  size?: 'sm' | 'md' | 'lg';
  showLabel?: boolean;
  className?: string;
}

export function HatchRateMeter({ 
  rate, 
  size = 'md',
  showLabel = true,
  className 
}: HatchRateMeterProps) {
  const getColorClass = (rate: number) => {
    if (rate >= 80) return 'text-farm-green stroke-farm-green';
    if (rate >= 60) return 'text-farm-gold stroke-farm-gold';
    if (rate >= 40) return 'text-farm-terracotta stroke-farm-terracotta';
    return 'text-status-danger stroke-status-danger';
  };

  const sizeConfig = {
    sm: { size: 48, stroke: 4, fontSize: 'text-xs' },
    md: { size: 64, stroke: 5, fontSize: 'text-sm' },
    lg: { size: 80, stroke: 6, fontSize: 'text-base' },
  };

  const config = sizeConfig[size];
  const radius = (config.size - config.stroke) / 2;
  const circumference = radius * 2 * Math.PI;
  const offset = circumference - (rate / 100) * circumference;

  return (
    <div className={cn("relative inline-flex items-center justify-center", className)}>
      <svg
        width={config.size}
        height={config.size}
        className="transform -rotate-90"
      >
        {/* Background circle */}
        <circle
          cx={config.size / 2}
          cy={config.size / 2}
          r={radius}
          strokeWidth={config.stroke}
          fill="none"
          className="stroke-muted"
        />
        {/* Progress circle */}
        <circle
          cx={config.size / 2}
          cy={config.size / 2}
          r={radius}
          strokeWidth={config.stroke}
          fill="none"
          strokeLinecap="round"
          className={cn("transition-all duration-700 ease-out", getColorClass(rate))}
          style={{
            strokeDasharray: circumference,
            strokeDashoffset: offset,
          }}
        />
      </svg>
      {showLabel && (
        <span className={cn(
          "absolute font-bold font-heading",
          config.fontSize,
          getColorClass(rate)
        )}>
          {Math.round(rate)}%
        </span>
      )}
    </div>
  );
}
