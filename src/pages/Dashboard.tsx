import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useFarm } from '@/hooks/useFarm';
import { useSubscription } from '@/hooks/useSubscription';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { Bird, Building2, Users, Layers, Plus, ArrowRight, Check, Egg, FlameKindling, Baby, Thermometer, AlertCircle, Sparkles, Gift, Copy } from 'lucide-react';
import { AppLayout } from '@/components/AppLayout';
import { differenceInDays } from 'date-fns';

interface DashboardStats {
  totalBirds: number;
  totalFlocks: number;
  totalHousing: number;
  totalBreeds: number;
}

interface HatcheryStats {
  activeBatches: number;
  eggsIncubating: number;
  chicksInBrooder: number;
  nextHatchDays: number | null;
  nextHatchName: string | null;
}

interface GettingStartedStep {
  step: number;
  title: string;
  description: string;
  href: string;
  isComplete: boolean;
  icon: React.ElementType;
}

interface QuickAction {
  label: string;
  href: string;
  icon: React.ElementType;
  priority: number;
}

export default function Dashboard() {
  const { currentFarm, farms } = useFarm();
  const { isAlphaFoundingMember, isFoundingMember } = useSubscription();
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);
  const [stats, setStats] = useState<DashboardStats>({
    totalBirds: 0,
    totalFlocks: 0,
    totalHousing: 0,
    totalBreeds: 0,
  });
  const [hatcheryStats, setHatcheryStats] = useState<HatcheryStats>({
    activeBatches: 0,
    eggsIncubating: 0,
    chicksInBrooder: 0,
    nextHatchDays: null,
    nextHatchName: null,
  });
  const [loading, setLoading] = useState(true);

  const referralLink = currentFarm?.referral_code 
    ? `https://birdbrain.site/join?ref=${currentFarm.referral_code}`
    : '';

  const copyReferralLink = async () => {
    if (!referralLink) return;
    await navigator.clipboard.writeText(referralLink);
    setCopied(true);
    toast({ title: "Referral link copied!" });
    setTimeout(() => setCopied(false), 2000);
  };

  useEffect(() => {
    async function fetchStats() {
      if (!currentFarm) {
        setLoading(false);
        return;
      }

      const [birdsRes, flocksRes, housingRes, breedsRes, batchesRes, chicksRes] = await Promise.all([
        supabase.from('farm_birds').select('id', { count: 'exact', head: true }).eq('farm_id', currentFarm.id),
        supabase.from('flocks').select('id', { count: 'exact', head: true }).eq('farm_id', currentFarm.id),
        supabase.from('housing').select('id', { count: 'exact', head: true }).eq('farm_id', currentFarm.id),
        supabase.from('farm_breeds').select('id', { count: 'exact', head: true }).eq('farm_id', currentFarm.id),
        supabase
          .from('incubation_batches')
          .select('batch_name, total_eggs_set, expected_hatch_date')
          .eq('farm_id', currentFarm.id)
          .in('status', ['set', 'incubating', 'candling', 'lockdown', 'hatching'])
          .order('expected_hatch_date', { ascending: true }),
        supabase
          .from('brooder_chicks')
          .select('id', { count: 'exact', head: true })
          .eq('farm_id', currentFarm.id)
          .neq('status', 'moved_to_flock')
          .neq('status', 'deceased'),
      ]);

      setStats({
        totalBirds: birdsRes.count || 0,
        totalFlocks: flocksRes.count || 0,
        totalHousing: housingRes.count || 0,
        totalBreeds: breedsRes.count || 0,
      });

      const activeBatches = batchesRes.data || [];
      const totalEggs = activeBatches.reduce((sum, b) => sum + b.total_eggs_set, 0);
      const nextBatch = activeBatches[0];
      const nextHatchDays = nextBatch 
        ? differenceInDays(new Date(nextBatch.expected_hatch_date), new Date())
        : null;

      setHatcheryStats({
        activeBatches: activeBatches.length,
        eggsIncubating: totalEggs,
        chicksInBrooder: chicksRes.count || 0,
        nextHatchDays,
        nextHatchName: nextBatch?.batch_name || null,
      });

      setLoading(false);
    }

    fetchStats();
  }, [currentFarm]);

  const isOnboardingComplete = 
    stats.totalBreeds >= 1 && 
    stats.totalBirds >= 1 && 
    stats.totalFlocks >= 1 && 
    stats.totalHousing >= 1;

  const gettingStartedSteps: GettingStartedStep[] = [
    { 
      step: 1, 
      title: 'Add breeds to your farm', 
      description: 'Browse the catalog and add breeds you raise',
      href: '/breeds',
      isComplete: stats.totalBreeds >= 1,
      icon: Layers
    },
    { 
      step: 2, 
      title: 'Set up housing structures', 
      description: 'Create coops, pens, and other enclosures',
      href: '/housing',
      isComplete: stats.totalHousing >= 1,
      icon: Building2
    },
    { 
      step: 3, 
      title: 'Add individual birds', 
      description: 'Track each bird\'s details and history',
      href: '/birds/new',
      isComplete: stats.totalBirds >= 1,
      icon: Bird
    },
    { 
      step: 4, 
      title: 'Create flocks', 
      description: 'Organize birds into groups',
      href: '/flocks',
      isComplete: stats.totalFlocks >= 1,
      icon: Users
    }
  ];

  const completedSteps = gettingStartedSteps.filter(s => s.isComplete).length;

  const getSmartQuickActions = (): QuickAction[] => {
    const actions: QuickAction[] = [
      { 
        label: 'Add New Bird', 
        href: '/birds/new', 
        icon: Bird, 
        priority: stats.totalBreeds > 0 && stats.totalHousing > 0 ? stats.totalBirds + 10 : 0 
      },
      { 
        label: 'Add Breeds', 
        href: '/breeds', 
        icon: Layers, 
        priority: stats.totalBreeds === 0 ? 100 : stats.totalBreeds 
      },
      { 
        label: 'Create Flock', 
        href: '/flocks', 
        icon: Users, 
        priority: stats.totalBirds > 0 ? stats.totalFlocks + 5 : 0 
      },
      { 
        label: 'Add Housing', 
        href: '/housing', 
        icon: Building2, 
        priority: stats.totalBreeds > 0 && stats.totalHousing === 0 ? 90 : stats.totalHousing 
      },
      { 
        label: 'Collect Eggs', 
        href: '/cartons', 
        icon: Egg, 
        priority: stats.totalBirds > 0 ? 50 : 0 
      },
      { 
        label: 'Start Incubation', 
        href: '/incubation-batches', 
        icon: FlameKindling, 
        priority: stats.totalBirds > 0 ? 45 : 0 
      },
    ];

    return actions.sort((a, b) => b.priority - a.priority).slice(0, 3);
  };

  const quickActions = getSmartQuickActions();

  const statCards = [
    { title: 'Total Birds', value: stats.totalBirds, icon: Bird, href: '/birds', color: 'text-farm-green' },
    { title: 'Flocks', value: stats.totalFlocks, icon: Users, href: '/flocks', color: 'text-farm-terracotta' },
    { title: 'Housing', value: stats.totalHousing, icon: Building2, href: '/housing', color: 'text-farm-brown' },
    { title: 'Breeds', value: stats.totalBreeds, icon: Layers, href: '/breeds', color: 'text-farm-gold' },
  ];

  if (!currentFarm && farms.length === 0) {
    return (
      <AppLayout>
        <div className="flex flex-col items-center justify-center min-h-[60vh] text-center">
          <img 
            src="/birdbrain-logo.png" 
            alt="BirdBrain" 
            className="w-24 h-24 mb-6 opacity-80"
          />
          <h1 className="text-3xl font-heading font-bold text-foreground mb-2">
            Welcome to BirdBrain
          </h1>
          <p className="text-muted-foreground mb-6 max-w-md">
            Get started by creating your first farm. You'll be able to track birds, breeds, flocks, and more.
          </p>
          <Button asChild size="lg">
            <Link to="/farms">
              <Plus className="h-5 w-5 mr-2" />
              Create Your First Farm
            </Link>
          </Button>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-6 animate-fade-in">
        <div>
          <h1 className="text-3xl font-heading font-bold text-foreground">
            {currentFarm?.farm_name || 'Dashboard'}
          </h1>
          <p className="text-muted-foreground">
            Overview of your farm operations
          </p>
        </div>

        {/* Free Plan Upgrade Banner */}
        {!isAlphaFoundingMember && !isFoundingMember && (
          <Card className="bg-gradient-to-r from-primary/10 to-accent/10 border-primary/20">
            <CardContent className="py-4">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <Sparkles className="h-5 w-5 text-primary mt-0.5 shrink-0" />
                  <div>
                    <h3 className="font-medium">You're on the Free Plan</h3>
                    <p className="text-sm text-muted-foreground">
                      Limited to 6 birds, 3 breeds, and 1 housing unit. Apply for Founding Tester status to unlock unlimited access.
                    </p>
                  </div>
                </div>
                <Button asChild className="shrink-0">
                  <Link to="/apply">Apply to Upgrade</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Referral Card */}
        {currentFarm?.referral_code && (
          <Card className="border-primary/20 bg-gradient-to-r from-primary/5 via-transparent to-accent/5">
            <CardContent className="py-4">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <Gift className="h-5 w-5 text-primary mt-0.5 shrink-0" />
                  <div>
                    <h3 className="font-medium">Share BirdBrain & Earn</h3>
                    <p className="text-sm text-muted-foreground">
                      Invite other farmers with your referral link and earn credits when they join.
                    </p>
                  </div>
                </div>
                <div className="flex gap-2 w-full sm:w-auto">
                  <Input
                    readOnly
                    value={referralLink}
                    className="font-mono text-xs flex-1 sm:w-64 bg-background"
                  />
                  <Button variant="outline" size="icon" onClick={copyReferralLink} className="shrink-0">
                    {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  </Button>
                  <Button asChild variant="default" className="shrink-0">
                    <Link to="/referrals">Details</Link>
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Getting Started Section */}
        {!isOnboardingComplete && (
          <Card className="shadow-warm border-primary/20 bg-gradient-to-r from-primary/5 to-transparent">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="font-heading flex items-center gap-2">
                    🎯 Getting Started
                  </CardTitle>
                  <CardDescription>
                    Complete these steps to set up your farm ({completedSteps} of 4 complete)
                  </CardDescription>
                </div>
                <div className="text-sm font-medium text-primary">
                  {Math.round((completedSteps / 4) * 100)}% complete
                </div>
              </div>
              <div className="w-full h-2 bg-muted rounded-full overflow-hidden mt-2">
                <div 
                  className="h-full bg-primary transition-all duration-500 ease-out rounded-full"
                  style={{ width: `${(completedSteps / 4) * 100}%` }}
                />
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {gettingStartedSteps.map((step) => (
                  <Link
                    key={step.step}
                    to={step.href}
                    className={`group flex items-start gap-3 p-3 rounded-lg border transition-all hover:shadow-md ${
                      step.isComplete 
                        ? 'bg-farm-green/10 border-farm-green/30 hover:bg-farm-green/15' 
                        : 'bg-card border-border hover:border-primary/50 hover:bg-accent/50'
                    }`}
                  >
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold shrink-0 transition-colors ${
                      step.isComplete 
                        ? 'bg-farm-green text-white' 
                        : 'bg-primary text-primary-foreground group-hover:bg-primary/90'
                    }`}>
                      {step.isComplete ? <Check className="h-4 w-4" /> : step.step}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className={`font-medium text-sm ${step.isComplete ? 'text-farm-green' : 'text-foreground'}`}>
                        {step.title}
                      </p>
                      <p className="text-xs text-muted-foreground line-clamp-2">
                        {step.description}
                      </p>
                    </div>
                    <ArrowRight className={`h-4 w-4 shrink-0 transition-transform group-hover:translate-x-1 ${
                      step.isComplete ? 'text-farm-green' : 'text-muted-foreground group-hover:text-primary'
                    }`} />
                  </Link>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Hatchery Activity Section */}
        {(hatcheryStats.activeBatches > 0 || hatcheryStats.chicksInBrooder > 0) && (
          <Card className="shadow-warm border-farm-terracotta/20 bg-gradient-to-r from-farm-terracotta/5 to-farm-gold/5">
            <CardHeader className="pb-2">
              <CardTitle className="font-heading flex items-center gap-2">
                <FlameKindling className="h-5 w-5 text-farm-terracotta" />
                Hatchery Activity
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="flex items-center gap-3 p-3 bg-card rounded-lg border">
                  <Thermometer className="h-8 w-8 text-farm-terracotta" />
                  <div>
                    <p className="text-2xl font-bold font-heading">{hatcheryStats.activeBatches}</p>
                    <p className="text-xs text-muted-foreground">Active Batches</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-3 bg-card rounded-lg border">
                  <Egg className="h-8 w-8 text-farm-gold" />
                  <div>
                    <p className="text-2xl font-bold font-heading">{hatcheryStats.eggsIncubating}</p>
                    <p className="text-xs text-muted-foreground">Eggs Incubating</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-3 bg-card rounded-lg border">
                  <Baby className="h-8 w-8 text-farm-gold" />
                  <div>
                    <p className="text-2xl font-bold font-heading">{hatcheryStats.chicksInBrooder}</p>
                    <p className="text-xs text-muted-foreground">Chicks in Brooder</p>
                  </div>
                </div>
                {hatcheryStats.nextHatchDays !== null && (
                  <div className={`flex items-center gap-3 p-3 rounded-lg border ${
                    hatcheryStats.nextHatchDays <= 2 
                      ? 'bg-status-warning/10 border-status-warning/30' 
                      : 'bg-card'
                  }`}>
                    {hatcheryStats.nextHatchDays <= 2 && (
                      <AlertCircle className="h-8 w-8 text-status-warning" />
                    )}
                    <div>
                      <p className="text-2xl font-bold font-heading">
                        {hatcheryStats.nextHatchDays <= 0 ? 'Today!' : `${hatcheryStats.nextHatchDays}d`}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {hatcheryStats.nextHatchName || 'Next Hatch'}
                      </p>
                    </div>
                  </div>
                )}
              </div>
              <div className="flex gap-2 mt-4">
                <Button asChild variant="outline" size="sm">
                  <Link to="/incubation-batches">
                    View Batches
                    <ArrowRight className="h-3 w-3 ml-1" />
                  </Link>
                </Button>
                <Button asChild variant="outline" size="sm">
                  <Link to="/chick-nursery">
                    View Nursery
                    <ArrowRight className="h-3 w-3 ml-1" />
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Stats Cards */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {statCards.map((stat) => (
            <Card key={stat.title} className="shadow-warm hover:shadow-warm-lg transition-shadow">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {stat.title}
                </CardTitle>
                <stat.icon className={`h-5 w-5 ${stat.color}`} />
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold font-heading">{stat.value}</div>
                <Link 
                  to={stat.href} 
                  className="text-sm text-primary hover:underline inline-flex items-center mt-2"
                >
                  View all <ArrowRight className="h-3 w-3 ml-1" />
                </Link>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Quick Actions */}
        <Card className="shadow-warm">
          <CardHeader>
            <CardTitle className="font-heading">Quick Actions</CardTitle>
            <CardDescription>Common duties for your farm</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {quickActions.map((action) => (
              <Button key={action.label} asChild variant="outline" className="w-full justify-start">
                <Link to={action.href}>
                  <action.icon className="h-4 w-4 mr-2" />
                  {action.label}
                </Link>
              </Button>
            ))}
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
