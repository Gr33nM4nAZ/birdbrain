import { useState, useEffect, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { format, startOfWeek, endOfWeek, isPast } from 'date-fns';
import { getFarmToday } from '@/lib/farmDateUtils';
import { 
  ClipboardList, Plus, ArrowRight, 
  CheckCircle2, Clock, AlertCircle, Trash2, CalendarClock, SquareCheckBig
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useFarm } from '@/hooks/useFarm';
import { useAuth } from '@/hooks/useAuth';
import { useSubscription } from '@/hooks/useSubscription';
import { AppLayout } from '@/components/AppLayout';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { StreakBadge } from '@/components/duties/StreakBadge';
import { DutyCard, DutyInstance } from '@/components/duties/DutyCard';
import { DutyFilters, DutyStatusFilter, DutyDateFilter } from '@/components/duties/DutyFilters';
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
  
  const [duties, setDuties] = useState<DutyInstance[]>([]);
  const [userStats, setUserStats] = useState<UserStats>({ 
    dutyStreakCurrent: 0, 
    dutyStreakBest: 0, 
    totalDutyPoints: 0 
  });
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<DutyStatusFilter>('pending');
  const [dateFilter, setDateFilter] = useState<DutyDateFilter>('all');
  const [todayStats, setTodayStats] = useState({ pending: 0, completed: 0, overdue: 0 });
  const [selectedDuties, setSelectedDuties] = useState<Set<string>>(new Set());
  const [bulkMode, setBulkMode] = useState(false);
  const [bulkLoading, setBulkLoading] = useState(false);

  // Calculate overdue duties
  const overdueDuties = useMemo(() => {
    const farmToday = getFarmToday(currentFarm?.timezone);
    return duties.filter(d => {
      if (d.status === 'completed' || d.status === 'skipped') return false;
      const dateStr = d.scheduled_for_date;
      const timeStr = d.scheduled_time || '23:59:59';
      const [year, month, day] = dateStr.split('-').map(Number);
      const [hours, minutes, seconds = 0] = timeStr.split(':').map(Number);
      const scheduledDateTime = new Date(year, month - 1, day, hours, minutes, seconds);
      return isPast(scheduledDateTime);
    });
  }, [duties, currentFarm?.timezone]);

  const overdueCount = overdueDuties.length;

  useEffect(() => {
    if (currentFarm && user) {
      fetchDuties();
      fetchUserStats();
    }
  }, [currentFarm, user, statusFilter, dateFilter]);

  // Reset selections when filters change
  useEffect(() => {
    setSelectedDuties(new Set());
  }, [statusFilter, dateFilter]);

  const fetchUserStats = async () => {
    if (!user) return;
    
    const { data } = await supabase
      .from('profiles')
      .select('duty_streak_current, duty_streak_best, total_duty_points')
      .eq('id', user.id)
      .single();

    if (data) {
      setUserStats({
        dutyStreakCurrent: data.duty_streak_current || 0,
        dutyStreakBest: data.duty_streak_best || 0,
        totalDutyPoints: data.total_duty_points || 0,
      });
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
          custom_name,
          description,
          point_value,
          checklist,
          estimated_duration_minutes,
          time_window_start,
          time_window_end,
          global_duty_template:global_duty_templates (
            template_name,
            description,
            default_checklist
          )
        )
      `)
      .eq('farm_id', currentFarm.id);

    // Apply status filter
    if (statusFilter !== 'all') {
      query = query.eq('status', statusFilter);
    }

    // Apply date filter using farm timezone
    const farmToday = getFarmToday(currentFarm?.timezone);
    if (dateFilter === 'today') {
      query = query.eq('scheduled_for_date', farmToday);
    } else if (dateFilter === 'week') {
      const now = new Date();
      query = query
        .gte('scheduled_for_date', format(startOfWeek(now), 'yyyy-MM-dd'))
        .lte('scheduled_for_date', format(endOfWeek(now), 'yyyy-MM-dd'));
    }

    query = query.order('scheduled_for_date', { ascending: true });

    const { data, error } = await query;

    if (error) {
      console.error('Error fetching duties:', error);
      setLoading(false);
      return;
    }

    setDuties((data || []) as unknown as DutyInstance[]);
    
    // Calculate today's stats
    const todayDuties = (data || []).filter(d => d.scheduled_for_date === farmToday);
    setTodayStats({
      pending: todayDuties.filter(d => d.status === 'pending').length,
      completed: todayDuties.filter(d => d.status === 'completed').length,
      overdue: todayDuties.filter(d => d.status === 'pending' && new Date(d.scheduled_for_date) < new Date()).length,
    });
    
    setLoading(false);
  };

  const handleStartDuty = async (dutyId: string) => {
    const { error } = await supabase
      .from('duty_instances')
      .update({ 
        status: 'in_progress',
        started_at: new Date().toISOString()
      })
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
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAllOverdue = () => {
    setSelectedDuties(new Set(overdueDuties.map(d => d.id)));
  };

  const clearSelection = () => {
    setSelectedDuties(new Set());
    setBulkMode(false);
  };

  const handleBulkDismiss = async () => {
    if (selectedDuties.size === 0) return;
    setBulkLoading(true);
    const ids = Array.from(selectedDuties);

    const { error } = await supabase
      .from('duty_instances')
      .update({ 
        status: 'skipped' as any,
        skipped_reason: 'Bulk dismissed as overdue',
        updated_at: new Date().toISOString()
      })
      .in('id', ids);

    setBulkLoading(false);
    if (error) {
      toast({ title: 'Error dismissing duties', description: error.message, variant: 'destructive' });
      return;
    }
    toast({ title: `${ids.length} duties dismissed`, description: 'Overdue duties have been cleared.' });
    clearSelection();
    fetchDuties();
  };

  const handleBulkComplete = async () => {
    if (selectedDuties.size === 0) return;
    setBulkLoading(true);
    const ids = Array.from(selectedDuties);

    const { error } = await supabase
      .from('duty_instances')
      .update({ 
        status: 'completed',
        completed_at: new Date().toISOString(),
        completed_by_user_id: user?.id,
        updated_at: new Date().toISOString()
      })
      .in('id', ids);

    setBulkLoading(false);
    if (error) {
      toast({ title: 'Error completing duties', description: error.message, variant: 'destructive' });
      return;
    }
    toast({ title: `${ids.length} duties completed`, description: 'Selected duties marked as complete.' });
    clearSelection();
    fetchDuties();
    fetchUserStats();
  };

  const handleBulkReschedule = async () => {
    if (selectedDuties.size === 0) return;
    setBulkLoading(true);
    const ids = Array.from(selectedDuties);
    const farmToday = getFarmToday(currentFarm?.timezone);

    const { error } = await supabase
      .from('duty_instances')
      .update({ 
        scheduled_for_date: farmToday,
        updated_at: new Date().toISOString()
      })
      .in('id', ids);

    setBulkLoading(false);
    if (error) {
      toast({ title: 'Error rescheduling duties', description: error.message, variant: 'destructive' });
      return;
    }
    toast({ title: `${ids.length} duties rescheduled`, description: 'Moved to today\'s schedule.' });
    clearSelection();
    fetchDuties();
  };

  return (
    <AppLayout>
      <div className="space-y-6 animate-fade-in">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-heading font-bold text-foreground flex items-center gap-2">
              <ClipboardList className="h-8 w-8 text-farm-green" />
              My Duties
            </h1>
            <p className="text-muted-foreground">
              Track and complete your farm tasks
            </p>
          </div>
          <Button asChild>
            <Link to="/duty-templates">
              <Plus className="h-4 w-4 mr-2" />
              Manage Templates
            </Link>
          </Button>
        </div>

        {/* Gamification Stats Bar */}
        <Card className="shadow-warm bg-gradient-to-r from-farm-gold/10 to-farm-green/10 border-farm-gold/30">
          <CardContent className="py-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <StreakBadge 
                currentStreak={userStats.dutyStreakCurrent} 
                bestStreak={userStats.dutyStreakBest}
                showBest
                size="lg"
              />
              
              <div className="flex items-center gap-6">
                <div className="text-center">
                  <div className="text-2xl font-bold font-heading text-farm-green">
                    {todayStats.completed}
                  </div>
                  <div className="text-xs text-muted-foreground">Completed Today</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold font-heading text-status-warning">
                    {todayStats.pending}
                  </div>
                  <div className="text-xs text-muted-foreground">Pending</div>
                </div>
                {todayStats.overdue > 0 && (
                  <div className="text-center">
                    <div className="text-2xl font-bold font-heading text-destructive">
                      {todayStats.overdue}
                    </div>
                    <div className="text-xs text-muted-foreground">Overdue</div>
                  </div>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Overdue Banner */}
        {overdueCount > 0 && !loading && (
          <Card className="border-destructive/40 bg-destructive/5">
            <CardContent className="py-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <AlertCircle className="h-5 w-5 text-destructive shrink-0" />
                  <div>
                    <p className="font-semibold text-foreground">
                      {overdueCount} overdue {overdueCount === 1 ? 'duty' : 'duties'}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      Select and dismiss old ones to clean up your list.
                    </p>
                  </div>
                </div>
                <div className="flex gap-2">
                  {!bulkMode ? (
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={() => setBulkMode(true)}
                    >
                      <SquareCheckBig className="h-4 w-4 mr-1" />
                      Bulk Manage
                    </Button>
                  ) : (
                    <>
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={selectAllOverdue}
                      >
                        Select All Overdue
                      </Button>
                      <Button 
                        variant="ghost" 
                        size="sm"
                        onClick={clearSelection}
                      >
                        Cancel
                      </Button>
                    </>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Filters */}
        <DutyFilters
          statusFilter={statusFilter}
          onStatusChange={setStatusFilter}
          dateFilter={dateFilter}
          onDateChange={setDateFilter}
        />

        {/* Duties List */}
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <Card key={i} className="animate-pulse">
                <CardContent className="h-24" />
              </Card>
            ))}
          </div>
        ) : duties.length === 0 ? (
          <Card className="shadow-warm">
            <CardContent className="py-12 text-center">
              <CheckCircle2 className="h-12 w-12 text-farm-green mx-auto mb-4" />
              <h3 className="text-lg font-heading font-semibold mb-2">
                {statusFilter === 'completed' ? 'No completed duties yet' : 'All caught up!'}
              </h3>
              <p className="text-muted-foreground mb-4">
                {statusFilter === 'completed' 
                  ? 'Complete some duties to see them here.'
                  : 'You have no pending duties for this period.'}
              </p>
              <Button asChild variant="outline">
                <Link to="/duty-calendar">
                  View Calendar
                  <ArrowRight className="h-4 w-4 ml-2" />
                </Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {duties.map((duty) => (
              <DutyCard
                key={duty.id}
                duty={duty}
                onStart={handleStartDuty}
                showActions={!bulkMode}
                bulkMode={bulkMode}
                selected={selectedDuties.has(duty.id)}
                onToggleSelect={toggleSelect}
              />
            ))}
          </div>
        )}

        {/* Bulk Action Bar — fixed at bottom */}
        {bulkMode && selectedDuties.size > 0 && (
          <div className="fixed bottom-20 left-0 right-0 z-50 px-4 sm:px-6">
            <Card className="max-w-2xl mx-auto shadow-lg border-primary/30 bg-card">
              <CardContent className="py-3 px-4">
                <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
                  <p className="text-sm font-medium">
                    {selectedDuties.size} {selectedDuties.size === 1 ? 'duty' : 'duties'} selected
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button 
                      size="sm" 
                      variant="destructive"
                      onClick={handleBulkDismiss}
                      disabled={bulkLoading}
                    >
                      <Trash2 className="h-3.5 w-3.5 mr-1" />
                      Dismiss
                    </Button>
                    <Button 
                      size="sm" 
                      variant="default"
                      onClick={handleBulkComplete}
                      disabled={bulkLoading}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                      Complete
                    </Button>
                    <Button 
                      size="sm" 
                      variant="outline"
                      onClick={handleBulkReschedule}
                      disabled={bulkLoading}
                    >
                      <CalendarClock className="h-3.5 w-3.5 mr-1" />
                      Reschedule to Today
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
