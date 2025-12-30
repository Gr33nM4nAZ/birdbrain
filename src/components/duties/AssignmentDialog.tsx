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

    setLoading(false);

    if (error) {
      toast({
        title: 'Assignment failed',
        description: error.message,
        variant: 'destructive',
      });
      return;
    }

    toast({
      title: 'Duty assigned',
      description: 'The duty has been assigned successfully.',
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
