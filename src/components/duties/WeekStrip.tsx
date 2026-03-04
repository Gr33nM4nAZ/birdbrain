import { format, startOfWeek, endOfWeek, addWeeks, subWeeks, eachDayOfInterval, isSameDay, isToday } from 'date-fns';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface DayInfo {
  pending: number;
  completed: number;
  overdue: number;
}

interface WeekStripProps {
  currentWeek: Date;
  selectedDate: Date | null;
  onWeekChange: (date: Date) => void;
  onDaySelect: (date: Date) => void;
  getDayInfo: (dateStr: string) => DayInfo;
}

export function WeekStrip({ currentWeek, selectedDate, onWeekChange, onDaySelect, getDayInfo }: WeekStripProps) {
  const weekStart = startOfWeek(currentWeek, { weekStartsOn: 0 });
  const weekEnd = endOfWeek(currentWeek, { weekStartsOn: 0 });
  const weekDays = eachDayOfInterval({ start: weekStart, end: weekEnd });

  return (
    <div className="bg-card border rounded-xl p-3 shadow-warm">
      <div className="flex items-center justify-between mb-2">
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => onWeekChange(subWeeks(currentWeek, 1))}>
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <span className="text-sm font-heading font-semibold text-foreground">
          {format(weekStart, 'MMM d')} – {format(weekEnd, 'MMM d, yyyy')}
        </span>
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => onWeekChange(addWeeks(currentWeek, 1))}>
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
      <div className="grid grid-cols-7 gap-1">
        {weekDays.map((day) => {
          const dateStr = format(day, 'yyyy-MM-dd');
          const info = getDayInfo(dateStr);
          const isSelected = selectedDate && isSameDay(day, selectedDate);
          const today = isToday(day);
          const totalDots = Math.min(info.pending + info.completed + info.overdue, 4);

          return (
            <button
              key={dateStr}
              onClick={() => onDaySelect(day)}
              className={cn(
                'flex flex-col items-center py-2 px-1 rounded-lg transition-all',
                isSelected && 'bg-primary text-primary-foreground',
                !isSelected && today && 'bg-primary/10',
                !isSelected && !today && 'hover:bg-accent'
              )}
            >
              <span className={cn(
                'text-[10px] uppercase tracking-wide',
                isSelected ? 'text-primary-foreground/70' : 'text-muted-foreground'
              )}>
                {format(day, 'EEE')}
              </span>
              <span className={cn(
                'text-base font-heading font-bold',
                isSelected ? 'text-primary-foreground' : today ? 'text-primary' : 'text-foreground'
              )}>
                {format(day, 'd')}
              </span>
              {totalDots > 0 && (
                <div className="flex gap-0.5 mt-0.5">
                  {info.overdue > 0 && <div className="h-1.5 w-1.5 rounded-full bg-destructive" />}
                  {info.pending > 0 && <div className={cn('h-1.5 w-1.5 rounded-full', isSelected ? 'bg-primary-foreground/60' : 'bg-status-warning')} />}
                  {info.completed > 0 && <div className={cn('h-1.5 w-1.5 rounded-full', isSelected ? 'bg-primary-foreground/40' : 'bg-farm-green')} />}
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
