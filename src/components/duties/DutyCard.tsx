import { Link, useNavigate } from 'react-router-dom';
import { format, isPast, isToday, differenceInHours } from 'date-fns';
import { toZonedTime } from 'date-fns-tz';
import { 
  Clock, Trophy, AlertCircle, Play, CheckCircle2, 
  ChevronRight, User, Building2, Thermometer, Baby, Zap
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { MiniChecklist } from './ChecklistProgress';
import { useFarm } from '@/hooks/useFarm';

export interface DutyInstance {
  id: string;
  duty_id: string;
  scheduled_for_date: string;
  scheduled_time?: string | null;
  status: string;
  checklist_progress?: { completed: string[] } | null | unknown;
  notes?: string | null;
  assigned_to_user_id?: string | null;
  completed_at?: string | null;
  started_at?: string | null;
  related_housing_id?: string | null;
  related_incubator_id?: string | null;
  related_brooder_id?: string | null;
  related_bird_id?: string | null;
  related_flock_id?: string | null;
  related_batch_id?: string | null;
  farm_duty?: {
    custom_name?: string | null;
    description?: string | null;
    point_value?: number | null;
    checklist?: { steps: string[] } | null;
    estimated_duration_minutes?: number | null;
    time_window_start?: string | null;
    time_window_end?: string | null;
    trigger_event?: string | null;
    trigger_duration_days?: number | null;
    global_duty_template?: {
      template_name: string;
      description?: string | null;
      default_checklist?: { steps: string[] } | null;
    } | null;
  };
  assigned_user?: {
    full_name?: string | null;
    email: string;
  } | null;
}

interface DutyCardProps {
  duty: DutyInstance;
  onStart?: (id: string) => void;
  onComplete?: (id: string) => void;
  showActions?: boolean;
  compact?: boolean;
  className?: string;
  bulkMode?: boolean;
  selected?: boolean;
  onToggleSelect?: (id: string) => void;
}

export function DutyCard({ 
  duty, 
  onStart, 
  onComplete, 
  showActions = true,
  compact = false,
  className,
  bulkMode = false,
  selected = false,
  onToggleSelect,
}: DutyCardProps) {
  const { currentFarm } = useFarm();
  const farmTimezone = currentFarm?.timezone || 'America/New_York';
  
  const name = duty.farm_duty?.custom_name || duty.farm_duty?.global_duty_template?.template_name || 'Duty';
  const description = duty.farm_duty?.description || duty.farm_duty?.global_duty_template?.description;
  const points = duty.farm_duty?.point_value || 1;
  const checklist = duty.farm_duty?.checklist?.steps || duty.farm_duty?.global_duty_template?.default_checklist?.steps || [];
  const progress = duty.checklist_progress as { completed?: string[] } | null | undefined;
  const completedSteps = progress?.completed?.length || 0;
  
  // Create a proper DateTime combining date and time, respecting farm timezone
  const scheduledDateTime = (() => {
    // Build a date string that will be interpreted in farm's timezone
    const dateStr = duty.scheduled_for_date;
    const timeStr = duty.scheduled_time || '23:59:59';
    
    // Create a date string in ISO format with the farm's local time
    const [year, month, day] = dateStr.split('-').map(Number);
    const [hours, minutes, seconds = 0] = timeStr.split(':').map(Number);
    
    // Create a date object
    const date = new Date(year, month - 1, day, hours, minutes, seconds);
    return date;
  })();

  // Get current time in farm's timezone for accurate comparison
  const now = new Date();
  const nowInFarmTz = toZonedTime(now, farmTimezone);
  
  const scheduledDate = new Date(duty.scheduled_for_date);
  const isOverdue = isPast(scheduledDateTime) && duty.status !== 'completed' && duty.status !== 'skipped';
  const isDueToday = isToday(scheduledDate);
  const hoursUntilDue = differenceInHours(scheduledDateTime, now);
  const isUrgent = !isOverdue && isDueToday && hoursUntilDue <= 2 && hoursUntilDue > 0 && duty.status !== 'completed';

  const getStatusColor = () => {
    if (duty.status === 'completed') return 'bg-farm-green/10 border-farm-green/30';
    if (duty.status === 'skipped') return 'bg-muted border-muted-foreground/20 opacity-60';
    if (isOverdue) return 'bg-destructive/10 border-destructive/30';
    if (isUrgent) return 'bg-status-warning/10 border-status-warning/30';
    if (duty.status === 'in_progress') return 'bg-primary/10 border-primary/30';
    return 'bg-card border-border';
  };

  const getRelatedIcon = () => {
    if (duty.related_housing_id) return Building2;
    if (duty.related_incubator_id) return Thermometer;
    if (duty.related_brooder_id) return Baby;
    return null;
  };

  const RelatedIcon = getRelatedIcon();

  // Format the display time
  const formatDueTime = () => {
    if (duty.scheduled_time) {
      const timeDisplay = format(scheduledDateTime, 'h:mm a');
      if (!isDueToday) {
        return `Due by ${timeDisplay} on ${format(scheduledDate, 'MMM d')}`;
      }
      return `Due by ${timeDisplay}`;
    }
    return isDueToday ? 'Due today' : format(scheduledDate, 'MMM d');
  };

  if (compact) {
    return (
      <Link 
        to={`/duties/${duty.id}`}
        className={cn(
          'flex items-center gap-3 p-3 rounded-lg border transition-all hover:shadow-md',
          getStatusColor(),
          className
        )}
      >
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-medium text-sm truncate">{name}</span>
            {isOverdue && <AlertCircle className="h-4 w-4 text-destructive shrink-0" />}
            {isUrgent && !isOverdue && <Clock className="h-4 w-4 text-status-warning shrink-0" />}
          </div>
          {checklist.length > 0 && (
            <MiniChecklist completedCount={completedSteps} totalCount={checklist.length} className="mt-1" />
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <ChevronRight className="h-4 w-4 text-muted-foreground" />
        </div>
      </Link>
    );
  }

  const navigateTo = useNavigate();

  const handleCardClick = (e: React.MouseEvent) => {
    if (bulkMode) return;
    // Don't navigate if clicking a button or checkbox
    const target = e.target as HTMLElement;
    if (target.closest('button') || target.closest('[role="checkbox"]') || target.closest('a')) return;
    navigateTo(`/duties/${duty.id}`);
  };

  return (
    <Card 
      className={cn('shadow-warm transition-all hover:shadow-warm-lg cursor-pointer', getStatusColor(), className)}
      onClick={handleCardClick}
    >
      <CardContent className="p-4">
        <div className="flex items-start gap-3">
          {bulkMode && (
            <div className="pt-1 shrink-0">
              <Checkbox
                checked={selected}
                onCheckedChange={() => onToggleSelect?.(duty.id)}
                aria-label={`Select ${name}`}
              />
            </div>
          )}
          <div className="flex items-start justify-between gap-3 flex-1 min-w-0">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              {isOverdue && (
                <Badge variant="destructive" className="text-xs">
                  <AlertCircle className="h-3 w-3 mr-1" />
                  Overdue
                </Badge>
              )}
              {isUrgent && !isOverdue && (
                <Badge className="text-xs bg-status-warning text-white">
                  <Clock className="h-3 w-3 mr-1" />
                  Urgent
                </Badge>
              )}
              {duty.status === 'in_progress' && (
                <Badge className="text-xs bg-primary">In Progress</Badge>
              )}
              {duty.status === 'completed' && (
                <Badge className="text-xs bg-farm-green">
                  <CheckCircle2 className="h-3 w-3 mr-1" />
                  Complete
                </Badge>
              )}
              {duty.status === 'skipped' && (
                <Badge variant="secondary" className="text-xs">
                  Dismissed
                </Badge>
              )}
              {duty.farm_duty?.trigger_event && (
                <Badge className="text-xs bg-status-warning/20 text-status-warning border-status-warning/30">
                  <Zap className="h-3 w-3 mr-1" />
                  Auto
                </Badge>
              )}
            </div>
            
            <h3 className="font-heading font-semibold text-foreground">{name}</h3>
            {description && (
              <p className="text-sm text-muted-foreground line-clamp-2 mt-0.5">{description}</p>
            )}
            
            <div className="flex flex-wrap items-center gap-3 mt-3 text-xs text-muted-foreground">
              <div className="flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" />
                {formatDueTime()}
              </div>
              
              {RelatedIcon && (
                <div className="flex items-center gap-1">
                  <RelatedIcon className="h-3.5 w-3.5" />
                  <span>Asset linked</span>
                </div>
              )}
              
              {duty.assigned_user && (
                <div className="flex items-center gap-1">
                  <User className="h-3.5 w-3.5" />
                  <span>{duty.assigned_user.full_name || duty.assigned_user.email}</span>
                </div>
              )}
            </div>
            
            {checklist.length > 0 && (
              <div className="mt-3">
                <MiniChecklist completedCount={completedSteps} totalCount={checklist.length} />
              </div>
            )}
          </div>
          
          <div className="flex flex-col items-end gap-2 shrink-0">
            
            {showActions && duty.status !== 'completed' && (
              <div className="flex gap-2">
                {duty.status === 'pending' && onStart && (
                  <Button size="sm" onClick={() => onStart(duty.id)}>
                    <Play className="h-3 w-3 mr-1" />
                    Start
                  </Button>
                )}
                {duty.status === 'in_progress' && (
                  <Button size="sm" asChild>
                    <Link to={`/duties/${duty.id}`}>
                      Continue
                    </Link>
                  </Button>
                )}
              </div>
            )}
          </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
