import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useFarm } from '@/hooks/useFarm';
import { useSubscription } from '@/hooks/useSubscription';
import { AppLayout } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Plus, Bird as BirdIcon, Search, ChevronDown } from 'lucide-react';
import { BirdCard } from '@/components/BirdCard';
import { UpgradePrompt, LimitIndicator } from '@/components/UpgradePrompt';
import { LimitedActionButton, FEATURE_KEYS } from '@/components/LimitedActionButton';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

export default function Birds() {
  const { currentFarm } = useFarm();
  const { canAddMoreBirds, plan } = useSubscription();
  const [birds, setBirds] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!currentFarm) return;
    
    supabase
      .from('farm_birds')
      .select(`
        *, 
        farm_breeds(local_name, global_breeds(common_name, egg_shell_color, beginner_friendly, child_friendly)),
        bird_profile_media(id, storage_url, is_primary, position_x, position_y, zoom)
      `)
      .eq('farm_id', currentFarm.id)
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        setBirds(data || []);
        setLoading(false);
      });
  }, [currentFarm]);

  const filteredBirds = birds.filter(bird => 
    bird.display_name?.toLowerCase().includes(search.toLowerCase()) ||
    bird.leg_band_id?.toLowerCase().includes(search.toLowerCase())
  );

  const canAddBird = canAddMoreBirds(birds.length);

  return (
    <AppLayout>
      <div className="space-y-6 animate-fade-in">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <h1 className="text-3xl font-heading font-bold">Birds</h1>
            <p className="text-muted-foreground">Manage individual birds</p>
          </div>
          <div className="flex items-center gap-4">
            {plan?.max_birds && (
              <LimitIndicator 
                current={birds.length} 
                max={plan.max_birds} 
                label="Birds"
                className="hidden sm:block min-w-[120px]"
              />
            )}
            {canAddBird ? (
              <>
                {/* Desktop: both buttons */}
                <div className="hidden sm:flex items-center gap-2">
                  <Button asChild>
                    <Link to="/birds/new"><Plus className="h-4 w-4 mr-2" />Add Bird</Link>
                  </Button>
                  <Button variant="outline" asChild>
                    <Link to="/birds/bulk-add"><Plus className="h-4 w-4 mr-2" />Bulk Add</Link>
                  </Button>
                </div>
                {/* Mobile: dropdown */}
                <div className="sm:hidden">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button>
                        <Plus className="h-4 w-4 mr-2" />Add Bird
                        <ChevronDown className="h-4 w-4 ml-1" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem asChild>
                        <Link to="/birds/new">Add Single Bird</Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild>
                        <Link to="/birds/bulk-add">Bulk Add Birds</Link>
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </>
            ) : (
              <LimitedActionButton
                canPerformAction={false}
                onClick={() => {}}
                actionLabel="Add Bird"
                featureKey={FEATURE_KEYS.birds}
                actionIcon={<Plus className="h-4 w-4 mr-2" />}
              />
            )}
          </div>
        </div>

        {!canAddBird && (
          <UpgradePrompt 
            type="limit"
            currentCount={birds.length}
            maxCount={plan?.max_birds || 0}
            title="Bird Limit Reached"
            description="Upgrade your plan to add more birds to your flock."
          />
        )}

        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search birds..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
        </div>

        {filteredBirds.length === 0 ? (
          <Card className="shadow-warm">
            <CardContent className="flex flex-col items-center py-12">
              <BirdIcon className="h-12 w-12 text-muted-foreground mb-4" />
              <p className="text-muted-foreground">No birds yet. Add your first bird to get started.</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredBirds.map((bird) => (
              <BirdCard key={bird.id} bird={bird} />
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
