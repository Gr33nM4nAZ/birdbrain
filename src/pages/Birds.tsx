import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useFarm } from '@/hooks/useFarm';
import { AppLayout } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Plus, Bird as BirdIcon, Search, Pencil } from 'lucide-react';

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
        farm_breeds(local_name, global_breeds(common_name)),
        bird_profile_media(id, storage_url, is_primary)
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
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filteredBirds.map((bird) => {
              const primaryPhoto = bird.bird_profile_media?.find((m: any) => m.is_primary) || bird.bird_profile_media?.[0];
              return (
              <Card key={bird.id} className="shadow-warm hover:shadow-warm-lg transition-shadow overflow-hidden group relative">
                  <Link to={`/birds/${bird.id}/edit`} className="absolute top-2 right-2 z-10 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Button size="icon" variant="secondary" className="h-8 w-8">
                      <Pencil className="h-4 w-4" />
                    </Button>
                  </Link>
                  {primaryPhoto && (
                    <div className="aspect-video bg-muted">
                      <img 
                        src={primaryPhoto.storage_url} 
                        alt={bird.display_name || bird.leg_band_id || 'Bird'}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}
                  <CardContent className={primaryPhoto ? "pt-4" : "pt-6"}>
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <h3 className="font-heading font-semibold">{bird.display_name || bird.leg_band_id || 'Unnamed Bird'}</h3>
                        <p className="text-sm text-muted-foreground">{bird.farm_breeds?.local_name || bird.farm_breeds?.global_breeds?.common_name}</p>
                      </div>
                      <Badge variant={bird.current_status === 'active' ? 'default' : 'secondary'}>{bird.current_status}</Badge>
                    </div>
                    <div className="text-sm text-muted-foreground space-y-1">
                      <p>Sex: {bird.sex}</p>
                      <p>Species: {bird.species_group}</p>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
