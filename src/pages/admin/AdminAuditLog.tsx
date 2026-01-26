import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Shield, Home, Loader2, ArrowLeft, FileText, Download } from 'lucide-react';
import { format } from 'date-fns';
import { useAdminAudit, AdminActionType } from '@/hooks/useAdminAudit';

interface AuditLogEntry {
  id: string;
  admin_user_id: string;
  action_type: string;
  target_id: string | null;
  target_type: string | null;
  reason: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
  admin_email?: string;
}

const ACTION_LABELS: Record<AdminActionType, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
  VIEW_ADMIN_DASHBOARD: { label: 'View Dashboard', variant: 'secondary' },
  VIEW_ALL_FARMS: { label: 'View All Farms', variant: 'secondary' },
  VIEW_ALL_USERS: { label: 'View All Users', variant: 'secondary' },
  VIEW_USER_DETAIL: { label: 'View User Detail', variant: 'secondary' },
  VIEW_FARM_DETAIL: { label: 'View Farm Detail', variant: 'secondary' },
  MODIFY_SUPER_ADMIN: { label: 'Modify Super Admin', variant: 'destructive' },
  UPDATE_REFERRAL_CONFIG: { label: 'Update Referral Config', variant: 'default' },
  MANAGE_APPLICATIONS: { label: 'Manage Applications', variant: 'default' },
  MANAGE_BREEDS: { label: 'Manage Breeds', variant: 'default' },
  MANAGE_TIPS: { label: 'Manage Tips', variant: 'default' },
  MANAGE_PRICING: { label: 'Manage Pricing', variant: 'default' },
  VIEW_AUDIT_LOG: { label: 'View Audit Log', variant: 'outline' },
};

export default function AdminAuditLog() {
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionFilter, setActionFilter] = useState<string>('all');
  const { logAction } = useAdminAudit();

  useEffect(() => {
    const fetchLogs = async () => {
      // Log that we're viewing the audit log
      await logAction('VIEW_AUDIT_LOG');

      let query = supabase
        .from('admin_access_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(200);

      if (actionFilter !== 'all') {
        query = query.eq('action_type', actionFilter);
      }

      const { data, error } = await query;

      if (error) {
        console.error('Error fetching audit logs:', error);
      } else if (data) {
        // Fetch admin emails for each unique admin_user_id
        const adminIds = [...new Set(data.map(log => log.admin_user_id))];
        const { data: profiles } = await supabase
          .from('profiles')
          .select('id, email')
          .in('id', adminIds);

        const emailMap = new Map(profiles?.map(p => [p.id, p.email]) || []);

        setLogs(data.map(log => ({
          id: log.id,
          admin_user_id: log.admin_user_id,
          action_type: log.action_type,
          target_id: log.target_id,
          target_type: log.target_type,
          reason: log.reason,
          metadata: log.metadata as Record<string, unknown> | null,
          created_at: log.created_at,
          admin_email: emailMap.get(log.admin_user_id) || 'Unknown'
        })));
      }
      setLoading(false);
    };

    fetchLogs();
  }, [actionFilter, logAction]);

  const handleExportCSV = () => {
    const headers = ['Timestamp', 'Admin Email', 'Action', 'Target Type', 'Target ID', 'Reason', 'Metadata'];
    const rows = logs.map(log => [
      format(new Date(log.created_at), 'yyyy-MM-dd HH:mm:ss'),
      log.admin_email || '',
      log.action_type,
      log.target_type || '',
      log.target_id || '',
      log.reason || '',
      log.metadata ? JSON.stringify(log.metadata) : ''
    ]);

    const csvContent = [headers, ...rows].map(row => row.join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `admin-audit-log-${format(new Date(), 'yyyy-MM-dd')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="border-b">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Shield className="h-8 w-8 text-primary" />
              <div>
                <h1 className="text-2xl font-bold">Admin Audit Log</h1>
                <p className="text-sm text-muted-foreground">Track all administrative actions</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" asChild>
                <Link to="/admin">
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Back to Admin
                </Link>
              </Button>
              <Button variant="outline" asChild>
                <Link to="/">
                  <Home className="h-4 w-4 mr-2" />
                  Back to App
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-8">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="h-5 w-5" />
                  Activity History
                </CardTitle>
                <CardDescription>
                  Complete record of all super admin actions for compliance and accountability
                </CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <Select value={actionFilter} onValueChange={setActionFilter}>
                  <SelectTrigger className="w-[200px]">
                    <SelectValue placeholder="Filter by action" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Actions</SelectItem>
                    {Object.entries(ACTION_LABELS).map(([key, { label }]) => (
                      <SelectItem key={key} value={key}>{label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button variant="outline" onClick={handleExportCSV}>
                  <Download className="h-4 w-4 mr-2" />
                  Export CSV
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            ) : logs.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                No audit logs found
              </div>
            ) : (
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Timestamp</TableHead>
                      <TableHead>Admin</TableHead>
                      <TableHead>Action</TableHead>
                      <TableHead>Target</TableHead>
                      <TableHead>Reason</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {logs.map((log) => {
                      const actionInfo = ACTION_LABELS[log.action_type] || { label: log.action_type, variant: 'secondary' as const };
                      return (
                        <TableRow key={log.id}>
                          <TableCell className="text-sm text-muted-foreground whitespace-nowrap">
                            {format(new Date(log.created_at), 'MMM d, yyyy HH:mm:ss')}
                          </TableCell>
                          <TableCell className="font-medium">
                            {log.admin_email}
                          </TableCell>
                          <TableCell>
                            <Badge variant={actionInfo.variant}>
                              {actionInfo.label}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-sm">
                            {log.target_type ? (
                              <span className="text-muted-foreground">
                                {log.target_type}: <span className="font-mono text-xs">{log.target_id?.slice(0, 8)}...</span>
                              </span>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </TableCell>
                          <TableCell className="text-sm max-w-[200px] truncate">
                            {log.reason || <span className="text-muted-foreground">—</span>}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
