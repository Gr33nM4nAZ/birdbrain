import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useFarm } from '@/hooks/useFarm';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Bird, Building2, Users, Layers, Plus, ArrowRight } from 'lucide-react';
import { AppLayout } from '@/components/AppLayout';

interface DashboardStats {
  totalBirds: number;
  totalFlocks: number;
  totalHousing: number;
  totalBreeds: number;
}

export default function Dashboard() {
  const { currentFarm, farms } = useFarm();
  const [stats, setStats] = useState<DashboardStats>({
    totalBirds: 0,
    totalFlocks: 0,
    totalHousing: 0,
    totalBreeds: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchStats() {
      if (!currentFarm) {
        setLoading(false);
        return;
      }

      const [birdsRes, flocksRes, housingRes, breedsRes] = await Promise.all([
        supabase.from('farm_birds').select('id', { count: 'exact', head: true }).eq('farm_id', currentFarm.id),
        supabase.from('flocks').select('id', { count: 'exact', head: true }).eq('farm_id', currentFarm.id),
        supabase.from('housing').select('id', { count: 'exact', head: true }).eq('farm_id', currentFarm.id),
        supabase.from('farm_breeds').select('id', { count: 'exact', head: true }).eq('farm_id', currentFarm.id),
      ]);

      setStats({
        totalBirds: birdsRes.count || 0,
        totalFlocks: flocksRes.count || 0,
        totalHousing: housingRes.count || 0,
        totalBreeds: breedsRes.count || 0,
      });
      setLoading(false);
    }

    fetchStats();
  }, [currentFarm]);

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

        <div className="grid gap-4 md:grid-cols-2">
          <Card className="shadow-warm">
            <CardHeader>
              <CardTitle className="font-heading">Quick Actions</CardTitle>
              <CardDescription>Common tasks for your farm</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              <Button asChild variant="outline" className="w-full justify-start">
                <Link to="/birds/new">
                  <Bird className="h-4 w-4 mr-2" />
                  Add New Bird
                </Link>
              </Button>
              <Button asChild variant="outline" className="w-full justify-start">
                <Link to="/flocks/new">
                  <Users className="h-4 w-4 mr-2" />
                  Create Flock
                </Link>
              </Button>
              <Button asChild variant="outline" className="w-full justify-start">
                <Link to="/housing/new">
                  <Building2 className="h-4 w-4 mr-2" />
                  Add Housing
                </Link>
              </Button>
            </CardContent>
          </Card>

          <Card className="shadow-warm">
            <CardHeader>
              <CardTitle className="font-heading">Getting Started</CardTitle>
              <CardDescription>Set up your farm step by step</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold shrink-0">1</div>
                <div>
                  <p className="font-medium">Add breeds to your farm</p>
                  <p className="text-muted-foreground">Browse the catalog and add breeds you raise</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold shrink-0">2</div>
                <div>
                  <p className="font-medium">Set up housing structures</p>
                  <p className="text-muted-foreground">Create coops, pens, and other enclosures</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold shrink-0">3</div>
                <div>
                  <p className="font-medium">Add individual birds</p>
                  <p className="text-muted-foreground">Track each bird's details and history</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold shrink-0">4</div>
                <div>
                  <p className="font-medium">Create flocks</p>
                  <p className="text-muted-foreground">Organize birds into groups</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </AppLayout>
  );
}
