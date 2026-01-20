import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Mail, UserPlus, Copy, Check } from 'lucide-react';

export interface InviteTeamMemberDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  farmId: string;
  farmName: string;
  onInviteSent?: () => void;
}

type AppRole = 'admin' | 'manager' | 'farm_hand' | 'contractor' | 'recruit' | 'sponsor' | 'customer';

const ROLE_OPTIONS: { value: AppRole; label: string; description: string }[] = [
  { value: 'admin', label: 'Admin', description: 'Full control of farm operations' },
  { value: 'manager', label: 'Manager', description: 'Access to most operations' },
  { value: 'farm_hand', label: 'Farm Hand', description: 'Daily tasks and limited management' },
  { value: 'contractor', label: 'Contractor', description: 'Limited access to assets and inventory' },
  { value: 'recruit', label: 'Recruit', description: 'Can complete duties and add notes' },
  { value: 'sponsor', label: 'Sponsor', description: 'View-only access to analytics' },
  { value: 'customer', label: 'Customer', description: 'View inventory and marketplace only' },
];

export function InviteTeamMemberDialog({
  open,
  onOpenChange,
  farmId,
  farmName,
  onInviteSent,
}: InviteTeamMemberDialogProps) {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<AppRole>('recruit');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [inviteLink, setInviteLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();
  const { user } = useAuth();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!email || !role || !user?.id) return;

    setIsSubmitting(true);
    try {
      // Check if user is already a member
      const { data: existingMember } = await supabase
        .from('farm_users')
        .select('id')
        .eq('farm_id', farmId)
        .eq('user_id', (await supabase.from('profiles').select('id').eq('email', email.toLowerCase()).single()).data?.id ?? '')
        .maybeSingle();

      if (existingMember) {
        toast({
          title: 'Already a member',
          description: 'This person is already a member of your farm.',
          variant: 'destructive',
        });
        setIsSubmitting(false);
        return;
      }

      // Check for existing pending invitation
      const { data: existingInvite } = await supabase
        .from('farm_invitations')
        .select('id, status')
        .eq('farm_id', farmId)
        .eq('email', email.toLowerCase())
        .maybeSingle();

      if (existingInvite && existingInvite.status === 'pending') {
        toast({
          title: 'Invitation exists',
          description: 'There is already a pending invitation for this email.',
          variant: 'destructive',
        });
        setIsSubmitting(false);
        return;
      }

      // Create or update invitation
      const { data: invitation, error } = await supabase
        .from('farm_invitations')
        .upsert({
          farm_id: farmId,
          email: email.toLowerCase(),
          role: role,
          invited_by: user.id,
          status: 'pending',
          expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
        }, {
          onConflict: 'farm_id,email',
        })
        .select('token')
        .single();

      if (error) throw error;

      // Generate the invite link
      const baseUrl = window.location.origin;
      const link = `${baseUrl}/invite/${invitation.token}`;
      setInviteLink(link);

      toast({
        title: 'Invitation created',
        description: 'Share the link below with your team member.',
      });
      
      onInviteSent?.();
    } catch (error: any) {
      console.error('Error creating invitation:', error);
      toast({
        title: 'Error',
        description: error.message || 'Failed to create invitation',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const copyLink = async () => {
    if (!inviteLink) return;
    await navigator.clipboard.writeText(inviteLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast({
      title: 'Copied!',
      description: 'Invitation link copied to clipboard.',
    });
  };

  const handleOpenChange = (newOpen: boolean) => {
    if (!newOpen) {
      // Reset form when closing
      setEmail('');
      setRole('recruit');
      setInviteLink(null);
      setCopied(false);
    }
    onOpenChange(newOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
              <UserPlus className="h-5 w-5 text-primary" />
            </div>
            <div>
              <DialogTitle>Invite Team Member</DialogTitle>
              <DialogDescription className="mt-1">
                Invite someone to join {farmName}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {!inviteLink ? (
          <form onSubmit={handleSubmit} className="space-y-4 pt-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email Address</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="email"
                  type="email"
                  placeholder="team.member@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="pl-10"
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="role">Role</Label>
              <Select value={role} onValueChange={(v) => setRole(v as AppRole)}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a role" />
                </SelectTrigger>
                <SelectContent>
                  {ROLE_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      <div className="flex flex-col">
                        <span className="font-medium">{option.label}</span>
                        <span className="text-xs text-muted-foreground">
                          {option.description}
                        </span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <DialogFooter className="pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => handleOpenChange(false)}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting || !email}>
                {isSubmitting ? 'Creating...' : 'Create Invitation'}
              </Button>
            </DialogFooter>
          </form>
        ) : (
          <div className="space-y-4 pt-4">
            <div className="rounded-lg border bg-muted/50 p-4">
              <Label className="text-sm text-muted-foreground">Share this link:</Label>
              <div className="mt-2 flex items-center gap-2">
                <Input
                  value={inviteLink}
                  readOnly
                  className="font-mono text-sm"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={copyLink}
                  className="shrink-0"
                >
                  {copied ? (
                    <Check className="h-4 w-4 text-green-500" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </Button>
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                This link expires in 7 days. The recipient must use the same email address
                ({email}) when signing up or logging in.
              </p>
            </div>

            <DialogFooter>
              <Button onClick={() => handleOpenChange(false)}>Done</Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
