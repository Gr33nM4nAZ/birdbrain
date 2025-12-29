import { cn } from '@/lib/utils';
import { AlertCircle, Clock, CheckCircle2 } from 'lucide-react';

type UrgencyLevel = 'critical' | 'warning' | 'success' | 'neutral';

interface UrgencyBadgeProps {
  level: UrgencyLevel;
  label: string;
  className?: string;
  showIcon?: boolean;
  pulse?: boolean;
}

const urgencyStyles: Record<UrgencyLevel, { bg: string; text: string; icon: React.ElementType }> = {
  critical: {
    bg: 'bg-status-danger/15',
    text: 'text-status-danger',
    icon: AlertCircle,
  },
  warning: {
    bg: 'bg-status-warning/15',
    text: 'text-status-warning',
    icon: Clock,
  },
  success: {
    bg: 'bg-status-active/15',
    text: 'text-status-active',
    icon: CheckCircle2,
  },
  neutral: {
    bg: 'bg-muted',
    text: 'text-muted-foreground',
    icon: Clock,
  },
};

export function UrgencyBadge({ 
  level, 
  label, 
  className,
  showIcon = true,
  pulse = false,
}: UrgencyBadgeProps) {
  const styles = urgencyStyles[level];
  const Icon = styles.icon;

  return (
    <span 
      className={cn(
        "inline-flex items-center gap-1.5 px-2 py-1 rounded-full text-xs font-medium",
        styles.bg,
        styles.text,
        pulse && level === 'critical' && "animate-pulse",
        className
      )}
    >
      {showIcon && <Icon className="h-3 w-3" />}
      {label}
    </span>
  );
}

export function getUrgencyLevel(daysUntil: number): UrgencyLevel {
  if (daysUntil <= 0) return 'critical';
  if (daysUntil <= 1) return 'warning';
  return 'success';
}
