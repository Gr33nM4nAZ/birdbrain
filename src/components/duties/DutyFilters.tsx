import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export type DutyStatusFilter = 'all' | 'pending' | 'in_progress' | 'completed' | 'skipped';
export type DutyDateFilter = 'today' | 'week' | 'all';

interface DutyFiltersProps {
  statusFilter: DutyStatusFilter;
  onStatusChange: (filter: DutyStatusFilter) => void;
  className?: string;
}

export function DutyFilters({ statusFilter, onStatusChange, className }: DutyFiltersProps) {
  const statusOptions: { value: DutyStatusFilter; label: string }[] = [
    { value: 'pending', label: 'Pending' },
    { value: 'in_progress', label: 'In Progress' },
    { value: 'completed', label: 'Completed' },
    { value: 'skipped', label: 'Dismissed' },
    { value: 'all', label: 'All' },
  ];

  return (
    <div className={cn('flex flex-wrap gap-1 bg-muted rounded-lg p-1', className)}>
      {statusOptions.map((option) => (
        <Button
          key={option.value}
          variant={statusFilter === option.value ? 'default' : 'ghost'}
          size="sm"
          onClick={() => onStatusChange(option.value)}
          className={cn(
            'h-7 px-3 text-xs',
            statusFilter === option.value && 'shadow-sm'
          )}
        >
          {option.label}
        </Button>
      ))}
    </div>
  );
}
