import { AlertCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { DutyCard, DutyInstance } from './DutyCard';

interface DutySectionProps {
  title: string;
  duties: DutyInstance[];
  variant?: 'overdue' | 'today' | 'default';
  onStart?: (id: string) => void;
  bulkMode?: boolean;
  selectedDuties?: Set<string>;
  onToggleSelect?: (id: string) => void;
  actions?: React.ReactNode;
}

export function DutySection({ 
  title, duties, variant = 'default', onStart, 
  bulkMode, selectedDuties, onToggleSelect, actions 
}: DutySectionProps) {
  if (duties.length === 0) return null;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between sticky top-0 z-10 bg-background/95 backdrop-blur-sm py-2">
        <div className="flex items-center gap-2">
          {variant === 'overdue' && <AlertCircle className="h-4 w-4 text-destructive" />}
          <h2 className={cn(
            'text-sm font-heading font-bold uppercase tracking-wide',
            variant === 'overdue' && 'text-destructive',
            variant === 'today' && 'text-primary',
            variant === 'default' && 'text-muted-foreground'
          )}>
            {title}
          </h2>
          <Badge variant={variant === 'overdue' ? 'destructive' : 'secondary'} className="text-xs h-5">
            {duties.length}
          </Badge>
        </div>
        {actions}
      </div>
      <div className="space-y-2">
        {duties.map((duty) => (
          <DutyCard
            key={duty.id}
            duty={duty}
            onStart={onStart}
            showActions={!bulkMode}
            bulkMode={bulkMode}
            selected={selectedDuties?.has(duty.id)}
            onToggleSelect={onToggleSelect}
          />
        ))}
      </div>
    </div>
  );
}
