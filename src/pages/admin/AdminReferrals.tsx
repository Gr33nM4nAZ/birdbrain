import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/hooks/use-toast';
import { useAdminAudit } from '@/hooks/useAdminAudit';
import { 
  Shield, 
  ArrowLeft, 
  Save,
  Loader2,
  Trophy,
  TrendingUp
} from 'lucide-react';

interface ReferralConfig {
  id: string;
  program_name: string;
  tier1_reward_type: string;
  tier1_reward_amount: number;
  tier2_enabled: boolean;
  tier2_reward_type: string;
  tier2_reward_amount: number;
  is_active: boolean;
}

interface TopReferrer {
  farm_id: string;
  farm_name: string;
  tier1_count: number;
  tier2_count: number;
  total_credits: number;
}

export default function AdminReferrals() {
  const { toast } = useToast();
  const { logAction } = useAdminAudit();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [config, setConfig] = useState<ReferralConfig | null>(null);
  const [topReferrers, setTopReferrers] = useState<TopReferrer[]>([]);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      // Fetch config
      const { data: configData, error: configError } = await supabase
        .from('referral_program_config')
        .select('*')
        .eq('is_active', true)
        .single();

      if (configError) throw configError;
      setConfig(configData);

      // Fetch top referrers
      const { data: referralsData } = await supabase
        .from('referral_rewards')
        .select(`
          referring_farm_id,
          tier,
          reward_amount,
          farms!referral_rewards_referring_farm_id_fkey (farm_name)
        `);

      if (referralsData) {
        // Aggregate by farm
        const farmStats: Record<string, TopReferrer> = {};
        
        referralsData.forEach((r: any) => {
          const farmId = r.referring_farm_id;
          if (!farmStats[farmId]) {
            farmStats[farmId] = {
              farm_id: farmId,
              farm_name: r.farms?.farm_name || 'Unknown',
              tier1_count: 0,
              tier2_count: 0,
              total_credits: 0,
            };
          }
          
          if (r.tier === 1) {
            farmStats[farmId].tier1_count++;
          } else if (r.tier === 2) {
            farmStats[farmId].tier2_count++;
          }
          farmStats[farmId].total_credits += r.reward_amount || 0;
        });

        // Sort by total referrals
        const sorted = Object.values(farmStats)
          .sort((a, b) => (b.tier1_count + b.tier2_count) - (a.tier1_count + a.tier2_count))
          .slice(0, 10);

        setTopReferrers(sorted);
      }
    } catch (error) {
      console.error('Error fetching referral data:', error);
      toast({
        title: 'Error',
        description: 'Failed to load referral data',
        variant: 'destructive',
      });
    }
    setLoading(false);
  };

  const handleSave = async () => {
    if (!config) return;
    
    setSaving(true);
    try {
      const { error } = await supabase
        .from('referral_program_config')
        .update({
          tier1_reward_amount: config.tier1_reward_amount,
          tier2_enabled: config.tier2_enabled,
          tier2_reward_amount: config.tier2_reward_amount,
        })
        .eq('id', config.id);

      if (error) throw error;

      await logAction('UPDATE_REFERRAL_CONFIG', {
        targetType: 'config',
        reason: 'Updated referral program settings',
        metadata: { 
          tier1_amount: config.tier1_reward_amount,
          tier2_enabled: config.tier2_enabled,
          tier2_amount: config.tier2_reward_amount
        }
      });

      toast({
        title: 'Saved',
        description: 'Referral program settings updated',
      });
    } catch (error) {
      console.error('Error saving config:', error);
      toast({
        title: 'Error',
        description: 'Failed to save settings',
        variant: 'destructive',
      });
    }
    setSaving(false);
  };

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
                <h1 className="text-2xl font-bold">Referral Program</h1>
                <p className="text-sm text-muted-foreground">Configure rewards and view analytics</p>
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

      <div className="container mx-auto px-4 py-8 space-y-8">
        {/* Configuration */}
        <Card>
          <CardHeader>
            <CardTitle>Program Configuration</CardTitle>
            <CardDescription>Set reward amounts and enable tier 2 tracking for influencers</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid gap-6 md:grid-cols-2">
              <div className="space-y-4">
                <h3 className="font-semibold">Tier 1 (Direct Referrals)</h3>
                <div className="space-y-2">
                  <Label htmlFor="tier1-amount">Reward Amount (Credits)</Label>
                  <Input
                    id="tier1-amount"
                    type="number"
                    value={config?.tier1_reward_amount || 0}
                    onChange={(e) => setConfig(prev => prev ? { ...prev, tier1_reward_amount: parseInt(e.target.value) || 0 } : null)}
                  />
                  <p className="text-xs text-muted-foreground">
                    Credits awarded when User A refers User B
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold">Tier 2 (Influencer Credit)</h3>
                  <div className="flex items-center gap-2">
                    <Switch
                      id="tier2-enabled"
                      checked={config?.tier2_enabled || false}
                      onCheckedChange={(checked) => setConfig(prev => prev ? { ...prev, tier2_enabled: checked } : null)}
                    />
                    <Label htmlFor="tier2-enabled" className="text-sm">
                      {config?.tier2_enabled ? 'Enabled' : 'Disabled'}
                    </Label>
                  </div>
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="tier2-amount">Reward Amount (Credits)</Label>
                  <Input
                    id="tier2-amount"
                    type="number"
                    value={config?.tier2_reward_amount || 0}
                    onChange={(e) => setConfig(prev => prev ? { ...prev, tier2_reward_amount: parseInt(e.target.value) || 0 } : null)}
                    disabled={!config?.tier2_enabled}
                  />
                  <p className="text-xs text-muted-foreground">
                    Credits awarded to User A when User B (whom they referred) refers User C
                  </p>
                </div>
              </div>
            </div>

            <div className="flex justify-end">
              <Button onClick={handleSave} disabled={saving}>
                {saving ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Save className="h-4 w-4 mr-2" />
                )}
                Save Configuration
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Top Referrers Leaderboard */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Trophy className="h-5 w-5 text-yellow-500" />
              Top Referrers
            </CardTitle>
            <CardDescription>Farms with the most successful referrals</CardDescription>
          </CardHeader>
          <CardContent>
            {topReferrers.length === 0 ? (
              <p className="text-center py-8 text-muted-foreground">No referrals yet</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Rank</TableHead>
                    <TableHead>Farm</TableHead>
                    <TableHead className="text-center">Tier 1</TableHead>
                    <TableHead className="text-center">Tier 2</TableHead>
                    <TableHead className="text-right">Total Credits</TableHead>
                    <TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {topReferrers.map((referrer, index) => (
                    <TableRow key={referrer.farm_id}>
                      <TableCell>
                        {index === 0 && <span className="text-xl">🥇</span>}
                        {index === 1 && <span className="text-xl">🥈</span>}
                        {index === 2 && <span className="text-xl">🥉</span>}
                        {index > 2 && <span className="text-muted-foreground">#{index + 1}</span>}
                      </TableCell>
                      <TableCell className="font-medium">{referrer.farm_name}</TableCell>
                      <TableCell className="text-center">{referrer.tier1_count}</TableCell>
                      <TableCell className="text-center">
                        {referrer.tier2_count > 0 && (
                          <Badge variant="secondary" className="gap-1">
                            <TrendingUp className="h-3 w-3" />
                            {referrer.tier2_count}
                          </Badge>
                        )}
                        {referrer.tier2_count === 0 && '0'}
                      </TableCell>
                      <TableCell className="text-right font-semibold">
                        {referrer.total_credits.toLocaleString()}
                      </TableCell>
                      <TableCell>
                        {referrer.tier2_count >= 5 && (
                          <Badge className="bg-gradient-to-r from-purple-500 to-pink-500">
                            Influencer
                          </Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
