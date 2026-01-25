import { useState, useEffect } from 'react';
import { User } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useFarm } from '@/hooks/useFarm';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';

interface FarmUser {
  id: string;
  user_id: string;
  role: string;
  profiles?: {
    full_name: string | null;
    email: string;
  } | null;
}

interface AssignmentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  dutyInstanceId: string;
  currentAssigneeId?: string | null;
  onAssigned: () => void;
}

export function AssignmentDialog({
  open,
  onOpenChange,
  dutyInstanceId,
  currentAssigneeId,
  onAssigned,
}: AssignmentDialogProps) {
  const { currentFarm } = useFarm();
  const { toast } = useToast();
  const [farmUsers, setFarmUsers] = useState<FarmUser[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<string>(currentAssigneeId || '');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open && currentFarm) {
      fetchFarmUsers();
    }
  }, [open, currentFarm]);

  useEffect(() => {
    setSelectedUserId(currentAssigneeId || '');
  }, [currentAssigneeId]);

  const fetchFarmUsers = async () => {
    if (!currentFarm) return;

    // First get farm users
    const { data: farmUsersData, error: farmUsersError } = await supabase
      .from('farm_users')
      .select('id, user_id, role')
      .eq('farm_id', currentFarm.id)
      .eq('is_active', true);

    if (farmUsersError || !farmUsersData) {
      console.error('Error fetching farm users:', farmUsersError);
      return;
    }

    // Then get profiles for those users
    const userIds = farmUsersData.map(fu => fu.user_id);
    const { data: profilesData } = await supabase
      .from('profiles')
      .select('id, full_name, email')
      .in('id', userIds);

    // Combine the data
    const usersWithProfiles: FarmUser[] = farmUsersData.map(fu => ({
      ...fu,
      profiles: profilesData?.find(p => p.id === fu.user_id) || null,
    }));

    setFarmUsers(usersWithProfiles);
  };

  const handleAssign = async () => {
    if (!selectedUserId) {
      toast({
        title: 'Select a user',
        description: 'Please select a team member to assign this duty to.',
        variant: 'destructive',
      });
      return;
    }

    setLoading(true);
    
    const { error } = await supabase
      .from('duty_instances')
      .update({ assigned_to_user_id: selectedUserId })
      .eq('id', dutyInstanceId);

    if (error) {
      setLoading(false);
      toast({
        title: 'Assignment failed',
        description: error.message,
        variant: 'destructive',
      });
      return;
    }

    // Fetch duty details for the notification
    const { data: dutyData } = await supabase
      .from('duty_instances')
      .select(`
        id,
        scheduled_for_date,
        farm_duty:farm_duties(custom_name, global_duty_template:global_duty_templates(template_name))
      `)
      .eq('id', dutyInstanceId)
      .single();

    const dutyName = dutyData?.farm_duty?.custom_name || 
      dutyData?.farm_duty?.global_duty_template?.template_name || 'Farm Duty';

    // Get assignee info for notification
    const assignee = farmUsers.find(u => u.user_id === selectedUserId);
    const assigneeName = assignee?.profiles?.full_name || assignee?.profiles?.email || 'Team member';

    // Create in-app notification for the assignee (including self-assignments as reminders)
    const { data: { user } } = await supabase.auth.getUser();
    const isSelfAssignment = selectedUserId === user?.id;
    
    await supabase.from('notifications').insert({
      user_id: selectedUserId,
      farm_id: currentFarm?.id,
      type: 'duty_assigned',
      title: isSelfAssignment ? 'Duty Reminder Set' : 'New Duty Assigned',
      message: isSelfAssignment ? `Reminder: ${dutyName}` : `You have been assigned: ${dutyName}`,
      action_url: `/duties/${dutyInstanceId}`,
      related_duty_instance_id: dutyInstanceId,
    });

    // Send email notification
    try {
      await supabase.functions.invoke('send-notification-email', {
        body: {
          type: 'duty_assigned',
          userId: selectedUserId,
          data: {
            dutyName,
            dutyId: dutyInstanceId,
            scheduledDate: dutyData?.scheduled_for_date,
            assignedBy: isSelfAssignment ? 'yourself' : (user?.user_metadata?.full_name || 'A team member'),
            farmName: currentFarm?.farm_name,
          },
        },
      });
    } catch (emailError) {
      console.error('Failed to send email notification:', emailError);
    }

    setLoading(false);

    toast({
      title: 'Duty assigned',
      description: `${dutyName} has been assigned to ${assigneeName}.`,
    });

    onAssigned();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-heading">Assign Duty</DialogTitle>
          <DialogDescription>
            Choose a team member to assign this duty to.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="assignee">Assign to</Label>
            <Select value={selectedUserId} onValueChange={setSelectedUserId}>
              <SelectTrigger id="assignee">
                <SelectValue placeholder="Select team member" />
              </SelectTrigger>
              <SelectContent>
                {farmUsers.map((fu) => (
                  <SelectItem key={fu.user_id} value={fu.user_id}>
                    <div className="flex items-center gap-2">
                      <User className="h-4 w-4 text-muted-foreground" />
                      <span>{fu.profiles?.full_name || fu.profiles?.email}</span>
                      <span className="text-xs text-muted-foreground capitalize">
                        ({fu.role.replace('_', ' ')})
                      </span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleAssign} disabled={loading || !selectedUserId}>
            {loading ? 'Assigning...' : 'Assign Duty'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
