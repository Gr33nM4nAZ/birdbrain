import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getFarmToday } from '@/lib/farmDateUtils';
import { supabase } from '@/integrations/supabase/client';
import { useFarm } from '@/hooks/useFarm';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Progress } from '@/components/ui/progress';
import { Users, ArrowRight, CheckCircle2, Clock, AlertCircle } from 'lucide-react';

interface TeamMemberStatus {
  userId: string;
  userName: string;
  totalDuties: number;
  completedDuties: number;
  pendingDuties: number;
  status: 'complete' | 'in_progress' | 'not_started';
}

export function TeamDutyOverview() {
  const { currentFarm } = useFarm();
  const [teamStatus, setTeamStatus] = useState<TeamMemberStatus[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchTeamStatus() {
      if (!currentFarm) {
        setLoading(false);
        return;
      }

      const today = getFarmToday(currentFarm.timezone);

      // Get all farm team members
      const { data: farmUsers } = await supabase
        .from('farm_users')
        .select(`
          user_id,
          profiles!farm_users_user_id_profiles_fkey(full_name)
        `)
        .eq('farm_id', currentFarm.id)
        .eq('is_active', true);

      if (!farmUsers || farmUsers.length === 0) {
        setTeamStatus([]);
        setLoading(false);
        return;
      }

      // Get today's duties assigned to team members
      const { data: duties } = await supabase
        .from('duty_instances')
        .select('assigned_to_user_id, status')
        .eq('farm_id', currentFarm.id)
        .eq('scheduled_for_date', today)
        .not('assigned_to_user_id', 'is', null);

      // Aggregate by user
      const userDutyMap: Record<string, { total: number; completed: number }> = {};

      duties?.forEach(duty => {
        if (!duty.assigned_to_user_id) return;
        
        if (!userDutyMap[duty.assigned_to_user_id]) {
          userDutyMap[duty.assigned_to_user_id] = { total: 0, completed: 0 };
        }
        
        userDutyMap[duty.assigned_to_user_id].total++;
        if (duty.status === 'completed') {
          userDutyMap[duty.assigned_to_user_id].completed++;
        }
      });

      // Build team status
      const status: TeamMemberStatus[] = farmUsers
        .filter(fu => userDutyMap[fu.user_id]) // Only show users with duties
        .map(fu => {
          const profileData = fu.profiles as { full_name: string | null } | null;
          const userData = userDutyMap[fu.user_id];
          const pending = userData.total - userData.completed;

          let statusType: 'complete' | 'in_progress' | 'not_started' = 'not_started';
          if (userData.completed === userData.total) {
            statusType = 'complete';
          } else if (userData.completed > 0) {
            statusType = 'in_progress';
          }

          return {
            userId: fu.user_id,
            userName: profileData?.full_name || 'Team Member',
            totalDuties: userData.total,
            completedDuties: userData.completed,
            pendingDuties: pending,
            status: statusType,
          };
        })
        .sort((a, b) => {
          // Sort: incomplete first, then by pending count
          if (a.status === 'complete' && b.status !== 'complete') return 1;
          if (a.status !== 'complete' && b.status === 'complete') return -1;
          return b.pendingDuties - a.pendingDuties;
        });

      setTeamStatus(status);
      setLoading(false);
    }

    fetchTeamStatus();
  }, [currentFarm]);

  if (loading || teamStatus.length === 0) {
    return null;
  }

  const allComplete = teamStatus.every(m => m.status === 'complete');
  const totalDuties = teamStatus.reduce((sum, m) => sum + m.totalDuties, 0);
  const completedDuties = teamStatus.reduce((sum, m) => sum + m.completedDuties, 0);
  const overallProgress = totalDuties > 0 ? (completedDuties / totalDuties) * 100 : 0;

  return (
    <Card className={`shadow-warm ${allComplete ? 'border-farm-green/30' : 'border-muted'}`}>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="font-heading flex items-center gap-2">
            <Users className="h-5 w-5 text-primary" />
            Team Progress
          </CardTitle>
          {allComplete ? (
            <Badge className="bg-farm-green text-white">
              <CheckCircle2 className="h-3 w-3 mr-1" />
              All Complete
            </Badge>
          ) : (
            <Badge variant="outline" className="text-muted-foreground">
              {completedDuties}/{totalDuties} Done
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Overall Progress */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Today's Team Progress</span>
            <span className="font-medium">{Math.round(overallProgress)}%</span>
          </div>
          <Progress value={overallProgress} className="h-2" />
        </div>

        {/* Team Members */}
        <div className="space-y-2">
          {teamStatus.slice(0, 5).map((member) => (
            <div
              key={member.userId}
              className={`flex items-center gap-3 p-2 rounded-md ${
                member.status === 'complete'
                  ? 'bg-farm-green/10'
                  : member.status === 'in_progress'
                  ? 'bg-farm-gold/10'
                  : 'bg-muted/50'
              }`}
            >
              <Avatar className="h-8 w-8">
                <AvatarFallback className="text-xs">
                  {member.userName.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{member.userName}</p>
                <p className="text-xs text-muted-foreground">
                  {member.completedDuties}/{member.totalDuties} duties
                </p>
              </div>
              <div className="shrink-0">
                {member.status === 'complete' ? (
                  <CheckCircle2 className="h-4 w-4 text-farm-green" />
                ) : member.status === 'in_progress' ? (
                  <Clock className="h-4 w-4 text-farm-gold" />
                ) : (
                  <AlertCircle className="h-4 w-4 text-muted-foreground" />
                )}
              </div>
            </div>
          ))}
        </div>

        {teamStatus.length > 5 && (
          <p className="text-xs text-muted-foreground text-center">
            +{teamStatus.length - 5} more team members
          </p>
        )}

        {/* Actions */}
        <div className="pt-2">
          <Button asChild variant="outline" size="sm" className="w-full">
            <Link to="/farm-team">
              Manage Team
              <ArrowRight className="h-3 w-3 ml-1" />
            </Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
