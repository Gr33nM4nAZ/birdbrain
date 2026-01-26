import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/useAuth';
import { useAdminAudit } from '@/hooks/useAdminAudit';
import { 
  Shield, 
  ArrowLeft, 
  Search,
  Loader2,
  UserPlus,
  ShieldCheck,
  ShieldX
} from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

interface UserProfile {
  id: string;
  email: string;
  full_name: string | null;
  created_at: string;
  is_super_admin: boolean;
}

export default function AdminUsers() {
  const { toast } = useToast();
  const { user: currentUser } = useAuth();
  const { logAction } = useAdminAudit();
  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [superAdminIds, setSuperAdminIds] = useState<Set<string>>(new Set());
  const [confirmDialog, setConfirmDialog] = useState<{
    open: boolean;
    userId: string;
    userName: string;
    action: 'grant' | 'revoke';
  }>({ open: false, userId: '', userName: '', action: 'grant' });

  useEffect(() => {
    logAction('VIEW_ALL_USERS');
    fetchData();
  }, [logAction]);

  const fetchData = async () => {
    try {
      // Fetch all profiles
      const { data: profilesData, error: profilesError } = await supabase
        .from('profiles')
        .select('id, email, full_name, created_at')
        .order('created_at', { ascending: false });

      if (profilesError) throw profilesError;

      // Fetch super admins
      const { data: superAdminsData } = await supabase
        .from('super_admins')
        .select('user_id')
        .eq('is_active', true);

      const adminIds = new Set(superAdminsData?.map(sa => sa.user_id) || []);
      setSuperAdminIds(adminIds);

      const usersWithAdmin = (profilesData || []).map(p => ({
        ...p,
        is_super_admin: adminIds.has(p.id),
      }));

      setUsers(usersWithAdmin);
    } catch (error) {
      console.error('Error fetching users:', error);
      toast({
        title: 'Error',
        description: 'Failed to load users',
        variant: 'destructive',
      });
    }
    setLoading(false);
  };

  const handleToggleSuperAdmin = async () => {
    const { userId, userName, action } = confirmDialog;
    
    try {
      if (action === 'grant') {
        const { error } = await supabase
          .from('super_admins')
          .insert({
            user_id: userId,
            granted_by: currentUser?.id,
          });

        if (error) throw error;

        setSuperAdminIds(prev => new Set([...prev, userId]));
        setUsers(prev => prev.map(u => 
          u.id === userId ? { ...u, is_super_admin: true } : u
        ));

        await logAction('MODIFY_SUPER_ADMIN', {
          targetId: userId,
          targetType: 'user',
          reason: `Granted super admin access to ${userName}`,
        });

        toast({
          title: 'Admin Granted',
          description: 'User is now a super admin',
        });
      } else {
        const { error } = await supabase
          .from('super_admins')
          .update({ is_active: false })
          .eq('user_id', userId);

        if (error) throw error;

        setSuperAdminIds(prev => {
          const next = new Set(prev);
          next.delete(userId);
          return next;
        });
        setUsers(prev => prev.map(u => 
          u.id === userId ? { ...u, is_super_admin: false } : u
        ));

        await logAction('MODIFY_SUPER_ADMIN', {
          targetId: userId,
          targetType: 'user',
          reason: `Revoked super admin access from ${userName}`,
        });

        toast({
          title: 'Admin Revoked',
          description: 'User is no longer a super admin',
        });
      }
    } catch (error) {
      console.error('Error toggling super admin:', error);
      toast({
        title: 'Error',
        description: 'Failed to update admin status',
        variant: 'destructive',
      });
    }

    setConfirmDialog({ open: false, userId: '', userName: '', action: 'grant' });
  };

  const filteredUsers = users.filter(user => 
    user.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    user.full_name?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="border-b">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Shield className="h-8 w-8 text-primary" />
              <div>
                <h1 className="text-2xl font-bold">User Management</h1>
                <p className="text-sm text-muted-foreground">View users and manage admin access</p>
              </div>
            </div>
            <Button variant="outline" asChild>
              <Link to="/admin">
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Admin
              </Link>
            </Button>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-8 space-y-6">
        {/* Search */}
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by name or email..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>

        {/* Users Table */}
        <Card>
          <CardHeader>
            <CardTitle>All Users ({users.length})</CardTitle>
            <CardDescription>Manage user access and super admin privileges</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Joined</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredUsers.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell className="font-medium">
                      {user.full_name || 'No name'}
                    </TableCell>
                    <TableCell>{user.email}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {new Date(user.created_at).toLocaleDateString()}
                    </TableCell>
                    <TableCell>
                      {user.is_super_admin && (
                        <Badge className="bg-gradient-to-r from-amber-500 to-orange-500">
                          <ShieldCheck className="h-3 w-3 mr-1" />
                          Super Admin
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {user.id !== currentUser?.id && (
                        <>
                          {user.is_super_admin ? (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setConfirmDialog({
                                open: true,
                                userId: user.id,
                                userName: user.full_name || user.email,
                                action: 'revoke',
                              })}
                            >
                              <ShieldX className="h-4 w-4 mr-1" />
                              Revoke Admin
                            </Button>
                          ) : (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setConfirmDialog({
                                open: true,
                                userId: user.id,
                                userName: user.full_name || user.email,
                                action: 'grant',
                              })}
                            >
                              <UserPlus className="h-4 w-4 mr-1" />
                              Make Admin
                            </Button>
                          )}
                        </>
                      )}
                      {user.id === currentUser?.id && (
                        <span className="text-sm text-muted-foreground">You</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      {/* Confirm Dialog */}
      <AlertDialog open={confirmDialog.open} onOpenChange={(open) => setConfirmDialog(prev => ({ ...prev, open }))}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmDialog.action === 'grant' ? 'Grant Super Admin Access?' : 'Revoke Super Admin Access?'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmDialog.action === 'grant'
                ? `This will give ${confirmDialog.userName} full access to the admin panel and all administrative functions.`
                : `This will remove ${confirmDialog.userName}'s access to the admin panel and administrative functions.`
              }
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleToggleSuperAdmin}>
              {confirmDialog.action === 'grant' ? 'Grant Access' : 'Revoke Access'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
