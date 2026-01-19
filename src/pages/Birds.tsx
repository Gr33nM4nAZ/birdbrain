import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useFarm } from '@/hooks/useFarm';
import { AppLayout } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Plus, Bird as BirdIcon, Search } from 'lucide-react';
import { BirdCard } from '@/components/BirdCard';

export default function Birds() {
  const { currentFarm } = useFarm();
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

  return (
    <AppLayout>
      <div className="space-y-6 animate-fade-in">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-heading font-bold">Birds</h1>
            <p className="text-muted-foreground">Manage individual birds</p>
          </div>
          <Button asChild><Link to="/birds/new"><Plus className="h-4 w-4 mr-2" />Add Bird</Link></Button>
        </div>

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
