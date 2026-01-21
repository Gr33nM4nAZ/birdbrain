import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { format, isToday, startOfWeek, endOfWeek, startOfDay, endOfDay, addDays } from 'date-fns';
import { 
  ClipboardList, Plus, Trophy, ArrowRight, 
  CheckCircle2, Clock, AlertCircle
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useFarm } from '@/hooks/useFarm';
import { useAuth } from '@/hooks/useAuth';
import { useSubscription } from '@/hooks/useSubscription';
import { AppLayout } from '@/components/AppLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { StreakBadge } from '@/components/duties/StreakBadge';
import { PointsDisplay } from '@/components/duties/PointsEarned';
import { DutyCard, DutyInstance } from '@/components/duties/DutyCard';
import { DutyFilters, DutyStatusFilter, DutyDateFilter } from '@/components/duties/DutyFilters';
import { LockedFeaturePage } from '@/components/UpgradeComingSoonDialog';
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
  const { canUseDuties, isFreeTier } = useSubscription();
  const navigate = useNavigate();

  // Show locked page for Free tier users
  if (isFreeTier && !canUseDuties) {
    return (
      <AppLayout>
        <LockedFeaturePage
          featureName="Duties & Gamification"
          featureDescription="Track farm tasks, build streaks, and earn points with the gamified duty system. This feature is available on paid plans."
          icon={<ClipboardList className="h-8 w-8 text-muted-foreground" />}
        />
      </AppLayout>
    );
  }
  
  const [duties, setDuties] = useState<DutyInstance[]>([]);
  const [userStats, setUserStats] = useState<UserStats>({ 
    dutyStreakCurrent: 0, 
    dutyStreakBest: 0, 
    totalDutyPoints: 0 
  });
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<DutyStatusFilter>('pending');
  const [dateFilter, setDateFilter] = useState<DutyDateFilter>('today');
  const [todayStats, setTodayStats] = useState({ pending: 0, completed: 0, overdue: 0 });

  useEffect(() => {
    if (currentFarm && user) {
      fetchDuties();
      fetchUserStats();
    }
  }, [currentFarm, user, statusFilter, dateFilter]);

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

    // Apply date filter
    const now = new Date();
    if (dateFilter === 'today') {
      query = query
        .gte('scheduled_for_date', format(startOfDay(now), 'yyyy-MM-dd'))
        .lte('scheduled_for_date', format(endOfDay(now), 'yyyy-MM-dd'));
    } else if (dateFilter === 'week') {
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
    const today = format(new Date(), 'yyyy-MM-dd');
    const todayDuties = (data || []).filter(d => d.scheduled_for_date === today);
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
      toast({
        title: 'Error starting duty',
        description: error.message,
        variant: 'destructive',
      });
      return;
    }

    toast({
      title: 'Duty started',
      description: 'Good luck completing your duty!',
    });
    
    // Navigate directly to the duty detail page
    navigate(`/duties/${dutyId}`);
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

              <PointsDisplay totalPoints={userStats.totalDutyPoints} />
            </div>
          </CardContent>
        </Card>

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
                showActions
              />
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
