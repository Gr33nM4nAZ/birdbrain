import { useState, useEffect, useMemo, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { format, addDays, isPast, isToday, isTomorrow, startOfWeek, endOfWeek } from 'date-fns';
import { getFarmToday } from '@/lib/farmDateUtils';
import { 
  ClipboardList, Plus, CheckCircle2, Trash2, CalendarClock, SquareCheckBig, WifiOff, ChevronDown
} from 'lucide-react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { useNetworkStatus } from '@/hooks/useNetworkStatus';
import { supabase } from '@/integrations/supabase/client';
import { useFarm } from '@/hooks/useFarm';
import { useAuth } from '@/hooks/useAuth';
import { useSubscription } from '@/hooks/useSubscription';
import { AppLayout } from '@/components/AppLayout';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { StreakBadge } from '@/components/duties/StreakBadge';
import { DutyInstance } from '@/components/duties/DutyCard';
import { DutyFilters, DutyStatusFilter, DutyDateFilter } from '@/components/duties/DutyFilters';
import { WeekStrip } from '@/components/duties/WeekStrip';
import { DutySection } from '@/components/duties/DutySection';
import { useToast } from '@/hooks/use-toast';

interface UserStats {
  dutyStreakCurrent: number;
  dutyStreakBest: number;
  totalDutyPoints: number;
}

export default function Duties() {
  const { currentFarm } = useFarm();
  const { user } = useAuth();
  const { toast } = useToast();
  useSubscription();
  const navigate = useNavigate();
  const { isOnline } = useNetworkStatus();
  const [isFromCache, setIsFromCache] = useState(false);
  
  const [duties, setDuties] = useState<DutyInstance[]>([]);
  const [userStats, setUserStats] = useState<UserStats>({ 
    dutyStreakCurrent: 0, dutyStreakBest: 0, totalDutyPoints: 0 
  });
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<DutyStatusFilter>('all');
  const [dateFilter, setDateFilter] = useState<DutyDateFilter>('all');
  const [currentWeek, setCurrentWeek] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [selectedDuties, setSelectedDuties] = useState<Set<string>>(new Set());
  const [bulkMode, setBulkMode] = useState(false);
  const [bulkLoading, setBulkLoading] = useState(false);

  const farmToday = useMemo(() => getFarmToday(currentFarm?.timezone), [currentFarm?.timezone]);

  const isHistoryMode = statusFilter === 'completed' || statusFilter === 'skipped';

  // Group duties into sections
  const sections = useMemo(() => {
    const overdue: DutyInstance[] = [];
    const today: DutyInstance[] = [];
    const tomorrow: DutyInstance[] = [];
    const upcoming: Map<string, DutyInstance[]> = new Map();
    const past: DutyInstance[] = [];

    const farmTodayDate = farmToday;
    const tomorrowStr = format(addDays(new Date(farmTodayDate + 'T12:00:00'), 1), 'yyyy-MM-dd');

    for (const d of duties) {
      const dateStr = d.scheduled_for_date;
      if (dateStr < farmTodayDate && d.status !== 'completed' && d.status !== 'skipped') {
        overdue.push(d);
      } else if (dateStr < farmTodayDate && (d.status === 'completed' || d.status === 'skipped')) {
        past.push(d);
      } else if (dateStr === farmTodayDate) {
        today.push(d);
      } else if (dateStr === tomorrowStr) {
        tomorrow.push(d);
      } else if (dateStr > farmTodayDate) {
        const existing = upcoming.get(dateStr) || [];
        existing.push(d);
        upcoming.set(dateStr, existing);
      }
    }

    return { overdue, today, tomorrow, upcoming, past };
  }, [duties, farmToday]);

  // History mode: group all duties by date descending
  const historyByDate = useMemo(() => {
    if (!isHistoryMode) return [];
    const grouped = new Map<string, DutyInstance[]>();
    // Sort duties by date descending
    const sorted = [...duties].sort((a, b) => b.scheduled_for_date.localeCompare(a.scheduled_for_date));
    for (const d of sorted) {
      const existing = grouped.get(d.scheduled_for_date) || [];
      existing.push(d);
      grouped.set(d.scheduled_for_date, existing);
    }
    return Array.from(grouped.entries());
  }, [duties, isHistoryMode]);

  // Day info for the week strip dots
  const getDayInfo = useCallback((dateStr: string) => {
    const dayDuties = duties.filter(d => d.scheduled_for_date === dateStr);
    return {
      pending: dayDuties.filter(d => d.status === 'pending' || d.status === 'in_progress').length,
      completed: dayDuties.filter(d => d.status === 'completed').length,
      overdue: dayDuties.filter(d => 
        dateStr < farmToday && d.status !== 'completed' && d.status !== 'skipped'
      ).length,
    };
  }, [duties, farmToday]);

  useEffect(() => {
    if (currentFarm && user) {
      fetchDuties();
      fetchUserStats();
    }
  }, [currentFarm, user, statusFilter, dateFilter]);

  // When switching to history mode, clear day selection and force 'all' date filter
  useEffect(() => {
    setSelectedDuties(new Set());
    if (statusFilter === 'completed' || statusFilter === 'skipped') {
      setSelectedDate(null);
      setDateFilter('all');
    }
  }, [statusFilter]);

  const fetchUserStats = async () => {
    if (!user) return;
    const { data, error } = await supabase
      .from('profiles')
      .select('duty_streak_current, duty_streak_best, total_duty_points')
      .eq('id', user.id)
      .single();
    if (data) {
      const stats = {
        dutyStreakCurrent: data.duty_streak_current || 0,
        dutyStreakBest: data.duty_streak_best || 0,
        totalDutyPoints: data.total_duty_points || 0,
      };
      setUserStats(stats);
      try { localStorage.setItem('birdbrain_cached_duty_stats', JSON.stringify(stats)); } catch {}
    } else if (error) {
      // Offline fallback
      try {
        const cached = localStorage.getItem('birdbrain_cached_duty_stats');
        if (cached) setUserStats(JSON.parse(cached));
      } catch {}
    }
  };

  const fetchDuties = async () => {
    if (!currentFarm) return;
    setLoading(true);

    let query = supabase
      .from('duty_instances')
      .select(`
        *,
        farm_duty:farm_duties (
          custom_name, description, point_value, checklist,
          estimated_duration_minutes, time_window_start, time_window_end,
          global_duty_template:global_duty_templates (
            template_name, description, default_checklist
          )
        )
      `)
      .eq('farm_id', currentFarm.id);

    if (statusFilter !== 'all') {
      query = query.eq('status', statusFilter);
    }

    if (dateFilter === 'today') {
      query = query.eq('scheduled_for_date', farmToday);
    } else if (dateFilter === 'week') {
      const weekStart = format(startOfWeek(new Date(farmToday + 'T12:00:00'), { weekStartsOn: 0 }), 'yyyy-MM-dd');
      const weekEnd = format(endOfWeek(new Date(farmToday + 'T12:00:00'), { weekStartsOn: 0 }), 'yyyy-MM-dd');
      query = query.gte('scheduled_for_date', weekStart).lte('scheduled_for_date', weekEnd);
    }

    query = query.order('scheduled_for_date', { ascending: true });

    const { data, error } = await query;

    if (error) {
      console.error('Error fetching duties:', error);
      // Offline fallback: load from cache
      try {
        const cached = localStorage.getItem('birdbrain_cached_duties');
        if (cached) {
          setDuties(JSON.parse(cached) as DutyInstance[]);
          setIsFromCache(true);
        }
      } catch {}
      setLoading(false);
      return;
    }

    const result = (data || []) as unknown as DutyInstance[];
    setDuties(result);
    setIsFromCache(false);
    // Cache for offline use
    try { localStorage.setItem('birdbrain_cached_duties', JSON.stringify(result)); } catch {}
    setLoading(false);
  };

  const handleStartDuty = async (dutyId: string) => {
    const { error } = await supabase
      .from('duty_instances')
      .update({ status: 'in_progress', started_at: new Date().toISOString() })
      .eq('id', dutyId);
    if (error) {
      toast({ title: 'Error starting duty', description: error.message, variant: 'destructive' });
      return;
    }
    toast({ title: 'Duty started', description: 'Good luck completing your duty!' });
    navigate(`/duties/${dutyId}`);
  };

  const toggleSelect = (id: string) => {
    setSelectedDuties(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const selectAllOverdue = () => setSelectedDuties(new Set(sections.overdue.map(d => d.id)));
  const clearSelection = () => { setSelectedDuties(new Set()); setBulkMode(false); };

  const handleBulkDismiss = async () => {
    if (selectedDuties.size === 0) return;
    setBulkLoading(true);
    const ids = Array.from(selectedDuties);
    const { error } = await supabase
      .from('duty_instances')
      .update({ status: 'skipped' as any, skipped_reason: 'Bulk dismissed as overdue', updated_at: new Date().toISOString() })
      .in('id', ids);
    setBulkLoading(false);
    if (error) { toast({ title: 'Error dismissing duties', description: error.message, variant: 'destructive' }); return; }
    toast({ title: `${ids.length} duties dismissed` });
    clearSelection();
    fetchDuties();
  };

  const handleBulkComplete = async () => {
    if (selectedDuties.size === 0) return;
    setBulkLoading(true);
    const ids = Array.from(selectedDuties);
    const { error } = await supabase
      .from('duty_instances')
      .update({ status: 'completed', completed_at: new Date().toISOString(), completed_by_user_id: user?.id, updated_at: new Date().toISOString() })
      .in('id', ids);
    setBulkLoading(false);
    if (error) { toast({ title: 'Error completing duties', description: error.message, variant: 'destructive' }); return; }
    toast({ title: `${ids.length} duties completed` });
    clearSelection();
    fetchDuties();
    fetchUserStats();
  };

  const handleBulkReschedule = async () => {
    if (selectedDuties.size === 0) return;
    setBulkLoading(true);
    const ids = Array.from(selectedDuties);
    const { error } = await supabase
      .from('duty_instances')
      .update({ scheduled_for_date: farmToday, updated_at: new Date().toISOString() })
      .in('id', ids);
    setBulkLoading(false);
    if (error) { toast({ title: 'Error rescheduling duties', description: error.message, variant: 'destructive' }); return; }
    toast({ title: `${ids.length} duties rescheduled to today` });
    clearSelection();
    fetchDuties();
  };

  const handleDaySelect = (day: Date) => {
    setSelectedDate(prev => prev && format(prev, 'yyyy-MM-dd') === format(day, 'yyyy-MM-dd') ? null : day);
  };

  const showFilteredByDay = selectedDate !== null && !isHistoryMode;
  const selectedDateStr = selectedDate ? format(selectedDate, 'yyyy-MM-dd') : '';
  const selectedDayDuties = showFilteredByDay 
    ? duties.filter(d => d.scheduled_for_date === selectedDateStr) 
    : [];

  const overdueCount = sections.overdue.length;
  const hasDuties = duties.length > 0;

  return (
    <AppLayout>
      <div className="space-y-4 animate-fade-in">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-heading font-bold text-foreground flex items-center gap-2">
              <ClipboardList className="h-7 w-7 text-farm-green" />
              My Duties
            </h1>
            <div className="mt-1">
              <StreakBadge 
                currentStreak={userStats.dutyStreakCurrent} 
                bestStreak={userStats.dutyStreakBest}
                showBest
                size="sm"
              />
            </div>
          </div>
          <div className="flex gap-2">
            {!bulkMode ? (
              <Button variant="outline" size="sm" onClick={() => setBulkMode(true)}>
                <SquareCheckBig className="h-4 w-4 mr-1" />
                Bulk Manage
              </Button>
            ) : (
              <div className="flex gap-1">
                <Button variant="outline" size="sm" onClick={() => setSelectedDuties(new Set(duties.map(d => d.id)))}>
                  Select All
                </Button>
                <Button variant="ghost" size="sm" onClick={clearSelection}>
                  Cancel
                </Button>
              </div>
            )}
            <Button asChild size="sm">
              <Link to="/duty-templates">
                <Plus className="h-4 w-4 mr-1" />
                Templates
              </Link>
            </Button>
          </div>
        </div>

        {/* Offline banner */}
        {(!isOnline || isFromCache) && (
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-amber-500/20 border border-amber-500/30">
            <WifiOff className="h-4 w-4 text-amber-600 shrink-0" />
            <span className="text-sm font-medium text-amber-700 dark:text-amber-500">
              {!isOnline ? 'Offline — showing cached duties' : 'Showing cached data'}
            </span>
          </div>
        )}

        {/* Week Strip Calendar */}
        <WeekStrip
          currentWeek={currentWeek}
          selectedDate={selectedDate}
          onWeekChange={setCurrentWeek}
          onDaySelect={handleDaySelect}
          getDayInfo={getDayInfo}
        />

        {/* Filters */}
        <DutyFilters 
          statusFilter={statusFilter} 
          onStatusChange={setStatusFilter} 
          dateFilter={dateFilter} 
          onDateChange={setDateFilter} 
        />

        {/* Content */}
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <Card key={i} className="animate-pulse"><CardContent className="h-20" /></Card>
            ))}
          </div>
        ) : !hasDuties ? (
          <Card className="shadow-warm">
            <CardContent className="py-10 text-center">
              <CheckCircle2 className="h-10 w-10 text-farm-green mx-auto mb-3" />
              <h3 className="text-lg font-heading font-semibold mb-1">
                {statusFilter === 'completed' ? 'No completed duties yet' : 'All caught up!'}
              </h3>
              <p className="text-sm text-muted-foreground">
                {statusFilter === 'completed' ? 'Complete some duties to see them here.' : 'No pending duties found.'}
              </p>
            </CardContent>
          </Card>
        ) : isHistoryMode ? (
          <div className="space-y-6">
            {historyByDate.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">No duties found.</p>
            ) : (
              historyByDate.map(([dateStr, dayDuties]) => (
                <DutySection
                  key={dateStr}
                  title={dateStr === farmToday ? `Today · ${format(new Date(dateStr + 'T12:00:00'), 'MMM d')}` : format(new Date(dateStr + 'T12:00:00'), 'EEEE, MMM d')}
                  duties={dayDuties}
                  onStart={handleStartDuty}
                  bulkMode={bulkMode}
                  selectedDuties={selectedDuties}
                  onToggleSelect={toggleSelect}
                />
              ))
            )}
          </div>
        ) : showFilteredByDay ? (
          <DutySection
            title={isToday(selectedDate!) ? 'Today' : isTomorrow(selectedDate!) ? 'Tomorrow' : format(selectedDate!, 'EEEE, MMM d')}
            duties={selectedDayDuties}
            variant={isToday(selectedDate!) ? 'today' : 'default'}
            onStart={handleStartDuty}
            bulkMode={bulkMode}
            selectedDuties={selectedDuties}
            onToggleSelect={toggleSelect}
          />
        ) : (
          <div className="space-y-6">
            <DutySection
              title="Overdue"
              duties={sections.overdue}
              variant="overdue"
              onStart={handleStartDuty}
              bulkMode={bulkMode}
              selectedDuties={selectedDuties}
              onToggleSelect={toggleSelect}
            />

            <DutySection
              title={`Today · ${format(new Date(farmToday + 'T12:00:00'), 'MMM d')}`}
              duties={sections.today}
              variant="today"
              onStart={handleStartDuty}
              bulkMode={bulkMode}
              selectedDuties={selectedDuties}
              onToggleSelect={toggleSelect}
            />

            <DutySection
              title="Tomorrow"
              duties={sections.tomorrow}
              onStart={handleStartDuty}
              bulkMode={bulkMode}
              selectedDuties={selectedDuties}
              onToggleSelect={toggleSelect}
            />

            {Array.from(sections.upcoming.entries()).map(([dateStr, dayDuties]) => (
              <DutySection
                key={dateStr}
                title={format(new Date(dateStr + 'T12:00:00'), 'EEEE, MMM d')}
                duties={dayDuties}
                onStart={handleStartDuty}
                bulkMode={bulkMode}
                selectedDuties={selectedDuties}
                onToggleSelect={toggleSelect}
              />
            ))}

            {sections.past.length > 0 && (
              <Collapsible>
                <CollapsibleTrigger className="flex items-center gap-2 w-full text-sm font-heading font-bold uppercase tracking-wide text-muted-foreground py-2">
                  <ChevronDown className="h-4 w-4 transition-transform [[data-state=open]_&]:rotate-180" />
                  Completed & Dismissed ({sections.past.length})
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <DutySection
                    title=""
                    duties={sections.past}
                    onStart={handleStartDuty}
                    bulkMode={bulkMode}
                    selectedDuties={selectedDuties}
                    onToggleSelect={toggleSelect}
                  />
                </CollapsibleContent>
              </Collapsible>
            )}
          </div>
        )}

        {/* Bulk Action Bar */}
        {bulkMode && selectedDuties.size > 0 && (
          <div className="fixed bottom-20 left-0 right-0 z-50 px-4 sm:px-6">
            <Card className="max-w-2xl mx-auto shadow-lg border-primary/30 bg-card">
              <CardContent className="py-3 px-4">
                <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
                  <p className="text-sm font-medium">
                    {selectedDuties.size} selected
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="destructive" onClick={handleBulkDismiss} disabled={bulkLoading}>
                      <Trash2 className="h-3.5 w-3.5 mr-1" />Dismiss
                    </Button>
                    <Button size="sm" variant="default" onClick={handleBulkComplete} disabled={bulkLoading}>
                      <CheckCircle2 className="h-3.5 w-3.5 mr-1" />Complete
                    </Button>
                    <Button size="sm" variant="outline" onClick={handleBulkReschedule} disabled={bulkLoading}>
                      <CalendarClock className="h-3.5 w-3.5 mr-1" />Today
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
