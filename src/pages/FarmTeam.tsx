import { useState, useEffect } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { AppLayout } from '@/components/AppLayout';
import { useFarm } from '@/hooks/useFarm';
import { useAuth } from '@/hooks/useAuth';
import { useSubscription } from '@/hooks/useSubscription';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Users, UserPlus, Trash2, Clock, Mail } from 'lucide-react';
import { format } from 'date-fns';
import { InviteTeamMemberDialog } from '@/components/InviteTeamMemberDialog';
import { UpgradePrompt, LimitIndicator } from '@/components/UpgradePrompt';
import { LimitedActionButton, FEATURE_KEYS } from '@/components/LimitedActionButton';
import type { Database } from '@/integrations/supabase/types';

type AppRole = Database['public']['Enums']['app_role'];

interface TeamMember {
  id: string;
  user_id: string;
  role: AppRole;
  is_active: boolean;
  joined_at: string | null;
  profile: {
    full_name: string | null;
    email: string | null;
  } | null;
}

interface PendingInvitation {
  id: string;
  email: string;
  role: AppRole;
  status: string;
  created_at: string | null;
  expires_at: string | null;
}

const ROLE_LABELS: Record<AppRole, string> = {
  owner: 'Owner',
  admin: 'Admin',
  manager: 'Manager',
  farm_hand: 'Farm Hand',
  contractor: 'Contractor',
  recruit: 'Recruit',
  sponsor: 'Sponsor',
  customer: 'Customer',
};

const ROLE_COLORS: Record<AppRole, string> = {
  owner: 'bg-amber-500/20 text-amber-700 dark:text-amber-400',
  admin: 'bg-purple-500/20 text-purple-700 dark:text-purple-400',
  manager: 'bg-blue-500/20 text-blue-700 dark:text-blue-400',
  farm_hand: 'bg-green-500/20 text-green-700 dark:text-green-400',
  contractor: 'bg-orange-500/20 text-orange-700 dark:text-orange-400',
  recruit: 'bg-gray-500/20 text-gray-700 dark:text-gray-400',
  sponsor: 'bg-pink-500/20 text-pink-700 dark:text-pink-400',
  customer: 'bg-teal-500/20 text-teal-700 dark:text-teal-400',
};

export default function FarmTeam() {
  const { currentFarm } = useFarm();
  const { user } = useAuth();
  const { toast } = useToast();
  const { canAddMoreTeamMembers, plan } = useSubscription();
  
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [pendingInvitations, setPendingInvitations] = useState<PendingInvitation[]>([]);
  const [loading, setLoading] = useState(true);
  const [isOwner, setIsOwner] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [inviteDialogOpen, setInviteDialogOpen] = useState(false);

  const canInvite = canAddMoreTeamMembers(teamMembers.length);

  useEffect(() => {
    if (currentFarm && user) {
      // Set owner status immediately (synchronous check)
      const ownerStatus = currentFarm.owner_user_id === user.id;
      setIsOwner(ownerStatus);
      
      if (ownerStatus) {
        setIsAdmin(true);
      } else {
        // Only need async check for non-owners
        checkUserRole();
      }
      fetchTeamData();
    } else if (!currentFarm) {
      // No farm selected - stop loading and reset state
      setLoading(false);
      setTeamMembers([]);
      setPendingInvitations([]);
      setIsOwner(false);
      setIsAdmin(false);
    }
  }, [currentFarm, user]);

  const checkUserRole = async () => {
    if (!currentFarm || !user) return;
    
    const { data } = await supabase
      .from('farm_users')
      .select('role')
      .eq('farm_id', currentFarm.id)
      .eq('user_id', user.id)
      .eq('is_active', true)
      .maybeSingle();
    
    setIsAdmin(data?.role === 'admin');
  };

  const fetchTeamData = async () => {
    if (!currentFarm) return;
    setLoading(true);

    // Fetch team members with profiles
    const { data: members, error: membersError } = await supabase
      .from('farm_users')
      .select(`
        id,
        user_id,
        role,
        is_active,
        joined_at,
        profile:profiles!farm_users_user_id_profiles_fkey(full_name, email)
      `)
      .eq('farm_id', currentFarm.id)
      .eq('is_active', true)
      .order('joined_at', { ascending: true });

    if (membersError) {
      console.error('Error fetching team members:', membersError);
    } else {
      setTeamMembers(members as unknown as TeamMember[]);
    }

    // Fetch pending invitations
    const { data: invites, error: invitesError } = await supabase
      .from('farm_invitations')
      .select('id, email, role, status, created_at, expires_at')
      .eq('farm_id', currentFarm.id)
      .eq('status', 'pending')
      .order('created_at', { ascending: false });

    if (invitesError) {
      console.error('Error fetching invitations:', invitesError);
    } else {
      setPendingInvitations(invites || []);
    }

    setLoading(false);
  };

  const handleRoleChange = async (memberId: string, userId: string, newRole: AppRole) => {
    if (!currentFarm) return;

    // Can't change owner's role
    if (currentFarm.owner_user_id === userId) {
      toast({ 
        title: "Cannot change owner role", 
        description: "The farm owner's role cannot be changed.",
        variant: "destructive" 
      });
      return;
    }

    const { error } = await supabase
      .from('farm_users')
      .update({ role: newRole })
      .eq('id', memberId);

    if (error) {
      toast({ title: "Error updating role", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Role updated", description: "Team member role has been updated." });
      fetchTeamData();
    }
  };

  const handleRemoveMember = async (memberId: string, userId: string) => {
    if (!currentFarm) return;

    // Can't remove owner
    if (currentFarm.owner_user_id === userId) {
      toast({ 
        title: "Cannot remove owner", 
        description: "The farm owner cannot be removed.",
        variant: "destructive" 
      });
      return;
    }

    const { error } = await supabase
      .from('farm_users')
      .update({ is_active: false })
      .eq('id', memberId);

    if (error) {
      toast({ title: "Error removing member", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Member removed", description: "Team member has been removed from the farm." });
      fetchTeamData();
    }
  };

  const handleCancelInvitation = async (invitationId: string) => {
    const { error } = await supabase
      .from('farm_invitations')
      .update({ status: 'cancelled' })
      .eq('id', invitationId);

    if (error) {
      toast({ title: "Error cancelling invitation", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Invitation cancelled" });
      fetchTeamData();
    }
  };

  const canManageTeam = isOwner || isAdmin;

  // Handle no farm selected state
  if (!currentFarm) {
    return (
      <AppLayout>
        <div className="space-y-6">
          <div className="flex items-center gap-3">
            <Users className="h-8 w-8 text-primary" />
            <div>
              <h1 className="text-2xl font-bold">Team Management</h1>
              <p className="text-muted-foreground text-sm">No farm selected</p>
            </div>
          </div>
          <Card>
            <CardContent className="py-12 text-center">
              <Users className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground mb-4">
                Please select a farm from the sidebar or create a new farm to manage your team.
              </p>
              <Button asChild>
                <RouterLink to="/farms">Manage Farms</RouterLink>
              </Button>
            </CardContent>
          </Card>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-6">
        {/* Page Header */}
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div className="flex items-center gap-3">
            <Users className="h-8 w-8 text-primary" />
            <div>
              <h1 className="text-2xl font-bold">Team Management</h1>
              <p className="text-muted-foreground text-sm">
                {currentFarm.farm_name}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            {plan?.max_team_members && (
              <LimitIndicator 
                current={teamMembers.length} 
                max={plan.max_team_members} 
                label="Members"
                className="hidden sm:block min-w-[120px]"
              />
            )}
            {canManageTeam && (
              <LimitedActionButton
                canPerformAction={canInvite}
                onClick={() => setInviteDialogOpen(true)}
                actionLabel="Invite Member"
                featureKey={FEATURE_KEYS.teamMembers}
                actionIcon={<UserPlus className="h-4 w-4 mr-2" />}
              />
            )}
          </div>
        </div>

        {!canInvite && canManageTeam && (
          <UpgradePrompt 
            type="limit"
            currentCount={teamMembers.length}
            maxCount={plan?.max_team_members || 0}
            title="Team Member Limit Reached"
            description="Upgrade your plan to invite more team members."
          />
        )}


        {/* Team Members */}
        <Card>
          <CardHeader>
            <CardTitle>Team Members</CardTitle>
            <CardDescription>
              {teamMembers.length} member{teamMembers.length !== 1 ? 's' : ''} in this farm
            </CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="text-center py-8 text-muted-foreground">Loading...</div>
            ) : teamMembers.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">No team members found</div>
            ) : (
              <>
                {/* Desktop Table View */}
                <div className="hidden md:block">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Member</TableHead>
                        <TableHead>Role</TableHead>
                        <TableHead>Joined</TableHead>
                        {canManageTeam && <TableHead className="text-right">Actions</TableHead>}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {teamMembers.map((member) => {
                        const isOwnerMember = currentFarm?.owner_user_id === member.user_id;
                        const isSelf = user?.id === member.user_id;
                        
                        return (
                          <TableRow key={member.id}>
                            <TableCell>
                              <div>
                                <p className="font-medium">
                                  {member.profile?.full_name || 'Unknown'}
                                  {isSelf && <span className="text-muted-foreground ml-2">(You)</span>}
                                </p>
                                {member.profile?.email && (
                                  <p className="text-sm text-muted-foreground">{member.profile.email}</p>
                                )}
                              </div>
                            </TableCell>
                            <TableCell>
                              {canManageTeam && !isOwnerMember && !isSelf ? (
                                <Select
                                  value={member.role}
                                  onValueChange={(value) => handleRoleChange(member.id, member.user_id, value as AppRole)}
                                >
                                  <SelectTrigger className="w-[140px]">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {Object.entries(ROLE_LABELS).map(([value, label]) => (
                                      <SelectItem key={value} value={value} disabled={value === 'owner'}>
                                        {label}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              ) : (
                                <Badge className={ROLE_COLORS[member.role]}>
                                  {ROLE_LABELS[member.role]}
                                </Badge>
                              )}
                            </TableCell>
                            <TableCell className="text-muted-foreground">
                              {member.joined_at ? format(new Date(member.joined_at), 'MMM d, yyyy') : 'N/A'}
                            </TableCell>
                            {canManageTeam && (
                              <TableCell className="text-right">
                                {!isOwnerMember && !isSelf && (
                                  <AlertDialog>
                                    <AlertDialogTrigger asChild>
                                      <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive">
                                        <Trash2 className="h-4 w-4" />
                                      </Button>
                                    </AlertDialogTrigger>
                                    <AlertDialogContent>
                                      <AlertDialogHeader>
                                        <AlertDialogTitle>Remove Team Member</AlertDialogTitle>
                                        <AlertDialogDescription>
                                          Are you sure you want to remove {member.profile?.full_name || 'this member'} from the farm?
                                          They will lose access to all farm data.
                                        </AlertDialogDescription>
                                      </AlertDialogHeader>
                                      <AlertDialogFooter>
                                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                                        <AlertDialogAction 
                                          onClick={() => handleRemoveMember(member.id, member.user_id)}
                                          className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                        >
                                          Remove
                                        </AlertDialogAction>
                                      </AlertDialogFooter>
                                    </AlertDialogContent>
                                  </AlertDialog>
                                )}
                              </TableCell>
                            )}
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>

                {/* Mobile Card View */}
                <div className="md:hidden space-y-3">
                  {teamMembers.map((member) => {
                    const isOwnerMember = currentFarm?.owner_user_id === member.user_id;
                    const isSelf = user?.id === member.user_id;
                    
                    return (
                      <div key={member.id} className="border rounded-lg p-4 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <p className="font-medium truncate">
                              {member.profile?.full_name || 'Unknown'}
                              {isSelf && <span className="text-muted-foreground ml-1">(You)</span>}
                            </p>
                            {member.profile?.email && (
                              <p className="text-sm text-muted-foreground truncate">{member.profile.email}</p>
                            )}
                          </div>
                          {canManageTeam && !isOwnerMember && !isSelf && (
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive shrink-0">
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>Remove Team Member</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    Are you sure you want to remove {member.profile?.full_name || 'this member'} from the farm?
                                    They will lose access to all farm data.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                                  <AlertDialogAction 
                                    onClick={() => handleRemoveMember(member.id, member.user_id)}
                                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                  >
                                    Remove
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          )}
                        </div>
                        
                        <div className="flex flex-wrap items-center gap-2">
                          {canManageTeam && !isOwnerMember && !isSelf ? (
                            <Select
                              value={member.role}
                              onValueChange={(value) => handleRoleChange(member.id, member.user_id, value as AppRole)}
                            >
                              <SelectTrigger className="w-[130px] h-8 text-sm">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {Object.entries(ROLE_LABELS).map(([value, label]) => (
                                  <SelectItem key={value} value={value} disabled={value === 'owner'}>
                                    {label}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          ) : (
                            <Badge className={ROLE_COLORS[member.role]}>
                              {ROLE_LABELS[member.role]}
                            </Badge>
                          )}
                          <span className="text-xs text-muted-foreground">
                            Joined {member.joined_at ? format(new Date(member.joined_at), 'MMM d, yyyy') : 'N/A'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {canManageTeam && pendingInvitations.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-5 w-5" />
                Pending Invitations
              </CardTitle>
              <CardDescription>
                Invitations waiting to be accepted
              </CardDescription>
            </CardHeader>
            <CardContent>
              {/* Desktop Table View */}
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Email</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead>Sent</TableHead>
                      <TableHead>Expires</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pendingInvitations.map((invite) => (
                      <TableRow key={invite.id}>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Mail className="h-4 w-4 text-muted-foreground" />
                            {invite.email}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge className={ROLE_COLORS[invite.role]}>
                            {ROLE_LABELS[invite.role]}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {invite.created_at ? format(new Date(invite.created_at), 'MMM d, yyyy') : 'N/A'}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {invite.expires_at ? format(new Date(invite.expires_at), 'MMM d, yyyy') : 'N/A'}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button 
                            variant="ghost" 
                            size="sm"
                            onClick={() => handleCancelInvitation(invite.id)}
                            className="text-destructive hover:text-destructive"
                          >
                            Cancel
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile Card View */}
              <div className="md:hidden space-y-3">
                {pendingInvitations.map((invite) => (
                  <div key={invite.id} className="border rounded-lg p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <Mail className="h-4 w-4 text-muted-foreground shrink-0" />
                          <p className="font-medium truncate">{invite.email}</p>
                        </div>
                      </div>
                      <Button 
                        variant="ghost" 
                        size="sm"
                        onClick={() => handleCancelInvitation(invite.id)}
                        className="text-destructive hover:text-destructive shrink-0 h-8 px-2"
                      >
                        Cancel
                      </Button>
                    </div>
                    
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge className={ROLE_COLORS[invite.role]}>
                        {ROLE_LABELS[invite.role]}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        Sent {invite.created_at ? format(new Date(invite.created_at), 'MMM d') : 'N/A'}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        · Expires {invite.expires_at ? format(new Date(invite.expires_at), 'MMM d') : 'N/A'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Invite Dialog */}
      {currentFarm && (
        <InviteTeamMemberDialog
          open={inviteDialogOpen}
          onOpenChange={setInviteDialogOpen}
          farmId={currentFarm.id}
          farmName={currentFarm.farm_name}
          onInviteSent={fetchTeamData}
        />
      )}
    </AppLayout>
  );
}