import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { AppLayout } from '@/components/AppLayout';
import { useFarm } from '@/hooks/useFarm';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Gift, Copy, Check, Users, Coins, TrendingUp, Share2, ExternalLink } from 'lucide-react';

interface ReferralStats {
  tier1Count: number;
  tier2Count: number;
  totalCredits: number;
  recentReferrals: {
    tier: number;
    reward_amount: number;
    created_at: string;
    referred_farm_name: string;
  }[] | null;
}

export default function Referrals() {
  const { currentFarm, farms } = useFarm();
  const { user } = useAuth();
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);
  const [stats, setStats] = useState<ReferralStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (currentFarm?.id) {
      fetchReferralStats();
    } else {
      setLoading(false);
    }
  }, [currentFarm?.id]);

  const fetchReferralStats = async () => {
    if (!currentFarm?.id) return;
    
    setLoading(true);
    try {
      const { data, error } = await supabase.rpc('get_farm_referral_stats', {
        _farm_id: currentFarm.id
      });
      
      if (error) throw error;
      
      if (data && typeof data === 'object' && !Array.isArray(data)) {
        const statsData = data as Record<string, unknown>;
        setStats({
          tier1Count: (statsData.tier1_count as number) || 0,
          tier2Count: (statsData.tier2_count as number) || 0,
          totalCredits: (statsData.total_credits as number) || 0,
          recentReferrals: (statsData.recent_referrals as ReferralStats['recentReferrals']) || null,
        });
      }
    } catch (error) {
      console.error('Error fetching referral stats:', error);
    } finally {
      setLoading(false);
    }
  };

  const referralLink = currentFarm?.referral_code 
    ? `https://birdbrain.site/join?ref=${currentFarm.referral_code}`
    : '';

  const copyReferralLink = async () => {
    if (!referralLink) return;
    
    await navigator.clipboard.writeText(referralLink);
    setCopied(true);
    toast({ title: "Referral link copied!", description: "Share it with other farmers to earn credits." });
    
    setTimeout(() => setCopied(false), 2000);
  };

  const shareNative = async () => {
    if (!referralLink) return;
    
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Join BirdBrain',
          text: 'Track your poultry farm with BirdBrain! Use my referral link to get started:',
          url: referralLink,
        });
      } catch (err) {
        // User cancelled or share failed, fall back to copy
        copyReferralLink();
      }
    } else {
      copyReferralLink();
    }
  };

  // No farm state
  if (!currentFarm && farms.length === 0) {
    return (
      <AppLayout>
        <div className="flex flex-col items-center justify-center min-h-[60vh] text-center">
          <Gift className="h-16 w-16 text-muted-foreground mb-4" />
          <h1 className="text-2xl font-heading font-bold text-foreground mb-2">
            Refer & Earn
          </h1>
          <p className="text-muted-foreground mb-6 max-w-md">
            Create a farm first to get your personal referral link and start earning credits.
          </p>
          <Button asChild>
            <Link to="/farms">Create Your Farm</Link>
          </Button>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-6 animate-fade-in">
        {/* Header */}
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-xl bg-gradient-to-br from-primary/20 to-accent/20">
            <Gift className="h-8 w-8 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-heading font-bold">Refer & Earn</h1>
            <p className="text-muted-foreground text-sm">
              Share BirdBrain with other farmers and earn credits
            </p>
          </div>
        </div>

        {/* Main Referral Link Card */}
        <Card className="border-primary/30 bg-gradient-to-br from-primary/5 via-transparent to-accent/5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Share2 className="h-5 w-5 text-primary" />
              Your Referral Link
            </CardTitle>
            <CardDescription>
              When someone creates a farm using your link, you both earn credits!
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-2">
              <Input
                readOnly
                value={referralLink}
                className="font-mono text-sm bg-background"
                placeholder="Loading..."
              />
              <Button variant="outline" onClick={copyReferralLink} className="shrink-0">
                {copied ? (
                  <Check className="h-4 w-4" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
              </Button>
            </div>
            
            <div className="flex flex-wrap gap-2">
              <Button onClick={shareNative} className="gap-2">
                <Share2 className="h-4 w-4" />
                Share Link
              </Button>
              <Button variant="outline" asChild>
                <a href={referralLink} target="_blank" rel="noopener noreferrer" className="gap-2">
                  <ExternalLink className="h-4 w-4" />
                  Preview
                </a>
              </Button>
            </div>

            {currentFarm?.referral_code && (
              <p className="text-xs text-muted-foreground">
                Your referral code: <span className="font-mono font-semibold text-foreground">{currentFarm.referral_code}</span>
              </p>
            )}
          </CardContent>
        </Card>

        {/* Stats Cards */}
        <div className="grid gap-4 md:grid-cols-3">
          <Card className="bg-gradient-to-br from-emerald-500/10 to-teal-500/10 border-emerald-500/20">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="p-3 rounded-full bg-emerald-500/20">
                  <Users className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />
                </div>
                <div>
                  <p className="text-3xl font-bold font-heading">
                    {loading ? '—' : stats?.tier1Count || 0}
                  </p>
                  <p className="text-sm text-muted-foreground">Direct Referrals</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-purple-500/10 to-pink-500/10 border-purple-500/20">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="p-3 rounded-full bg-purple-500/20">
                  <TrendingUp className="h-6 w-6 text-purple-600 dark:text-purple-400" />
                </div>
                <div>
                  <p className="text-3xl font-bold font-heading">
                    {loading ? '—' : stats?.tier2Count || 0}
                  </p>
                  <p className="text-sm text-muted-foreground">Tier 2 Referrals</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-amber-500/10 to-yellow-500/10 border-amber-500/20">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="p-3 rounded-full bg-amber-500/20">
                  <Coins className="h-6 w-6 text-amber-600 dark:text-amber-400" />
                </div>
                <div>
                  <p className="text-3xl font-bold font-heading">
                    {loading ? '—' : (stats?.totalCredits || 0).toLocaleString()}
                  </p>
                  <p className="text-sm text-muted-foreground">Credits Earned</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* How it Works */}
        <Card>
          <CardHeader>
            <CardTitle>How Referrals Work</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-3">
              <div className="flex gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground text-sm font-bold">
                  1
                </div>
                <div>
                  <p className="font-medium">Share your link</p>
                  <p className="text-sm text-muted-foreground">
                    Send your referral link to other farmers
                  </p>
                </div>
              </div>
              <div className="flex gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground text-sm font-bold">
                  2
                </div>
                <div>
                  <p className="font-medium">They sign up</p>
                  <p className="text-sm text-muted-foreground">
                    When they create a farm, you get credited
                  </p>
                </div>
              </div>
              <div className="flex gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground text-sm font-bold">
                  3
                </div>
                <div>
                  <p className="font-medium">Earn more</p>
                  <p className="text-sm text-muted-foreground">
                    Get Tier 2 credits when their referrals join!
                  </p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Recent Referrals */}
        {stats?.recentReferrals && stats.recentReferrals.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Recent Referrals</CardTitle>
              <CardDescription>Your latest successful referrals</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {stats.recentReferrals.map((referral, idx) => (
                  <div key={idx} className="flex items-center justify-between py-2 border-b last:border-0">
                    <div className="flex items-center gap-3">
                      <Badge variant={referral.tier === 1 ? 'default' : 'secondary'}>
                        Tier {referral.tier}
                      </Badge>
                      <span className="text-sm">{referral.referred_farm_name}</span>
                    </div>
                    <div className="flex items-center gap-2 text-sm">
                      <Coins className="h-4 w-4 text-amber-500" />
                      <span className="font-medium">+{referral.reward_amount}</span>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </AppLayout>
  );
}
