import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useAdminAudit } from '@/hooks/useAdminAudit';
import { 
  Shield, 
  Users, 
  Home, 
  Share2, 
  TrendingUp, 
  ArrowRight,
  Loader2,
  ClipboardList,
  DollarSign,
  FileText
} from 'lucide-react';

interface Stats {
  totalFarms: number;
  totalUsers: number;
  totalReferrals: number;
  tier2Referrals: number;
  pendingApplications: number;
}

export default function AdminPanel() {
  const { logAction } = useAdminAudit();
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      // Log admin dashboard access
      await logAction('VIEW_ADMIN_DASHBOARD');
      
      try {
        // Fetch farm count
        const { count: farmCount } = await supabase
          .from('farms')
          .select('*', { count: 'exact', head: true });

        // Fetch user count
        const { count: userCount } = await supabase
          .from('profiles')
          .select('*', { count: 'exact', head: true });

        // Fetch referral stats
        const { data: referralData } = await supabase
          .from('referral_rewards')
          .select('tier');

        const tier1Count = referralData?.filter(r => r.tier === 1).length || 0;
        const tier2Count = referralData?.filter(r => r.tier === 2).length || 0;

        // Fetch pending applications count
        const { count: pendingCount } = await supabase
          .from('founding_member_applications')
          .select('*', { count: 'exact', head: true })
          .eq('status', 'pending');

        setStats({
          totalFarms: farmCount || 0,
          totalUsers: userCount || 0,
          totalReferrals: tier1Count + tier2Count,
          tier2Referrals: tier2Count,
          pendingApplications: pendingCount || 0,
        });
      } catch (error) {
        console.error('Error fetching admin stats:', error);
      }
      setLoading(false);
    };

    fetchStats();
  }, [logAction]);

  return (
    <div className="min-h-screen bg-background">
      <div className="border-b">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Shield className="h-8 w-8 text-primary" />
              <div>
                <h1 className="text-2xl font-bold">Admin Panel</h1>
                <p className="text-sm text-muted-foreground">Super User Dashboard</p>
              </div>
            </div>
            <Button variant="outline" asChild>
              <Link to="/">
                <Home className="h-4 w-4 mr-2" />
                Back to App
              </Link>
            </Button>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-8">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : (
          <div className="space-y-8">
            {/* Stats Grid */}
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Total Farms</CardTitle>
                  <Home className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{stats?.totalFarms}</div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Total Users</CardTitle>
                  <Users className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{stats?.totalUsers}</div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Total Referrals</CardTitle>
                  <Share2 className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{stats?.totalReferrals}</div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Tier 2 Referrals</CardTitle>
                  <TrendingUp className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{stats?.tier2Referrals}</div>
                  <p className="text-xs text-muted-foreground">Influencer credit</p>
                </CardContent>
              </Card>
            </div>

            {/* Quick Links */}
            <div className="grid gap-4 md:grid-cols-2">
              <Card className="hover:bg-muted/50 transition-colors border-primary/50">
                <Link to="/admin/applications">
                  <CardHeader>
                    <CardTitle className="flex items-center justify-between">
                      <span className="flex items-center gap-2">
                        <ClipboardList className="h-5 w-5" />
                        Founding Member Applications
                      </span>
                      <span className="flex items-center gap-2">
                        {stats?.pendingApplications ? (
                          <Badge variant="destructive">{stats.pendingApplications} pending</Badge>
                        ) : null}
                        <ArrowRight className="h-5 w-5" />
                      </span>
                    </CardTitle>
                    <CardDescription>
                      Review applications, whitelist approved testers, manage early access
                    </CardDescription>
                  </CardHeader>
                </Link>
              </Card>

              <Card className="hover:bg-muted/50 transition-colors">
                <Link to="/admin/referrals">
                  <CardHeader>
                    <CardTitle className="flex items-center justify-between">
                      Referral Program
                      <ArrowRight className="h-5 w-5" />
                    </CardTitle>
                    <CardDescription>
                      Configure reward amounts, enable/disable tier 2 tracking, view top referrers
                    </CardDescription>
                  </CardHeader>
                </Link>
              </Card>

              <Card className="hover:bg-muted/50 transition-colors">
                <Link to="/admin/users">
                  <CardHeader>
                    <CardTitle className="flex items-center justify-between">
                      User Management
                      <ArrowRight className="h-5 w-5" />
                    </CardTitle>
                    <CardDescription>
                      View all users, manage super admin access, view user details
                    </CardDescription>
                  </CardHeader>
                </Link>
              </Card>

              <Card className="hover:bg-muted/50 transition-colors">
                <Link to="/admin/breeds">
                  <CardHeader>
                    <CardTitle className="flex items-center justify-between">
                      Breed Encyclopedia
                      <ArrowRight className="h-5 w-5" />
                    </CardTitle>
                    <CardDescription>
                      Manage global breeds, feature breeds on landing, edit details
                    </CardDescription>
                  </CardHeader>
                </Link>
              </Card>

              <Card className="hover:bg-muted/50 transition-colors">
                <Link to="/admin/tips">
                  <CardHeader>
                    <CardTitle className="flex items-center justify-between">
                      Tips & Troubleshooting
                      <ArrowRight className="h-5 w-5" />
                    </CardTitle>
                    <CardDescription>
                      Create and manage help articles, common issues, and solutions
                    </CardDescription>
                  </CardHeader>
                </Link>
              </Card>

              <Card className="hover:bg-muted/50 transition-colors">
                <Link to="/admin/pricing">
                  <CardHeader>
                    <CardTitle className="flex items-center justify-between">
                      <span className="flex items-center gap-2">
                        <DollarSign className="h-5 w-5" />
                        Upgrade Pricing
                      </span>
                      <ArrowRight className="h-5 w-5" />
                    </CardTitle>
                    <CardDescription>
                      Configure pricing for upgrade prompts displayed throughout the app
                    </CardDescription>
                  </CardHeader>
                </Link>
              </Card>

              <Card className="hover:bg-muted/50 transition-colors">
                <Link to="/admin/audit-log">
                  <CardHeader>
                    <CardTitle className="flex items-center justify-between">
                      <span className="flex items-center gap-2">
                        <FileText className="h-5 w-5" />
                        Audit Log
                      </span>
                      <ArrowRight className="h-5 w-5" />
                    </CardTitle>
                    <CardDescription>
                      View all administrative actions and access history for compliance
                    </CardDescription>
                  </CardHeader>
                </Link>
              </Card>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
