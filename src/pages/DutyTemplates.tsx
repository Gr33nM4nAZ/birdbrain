import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { format, addDays, startOfWeek, endOfWeek, parseISO } from 'date-fns';
import { 
  LayoutTemplate, Plus, Play, Clock, Trophy, 
  Repeat, Users, Building2, Thermometer, Baby, Trash2, Edit, AlertCircle
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useFarm } from '@/hooks/useFarm';
import { useAuth } from '@/hooks/useAuth';
import { usePermissions } from '@/hooks/usePermissions';
import { useSubscription } from '@/hooks/useSubscription';
import { AppLayout } from '@/components/AppLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

interface GlobalTemplate {
  id: string;
  template_name: string;
  description: string | null;
  default_frequency: string;
  default_point_value: number | null;
  category: string | null;
  estimated_duration_minutes: number | null;
  default_checklist: { steps: string[] } | null;
}

interface FarmDuty {
  id: string;
  custom_name: string | null;
  description: string | null;
  point_value: number | null;
  is_recurring: boolean;
  recurrence_pattern: string | null;
  is_active: boolean;
  template_id: string | null;
  trigger_event: string | null;
  trigger_duration_days: number | null;
  global_duty_template: GlobalTemplate | null;
}

const TRIGGER_EVENT_OPTIONS = [
  { value: '', label: 'None (Manual)' },
  { value: 'BIRD_SICK', label: 'Bird Marked Sick' },
  { value: 'BIRD_HEALS', label: 'Bird Recovers' },
  { value: 'INCUBATION_BATCH_CREATED', label: 'Incubation Batch Started' },
  { value: 'BROODER_BATCH_STARTED', label: 'Brooder Batch Started' },
];

interface FarmUser {
  id: string;
  user_id: string;
  role: string;
  profiles: {
    full_name: string | null;
    email: string;
  } | null;
}

export default function DutyTemplates() {
  const { currentFarm } = useFarm();
  const { user } = useAuth();
  const { hasPermission, loading: permissionsLoading } = usePermissions();
  const { toast } = useToast();
  const { isFreeTier, maxScheduledDutiesPerWeek, canScheduleMoreDuties } = useSubscription();

  const [globalTemplates, setGlobalTemplates] = useState<GlobalTemplate[]>([]);
  const [farmDuties, setFarmDuties] = useState<FarmDuty[]>([]);
  const [farmUsers, setFarmUsers] = useState<FarmUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [scheduleDialogOpen, setScheduleDialogOpen] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<GlobalTemplate | null>(null);
  const [scheduleDate, setScheduleDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [scheduleTime, setScheduleTime] = useState<string>('');
  const [assignToUserId, setAssignToUserId] = useState<string>('');
  const [thisWeekDutyCount, setThisWeekDutyCount] = useState(0);

  const canManageDuties = hasPermission('duty:manage');

  useEffect(() => {
    fetchTemplates();
    fetchFarmUsers();
    fetchThisWeekDutyCount();
  }, [currentFarm]);

  const fetchThisWeekDutyCount = async () => {
    if (!currentFarm) return;
    
    const now = new Date();
    const weekStart = startOfWeek(now, { weekStartsOn: 0 });
    const weekEnd = endOfWeek(now, { weekStartsOn: 0 });

    const { count } = await supabase
      .from('duty_instances')
      .select('*', { count: 'exact', head: true })
      .eq('farm_id', currentFarm.id)
      .gte('scheduled_for_date', format(weekStart, 'yyyy-MM-dd'))
      .lte('scheduled_for_date', format(weekEnd, 'yyyy-MM-dd'));

    setThisWeekDutyCount(count || 0);
  };

  const canSchedule = canScheduleMoreDuties(thisWeekDutyCount);
  const limitReached = isFreeTier && maxScheduledDutiesPerWeek !== null && thisWeekDutyCount >= maxScheduledDutiesPerWeek;

  const fetchTemplates = async () => {
    setLoading(true);

    // Fetch global templates
    const { data: templates } = await supabase
      .from('global_duty_templates')
      .select('*')
      .order('category', { ascending: true });

    setGlobalTemplates((templates || []) as unknown as GlobalTemplate[]);

    // Fetch farm-specific duties
    if (currentFarm) {
      const { data: duties } = await supabase
        .from('farm_duties')
        .select(`
          *,
          global_duty_template:global_duty_templates (*)
        `)
        .eq('farm_id', currentFarm.id)
        .order('created_at', { ascending: false });

      setFarmDuties((duties || []) as unknown as FarmDuty[]);
    }

    setLoading(false);
  };

  const fetchFarmUsers = async () => {
    if (!currentFarm) return;

    try {
      // Step 1: Get farm users
      const { data: farmUsersData, error: farmUsersError } = await supabase
        .from('farm_users')
        .select('id, user_id, role')
        .eq('farm_id', currentFarm.id)
        .eq('is_active', true);

      if (farmUsersError || !farmUsersData || farmUsersData.length === 0) {
        setFarmUsers([]);
        return;
      }

      // Step 2: Get profiles for those users
      const userIds = farmUsersData.map(fu => fu.user_id);
      const { data: profilesData } = await supabase
        .from('profiles')
        .select('id, full_name, email')
        .in('id', userIds);

      // Combine the data
      const usersWithProfiles: FarmUser[] = farmUsersData.map(fu => ({
        id: fu.id,
        user_id: fu.user_id,
        role: fu.role,
        profiles: profilesData?.find(p => p.id === fu.user_id) || null,
      }));

      setFarmUsers(usersWithProfiles);
    } catch (error) {
      console.error('Error fetching farm users:', error);
      setFarmUsers([]);
    }
  };

  const handleScheduleFromTemplate = async () => {
    if (!selectedTemplate || !currentFarm || !user) return;

    // First create or find a farm_duty from this template
    let farmDutyId: string;

    // Check by template_id OR custom_name to prevent duplicate key constraint violation
    const existingDuty = farmDuties.find(
      d => d.template_id === selectedTemplate.id || 
           d.custom_name === selectedTemplate.template_name
    );
    
    if (existingDuty) {
      farmDutyId = existingDuty.id;
    } else {
      // Create new farm duty from template
      const { data: newDuty, error: dutyError } = await supabase
        .from('farm_duties')
        .insert({
          farm_id: currentFarm.id,
          template_id: selectedTemplate.id,
          custom_name: selectedTemplate.template_name,
          description: selectedTemplate.description,
          point_value: selectedTemplate.default_point_value || 1,
          checklist: selectedTemplate.default_checklist,
          created_by_user_id: user.id,
          is_recurring: false,
        })
        .select()
        .single();

      if (dutyError) {
        toast({
          title: 'Error creating duty',
          description: dutyError.message,
          variant: 'destructive',
        });
        return;
      }
      farmDutyId = newDuty.id;
    }

    // Create the duty instance
    const { data: newInstance, error: instanceError } = await supabase
      .from('duty_instances')
      .insert({
        farm_id: currentFarm.id,
        duty_id: farmDutyId,
        scheduled_for_date: scheduleDate,
        scheduled_time: scheduleTime || null,
        assigned_to_user_id: assignToUserId || null,
        assigned_by_user_id: assignToUserId ? user.id : null,
        status: 'pending',
      })
      .select()
      .single();

    if (instanceError) {
      toast({
        title: 'Error scheduling duty',
        description: instanceError.message,
        variant: 'destructive',
      });
      return;
    }

    const assigneeName = assignToUserId 
      ? farmUsers.find(u => u.user_id === assignToUserId)?.profiles?.full_name || 'team member'
      : null;

    // Create notification for assignee (including self-assignments as reminders)
    if (assignToUserId) {
      const isSelfAssignment = assignToUserId === user.id;
      
      await supabase.from('notifications').insert({
        user_id: assignToUserId,
        farm_id: currentFarm.id,
        type: 'duty_assigned',
        title: isSelfAssignment ? 'Duty Reminder Set' : 'New Duty Assigned',
        message: isSelfAssignment 
          ? `Reminder: ${selectedTemplate.template_name}` 
          : `You have been assigned: ${selectedTemplate.template_name}`,
        action_url: `/duties/${newInstance.id}`,
        related_duty_instance_id: newInstance.id,
      });

      // Send email notification
      try {
        await supabase.functions.invoke('send-notification-email', {
          body: {
            type: 'duty_assigned',
            userId: assignToUserId,
            data: {
              dutyName: selectedTemplate.template_name,
              dutyId: newInstance.id,
              scheduledDate: scheduleDate,
              assignedBy: isSelfAssignment ? 'yourself' : (user.user_metadata?.full_name || 'A team member'),
              farmName: currentFarm.farm_name,
            },
          },
        });
      } catch (emailError) {
        console.error('Failed to send email notification:', emailError);
      }
    }

    toast({
      title: 'Duty scheduled',
      description: `${selectedTemplate.template_name} has been scheduled for ${format(parseISO(scheduleDate), 'MMMM d, yyyy')}${assigneeName ? ` and assigned to ${assigneeName}` : ''}.`,
    });

    setScheduleDialogOpen(false);
    setSelectedTemplate(null);
    setAssignToUserId('');
    setScheduleTime('');
    fetchTemplates();
    fetchThisWeekDutyCount();
  };

  const groupedTemplates = globalTemplates.reduce((acc, template) => {
    const category = template.category || 'General';
    if (!acc[category]) acc[category] = [];
    acc[category].push(template);
    return acc;
  }, {} as Record<string, GlobalTemplate[]>);

  const getFrequencyBadge = (frequency: string) => {
    const colors: Record<string, string> = {
      daily: 'bg-farm-green/20 text-farm-green',
      weekly: 'bg-primary/20 text-primary',
      monthly: 'bg-farm-terracotta/20 text-farm-terracotta',
    };
    return colors[frequency] || 'bg-muted text-muted-foreground';
  };

  return (
    <AppLayout>
      <div className="space-y-6 animate-fade-in">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-heading font-bold text-foreground flex items-center gap-2">
              <LayoutTemplate className="h-8 w-8 text-farm-green" />
              Duty Templates
            </h1>
            <p className="text-muted-foreground">
              Schedule duties from templates or create custom ones
            </p>
          </div>
          <Button asChild>
            <Link to="/duties">
              View My Duties
            </Link>
          </Button>
        </div>

        {/* Limit Indicator for Free Tier */}
        {isFreeTier && maxScheduledDutiesPerWeek !== null && (
          <Alert variant={limitReached ? "destructive" : "default"} className={cn(
            !limitReached && "border-primary/30 bg-primary/5"
          )}>
            <AlertCircle className="h-4 w-4" />
            <AlertDescription className="flex items-center justify-between">
              <span>
                <strong>{thisWeekDutyCount}</strong> of <strong>{maxScheduledDutiesPerWeek}</strong> duties scheduled this week
                {limitReached && " — Limit reached"}
              </span>
              {limitReached && (
                <Button asChild size="sm" variant="outline" className="ml-4">
                  <Link to="/apply">Upgrade for unlimited</Link>
                </Button>
              )}
            </AlertDescription>
          </Alert>
        )}

        {/* Farm's Active Duties */}
        {farmDuties.length > 0 && (
          <Card className="shadow-warm">
            <CardHeader>
              <CardTitle className="font-heading">Your Farm's Duties</CardTitle>
              <CardDescription>Duties configured for this farm</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {farmDuties.map((duty) => (
                  <div
                    key={duty.id}
                    className="p-3 rounded-lg border bg-card hover:bg-accent/30 transition-colors"
                  >
                    <div className="flex items-start justify-between mb-2">
                      <h4 className="font-medium text-sm">
                        {duty.custom_name || duty.global_duty_template?.template_name}
                      </h4>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {duty.is_recurring && (
                        <Badge variant="secondary" className="text-xs">
                          <Repeat className="h-3 w-3 mr-1" />
                          Recurring
                        </Badge>
                      )}
                      {duty.trigger_event && (
                        <Badge className="text-xs bg-status-warning/20 text-status-warning border-status-warning/30">
                          <AlertCircle className="h-3 w-3 mr-1" />
                          {TRIGGER_EVENT_OPTIONS.find(t => t.value === duty.trigger_event)?.label || duty.trigger_event}
                        </Badge>
                      )}
                      {duty.trigger_duration_days && (
                        <Badge variant="outline" className="text-xs">
                          {duty.trigger_duration_days} days
                        </Badge>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Global Templates by Category */}
        <div className="space-y-6">
          <h2 className="text-xl font-heading font-semibold">Available Templates</h2>
          
          {loading ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <Card key={i} className="animate-pulse">
                  <CardContent className="h-32" />
                </Card>
              ))}
            </div>
          ) : (
            Object.entries(groupedTemplates).map(([category, templates]) => (
              <div key={category} className="space-y-3">
                <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
                  {category}
                </h3>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {templates.map((template) => (
                    <Card 
                      key={template.id} 
                      className="shadow-warm hover:shadow-warm-lg transition-all cursor-pointer"
                    >
                      <CardHeader className="pb-2">
                        <div className="flex items-start justify-between">
                          <CardTitle className="text-base font-heading">
                            {template.template_name}
                          </CardTitle>
                          <Badge className={cn('text-xs', getFrequencyBadge(template.default_frequency))}>
                            {template.default_frequency}
                          </Badge>
                        </div>
                      </CardHeader>
                      <CardContent>
                        {template.description && (
                          <p className="text-sm text-muted-foreground line-clamp-2 mb-3">
                            {template.description}
                          </p>
                        )}
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            {template.estimated_duration_minutes && (
                              <span className="flex items-center gap-1">
                                <Clock className="h-3 w-3" />
                                ~{template.estimated_duration_minutes}m
                              </span>
                            )}
                          </div>
                          <Dialog open={scheduleDialogOpen && selectedTemplate?.id === template.id} onOpenChange={(open) => {
                            setScheduleDialogOpen(open);
                            if (!open) {
                              setSelectedTemplate(null);
                              setAssignToUserId('');
                              setScheduleTime('');
                            }
                          }}>
                            <DialogTrigger asChild>
                              <Button 
                                size="sm" 
                                variant="outline"
                                onClick={() => setSelectedTemplate(template)}
                                disabled={limitReached}
                              >
                                <Plus className="h-3 w-3 mr-1" />
                                {limitReached ? 'Limit Reached' : 'Schedule'}
                              </Button>
                            </DialogTrigger>
                            <DialogContent>
                              <DialogHeader>
                                <DialogTitle className="font-heading">
                                  Schedule: {template.template_name}
                                </DialogTitle>
                                <DialogDescription>
                                  {template.description}
                                </DialogDescription>
                              </DialogHeader>
                              <div className="space-y-4 py-4">
                                <div className="space-y-2">
                                  <Label>Scheduled Date</Label>
                                  <Input
                                    type="date"
                                    value={scheduleDate}
                                    onChange={(e) => setScheduleDate(e.target.value)}
                                    min={format(new Date(), 'yyyy-MM-dd')}
                                  />
                                </div>
                                <div className="space-y-2">
                                  <Label>Due Time (optional)</Label>
                                  <Input
                                    type="time"
                                    value={scheduleTime}
                                    onChange={(e) => setScheduleTime(e.target.value)}
                                    placeholder="09:00"
                                  />
                                  <p className="text-xs text-muted-foreground">
                                    When should this duty be completed by? Leave empty for end of day.
                                  </p>
                                </div>
                                <div className="space-y-2">
                                  <Label>Assign To (optional)</Label>
                                  <Select value={assignToUserId || "unassigned"} onValueChange={(v) => setAssignToUserId(v === "unassigned" ? "" : v)}>
                                    <SelectTrigger>
                                      <SelectValue placeholder="Select team member" />
                                    </SelectTrigger>
                                    <SelectContent>
                                      <SelectItem value="unassigned">Unassigned</SelectItem>
                                      {farmUsers.map((fu) => (
                                        <SelectItem key={fu.user_id} value={fu.user_id}>
                                          {fu.profiles?.full_name || fu.profiles?.email || 'Unknown'} ({fu.role})
                                        </SelectItem>
                                      ))}
                                    </SelectContent>
                                  </Select>
                                  <p className="text-xs text-muted-foreground">
                                    Assign this duty to a specific team member.
                                  </p>
                                </div>
                              </div>
                              <DialogFooter>
                                <Button variant="outline" onClick={() => setScheduleDialogOpen(false)}>
                                  Cancel
                                </Button>
                                <Button onClick={handleScheduleFromTemplate}>
                                  Schedule Duty
                                </Button>
                              </DialogFooter>
                            </DialogContent>
                          </Dialog>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </AppLayout>
  );
}
