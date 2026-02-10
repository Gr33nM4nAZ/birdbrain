import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { useCallback } from 'react';
import { useNotifications } from '@/hooks/useNotifications';
import { supabase } from '@/integrations/supabase/client';
import { AppLayout } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { useToast } from '@/hooks/use-toast';
import { Loader2, User, Lock, Trash2, Shield, Bell, Mail, BellOff } from 'lucide-react';
import { z } from 'zod';

const passwordSchema = z.string().min(6, 'Password must be at least 6 characters');

export default function AccountSettings() {
  const navigate = useNavigate();
  const { user, updatePassword, signOut } = useAuth();
  const { preferences, updatePreferences } = useNotifications();
  const { toast } = useToast();
  
  const [loading, setLoading] = useState(false);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [errors, setErrors] = useState<{ password?: string; confirmPassword?: string }>({});

  const validatePassword = () => {
    const newErrors: { password?: string; confirmPassword?: string } = {};
    
    const passwordResult = passwordSchema.safeParse(newPassword);
    if (!passwordResult.success) {
      newErrors.password = passwordResult.error.errors[0].message;
    }
    
    if (newPassword !== confirmPassword) {
      newErrors.confirmPassword = 'Passwords do not match';
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validatePassword()) return;
    
    setLoading(true);
    const { error } = await updatePassword(newPassword);
    setLoading(false);
    
    if (error) {
      toast({
        variant: 'destructive',
        title: 'Error updating password',
        description: error.message,
      });
    } else {
      toast({
        title: 'Password updated',
        description: 'Your password has been successfully changed.',
      });
      setNewPassword('');
      setConfirmPassword('');
    }
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) return;
    
    setLoading(true);
    const { error } = await supabase
      .from('profiles')
      .update({ full_name: fullName })
      .eq('id', user?.id);
    setLoading(false);
    
    if (error) {
      toast({
        variant: 'destructive',
        title: 'Error updating profile',
        description: error.message,
      });
    } else {
      toast({
        title: 'Profile updated',
        description: 'Your profile has been successfully updated.',
      });
    }
  };

  const handleDeleteAccount = async () => {
    // Note: Full account deletion requires backend support
    // For now, we'll sign out the user
    toast({
      title: 'Account deletion requested',
      description: 'Please contact support to complete account deletion.',
    });
    await signOut();
    navigate('/auth');
  };

  return (
    <AppLayout>
      <div className="max-w-2xl mx-auto space-y-6 animate-fade-in">
        <div>
          <h1 className="text-3xl font-heading font-bold text-foreground flex items-center gap-2">
            <Shield className="h-8 w-8 text-primary" />
            Account Settings
          </h1>
          <p className="text-muted-foreground">
            Manage your account security and preferences
          </p>
        </div>

        {/* Profile Section */}
        <Card className="shadow-warm">
          <CardHeader>
            <CardTitle className="font-heading flex items-center gap-2">
              <User className="h-5 w-5" />
              Profile Information
            </CardTitle>
            <CardDescription>Update your personal information</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleUpdateProfile} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={user?.email || ''}
                  disabled
                  className="bg-muted"
                />
                <p className="text-xs text-muted-foreground">
                  Contact support to change your email address
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="fullName">Full Name</Label>
                <Input
                  id="fullName"
                  type="text"
                  placeholder="Your full name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </div>
              <Button type="submit" disabled={loading || !fullName.trim()}>
                {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                Update Profile
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Password Section */}
        <Card className="shadow-warm">
          <CardHeader>
            <CardTitle className="font-heading flex items-center gap-2">
              <Lock className="h-5 w-5" />
              Change Password
            </CardTitle>
            <CardDescription>Update your password to keep your account secure</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleUpdatePassword} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="newPassword">New Password</Label>
                <Input
                  id="newPassword"
                  type="password"
                  placeholder="••••••••"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
                {errors.password && <p className="text-sm text-destructive">{errors.password}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirmPassword">Confirm New Password</Label>
                <Input
                  id="confirmPassword"
                  type="password"
                  placeholder="••••••••"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
                {errors.confirmPassword && <p className="text-sm text-destructive">{errors.confirmPassword}</p>}
              </div>
              <Button type="submit" disabled={loading || !newPassword || !confirmPassword}>
                {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                Update Password
              </Button>
            </form>
          </CardContent>
        </Card>


        {/* Notification Preferences */}
        <Card className="shadow-warm">
          <CardHeader>
            <CardTitle className="font-heading flex items-center gap-2">
              <Bell className="h-5 w-5" />
              Notification Preferences
            </CardTitle>
            <CardDescription>Control how you receive notifications by duty type</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* In-App Notifications */}
            <div className="space-y-4">
              <h4 className="font-medium text-sm text-muted-foreground uppercase tracking-wide">
                In-App Notifications
              </h4>
              <div className="space-y-3">
                {/* Daily Duty Recall Toggle */}
                <DailyRecallToggle userId={user?.id} />
                <div className="flex items-center justify-between">
                  <div>
                    <Label htmlFor="duty-reminders">General Reminders</Label>
                    <p className="text-xs text-muted-foreground">Get reminded about upcoming duties</p>
                  </div>
                  <Switch
                    id="duty-reminders"
                    checked={preferences?.duty_reminders ?? true}
                    onCheckedChange={async (checked) => {
                      setSavingPrefs(true);
                      await updatePreferences({ duty_reminders: checked });
                      setSavingPrefs(false);
                    }}
                    disabled={savingPrefs}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <Label htmlFor="duty-assigned">Duty Assignments</Label>
                    <p className="text-xs text-muted-foreground">Get notified when duties are assigned to you</p>
                  </div>
                  <Switch
                    id="duty-assigned"
                    checked={preferences?.duty_assigned ?? true}
                    onCheckedChange={async (checked) => {
                      setSavingPrefs(true);
                      await updatePreferences({ duty_assigned: checked });
                      setSavingPrefs(false);
                    }}
                    disabled={savingPrefs}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <Label htmlFor="duty-overdue">Overdue Alerts</Label>
                    <p className="text-xs text-muted-foreground">Get alerted when duties become overdue</p>
                  </div>
                  <Switch
                    id="duty-overdue"
                    checked={preferences?.duty_overdue ?? true}
                    onCheckedChange={async (checked) => {
                      setSavingPrefs(true);
                      await updatePreferences({ duty_overdue: checked });
                      setSavingPrefs(false);
                    }}
                    disabled={savingPrefs}
                  />
                </div>
              </div>
            </div>

            <Separator />

            {/* Category-Based Notifications */}
            <div className="space-y-4">
              <h4 className="font-medium text-sm text-muted-foreground uppercase tracking-wide">
                Notify by Duty Type
              </h4>
              <p className="text-xs text-muted-foreground">
                Disable notifications for routine duties once you've built the habit, while keeping important alerts active.
              </p>
              <div className="grid grid-cols-2 gap-4">
                <div className="flex items-center justify-between p-3 rounded-lg border bg-muted/30">
                  <div>
                    <Label htmlFor="notify-daily" className="text-sm">Daily Duties</Label>
                    <p className="text-xs text-muted-foreground">Feeding, watering, eggs</p>
                  </div>
                  <Switch
                    id="notify-daily"
                    checked={(preferences as any)?.notify_daily_duties ?? true}
                    onCheckedChange={async (checked) => {
                      setSavingPrefs(true);
                      await updatePreferences({ notify_daily_duties: checked } as any);
                      setSavingPrefs(false);
                    }}
                    disabled={savingPrefs}
                  />
                </div>
                <div className="flex items-center justify-between p-3 rounded-lg border bg-muted/30">
                  <div>
                    <Label htmlFor="notify-health" className="text-sm">Health Checks</Label>
                    <p className="text-xs text-muted-foreground">Inspections, treatments</p>
                  </div>
                  <Switch
                    id="notify-health"
                    checked={(preferences as any)?.notify_health_duties ?? true}
                    onCheckedChange={async (checked) => {
                      setSavingPrefs(true);
                      await updatePreferences({ notify_health_duties: checked } as any);
                      setSavingPrefs(false);
                    }}
                    disabled={savingPrefs}
                  />
                </div>
                <div className="flex items-center justify-between p-3 rounded-lg border bg-muted/30">
                  <div>
                    <Label htmlFor="notify-cleaning" className="text-sm">Cleaning</Label>
                    <p className="text-xs text-muted-foreground">Coop maintenance</p>
                  </div>
                  <Switch
                    id="notify-cleaning"
                    checked={(preferences as any)?.notify_cleaning_duties ?? true}
                    onCheckedChange={async (checked) => {
                      setSavingPrefs(true);
                      await updatePreferences({ notify_cleaning_duties: checked } as any);
                      setSavingPrefs(false);
                    }}
                    disabled={savingPrefs}
                  />
                </div>
                <div className="flex items-center justify-between p-3 rounded-lg border bg-muted/30">
                  <div>
                    <Label htmlFor="notify-incubation" className="text-sm">Incubation</Label>
                    <p className="text-xs text-muted-foreground">Egg turning, hatch day</p>
                  </div>
                  <Switch
                    id="notify-incubation"
                    checked={(preferences as any)?.notify_incubation_duties ?? true}
                    onCheckedChange={async (checked) => {
                      setSavingPrefs(true);
                      await updatePreferences({ notify_incubation_duties: checked } as any);
                      setSavingPrefs(false);
                    }}
                    disabled={savingPrefs}
                  />
                </div>
              </div>
            </div>

            <Separator />

            {/* Email Notifications */}
            <div className="space-y-4">
              <h4 className="font-medium text-sm text-muted-foreground uppercase tracking-wide flex items-center gap-2">
                <Mail className="h-4 w-4" />
                Email Notifications
              </h4>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <Label htmlFor="email-duty-reminders">Duty Reminder Emails</Label>
                    <p className="text-xs text-muted-foreground">Receive email reminders for upcoming duties</p>
                  </div>
                  <Switch
                    id="email-duty-reminders"
                    checked={preferences?.email_duty_reminders ?? true}
                    onCheckedChange={async (checked) => {
                      setSavingPrefs(true);
                      await updatePreferences({ email_duty_reminders: checked });
                      setSavingPrefs(false);
                    }}
                    disabled={savingPrefs}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <Label htmlFor="email-duty-assigned">Assignment Emails</Label>
                    <p className="text-xs text-muted-foreground">Get an email when a duty is assigned to you</p>
                  </div>
                  <Switch
                    id="email-duty-assigned"
                    checked={preferences?.email_duty_assigned ?? true}
                    onCheckedChange={async (checked) => {
                      setSavingPrefs(true);
                      await updatePreferences({ email_duty_assigned: checked });
                      setSavingPrefs(false);
                    }}
                    disabled={savingPrefs}
                  />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Danger Zone */}
        <Card className="shadow-warm border-destructive/30">
          <CardHeader>
            <CardTitle className="font-heading flex items-center gap-2 text-destructive">
              <Trash2 className="h-5 w-5" />
              Danger Zone
            </CardTitle>
            <CardDescription>Irreversible actions for your account</CardDescription>
          </CardHeader>
          <CardContent>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive">
                  <Trash2 className="h-4 w-4 mr-2" />
                  Delete Account
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This action cannot be undone. This will permanently delete your account
                    and remove all your data from our servers.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={handleDeleteAccount} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                    Delete Account
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}

function DailyRecallToggle({ userId }: { userId?: string }) {
  const [enabled, setEnabled] = useState(() => {
    if (!userId) return true;
    const val = localStorage.getItem(`birdbrain_duty_recall_enabled_${userId}`);
    return val === null ? true : val === 'true';
  });

  const toggle = useCallback((checked: boolean) => {
    if (!userId) return;
    localStorage.setItem(`birdbrain_duty_recall_enabled_${userId}`, String(checked));
    setEnabled(checked);
  }, [userId]);

  return (
    <div className="flex items-center justify-between p-3 rounded-lg border-2 border-dashed border-primary/30 bg-primary/5">
      <div>
        <Label htmlFor="recall-setting" className="text-sm font-medium flex items-center gap-2">
          <BellOff className="h-4 w-4" />
          Daily Duty Recall
        </Label>
        <p className="text-xs text-muted-foreground">Show a checklist of today's duties when you open the app</p>
      </div>
      <Switch
        id="recall-setting"
        checked={enabled}
        onCheckedChange={toggle}
      />
    </div>
  );
}
