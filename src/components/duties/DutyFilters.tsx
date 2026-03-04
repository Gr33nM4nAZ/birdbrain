import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export type DutyStatusFilter = 'all' | 'pending' | 'in_progress' | 'completed' | 'skipped';
export type DutyDateFilter = 'today' | 'week' | 'all';

interface DutyFiltersProps {
  statusFilter: DutyStatusFilter;
  onStatusChange: (filter: DutyStatusFilter) => void;
  dateFilter?: DutyDateFilter;
  onDateChange?: (filter: DutyDateFilter) => void;
  className?: string;
}

export function DutyFilters({ 
  statusFilter, 
  onStatusChange, 
  dateFilter = 'today',
  onDateChange,
  className 
}: DutyFiltersProps) {
  const statusOptions: { value: DutyStatusFilter; label: string }[] = [
    { value: 'pending', label: 'Pending' },
    { value: 'in_progress', label: 'In Progress' },
    { value: 'completed', label: 'Completed' },
    { value: 'skipped', label: 'Dismissed' },
    { value: 'all', label: 'All' },
  ];

  const dateOptions: { value: DutyDateFilter; label: string }[] = [
    { value: 'today', label: 'Today' },
    { value: 'week', label: 'This Week' },
    { value: 'all', label: 'All Time' },
  ];

  return (
    <div className={cn('flex flex-wrap gap-4', className)}>
      {/* Status Filter */}
      <div className="flex gap-1 bg-muted rounded-lg p-1">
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

      {/* Date Filter */}
      {onDateChange && (
        <div className="flex gap-1 bg-muted rounded-lg p-1">
          {dateOptions.map((option) => (
            <Button
              key={option.value}
              variant={dateFilter === option.value ? 'default' : 'ghost'}
              size="sm"
              onClick={() => onDateChange(option.value)}
              className={cn(
                'h-7 px-3 text-xs',
                dateFilter === option.value && 'shadow-sm'
              )}
            >
              {option.label}
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}
