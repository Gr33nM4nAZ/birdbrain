import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { format, startOfWeek, endOfWeek, addWeeks, subWeeks, eachDayOfInterval, isSameDay, isToday } from 'date-fns';
import { 
  Calendar as CalendarIcon, ChevronLeft, ChevronRight, 
  Plus, Clock, AlertCircle
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useFarm } from '@/hooks/useFarm';
import { useSubscription } from '@/hooks/useSubscription';
import { AppLayout } from '@/components/AppLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { DutyCard, DutyInstance } from '@/components/duties/DutyCard';
import { LockedFeaturePage } from '@/components/UpgradeComingSoonDialog';
import { cn } from '@/lib/utils';

export default function DutyCalendar() {
  const { currentFarm } = useFarm();
  const { canUseDuties, isFreeTier } = useSubscription();

  // Show locked page for Free tier users
  if (isFreeTier && !canUseDuties) {
    return (
      <AppLayout>
        <LockedFeaturePage
          featureName="Duty Calendar"
          featureDescription="View and plan your farm duties on a weekly calendar. This feature is available on paid plans."
          icon={<CalendarIcon className="h-8 w-8 text-muted-foreground" />}
        />
      </AppLayout>
    );
  }

  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(new Date());
  const [duties, setDuties] = useState<DutyInstance[]>([]);
  const [loading, setLoading] = useState(true);

  const weekStart = startOfWeek(currentDate, { weekStartsOn: 0 });
  const weekEnd = endOfWeek(currentDate, { weekStartsOn: 0 });
  const weekDays = eachDayOfInterval({ start: weekStart, end: weekEnd });

  useEffect(() => {
    if (currentFarm) {
      fetchWeekDuties();
    }
  }, [currentFarm, currentDate]);

  const fetchWeekDuties = async () => {
    if (!currentFarm) return;
    setLoading(true);

    const { data, error } = await supabase
      .from('duty_instances')
      .select(`
        *,
        farm_duty:farm_duties (
          custom_name,
          description,
          point_value,
          checklist,
          time_window_end,
          global_duty_template:global_duty_templates (
            template_name,
            description
          )
        )
      `)
      .eq('farm_id', currentFarm.id)
      .gte('scheduled_for_date', format(weekStart, 'yyyy-MM-dd'))
      .lte('scheduled_for_date', format(weekEnd, 'yyyy-MM-dd'))
      .order('scheduled_for_date', { ascending: true });

    if (error) {
      console.error('Error fetching duties:', error);
    } else {
      setDuties((data || []) as unknown as DutyInstance[]);
    }
    setLoading(false);
  };

  const getDutiesForDay = (date: Date) => {
    const dateStr = format(date, 'yyyy-MM-dd');
    return duties.filter(d => d.scheduled_for_date === dateStr);
  };

  const getDayStatus = (date: Date) => {
    const dayDuties = getDutiesForDay(date);
    if (dayDuties.length === 0) return 'empty';
    if (dayDuties.every(d => d.status === 'completed')) return 'complete';
    if (dayDuties.some(d => d.status === 'pending')) return 'pending';
    return 'mixed';
  };

  const selectedDayDuties = selectedDate ? getDutiesForDay(selectedDate) : [];

  return (
    <AppLayout>
      <div className="space-y-6 animate-fade-in">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-heading font-bold text-foreground flex items-center gap-2">
              <CalendarIcon className="h-8 w-8 text-farm-green" />
              Duty Calendar
            </h1>
            <p className="text-muted-foreground">
              View and plan your farm duties
            </p>
          </div>
          <Button asChild>
            <Link to="/duties">
              View My Duties
            </Link>
          </Button>
        </div>

        {/* Week Navigation */}
        <Card className="shadow-warm">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <Button 
                variant="ghost" 
                size="icon"
                onClick={() => setCurrentDate(subWeeks(currentDate, 1))}
              >
                <ChevronLeft className="h-5 w-5" />
              </Button>
              <CardTitle className="font-heading">
                {format(weekStart, 'MMM d')} - {format(weekEnd, 'MMM d, yyyy')}
              </CardTitle>
              <Button 
                variant="ghost" 
                size="icon"
                onClick={() => setCurrentDate(addWeeks(currentDate, 1))}
              >
                <ChevronRight className="h-5 w-5" />
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-7 gap-2">
              {weekDays.map((day) => {
                const dayStatus = getDayStatus(day);
                const dayDuties = getDutiesForDay(day);
                const isSelected = selectedDate && isSameDay(day, selectedDate);
                
                return (
                  <button
                    key={day.toISOString()}
                    onClick={() => setSelectedDate(day)}
                    className={cn(
                      'p-3 rounded-lg border transition-all text-center',
                      isSelected && 'ring-2 ring-primary',
                      isToday(day) && 'bg-primary/10 border-primary/30',
                      !isSelected && !isToday(day) && 'hover:bg-accent/50',
                      dayStatus === 'complete' && 'bg-farm-green/10 border-farm-green/30',
                      dayStatus === 'pending' && dayDuties.some(d => 
                        new Date(d.scheduled_for_date) < new Date() && d.status !== 'completed'
                      ) && 'bg-destructive/10 border-destructive/30'
                    )}
                  >
                    <div className="text-xs text-muted-foreground mb-1">
                      {format(day, 'EEE')}
                    </div>
                    <div className={cn(
                      'text-lg font-heading font-bold',
                      isToday(day) && 'text-primary'
                    )}>
                      {format(day, 'd')}
                    </div>
                    {dayDuties.length > 0 && (
                      <div className="flex justify-center gap-0.5 mt-1">
                        {dayDuties.slice(0, 3).map((d, i) => (
                          <div
                            key={i}
                            className={cn(
                              'h-1.5 w-1.5 rounded-full',
                              d.status === 'completed' ? 'bg-farm-green' :
                              d.status === 'in_progress' ? 'bg-primary' :
                              'bg-status-warning'
                            )}
                          />
                        ))}
                        {dayDuties.length > 3 && (
                          <span className="text-[10px] text-muted-foreground ml-0.5">
                            +{dayDuties.length - 3}
                          </span>
                        )}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Selected Day Details */}
        {selectedDate && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-heading font-semibold">
                {isToday(selectedDate) ? 'Today' : format(selectedDate, 'EEEE, MMMM d')}
              </h2>
              <Badge variant="outline">
                {selectedDayDuties.length} {selectedDayDuties.length === 1 ? 'duty' : 'duties'}
              </Badge>
            </div>

            {loading ? (
              <div className="space-y-3">
                {[1, 2].map((i) => (
                  <Card key={i} className="animate-pulse">
                    <CardContent className="h-20" />
                  </Card>
                ))}
              </div>
            ) : selectedDayDuties.length === 0 ? (
              <Card className="shadow-warm">
                <CardContent className="py-8 text-center">
                  <CalendarIcon className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
                  <p className="text-muted-foreground">No duties scheduled for this day.</p>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-3">
                {selectedDayDuties.map((duty) => (
                  <DutyCard key={duty.id} duty={duty} compact />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
