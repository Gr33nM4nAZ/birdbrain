import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useFarm } from '@/hooks/useFarm';
import { AppLayout } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { Plus, Layers, Search } from 'lucide-react';

export default function Breeds() {
  const { currentFarm } = useFarm();
  const { toast } = useToast();
  const [globalBreeds, setGlobalBreeds] = useState<any[]>([]);
  const [farmBreeds, setFarmBreeds] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [form, setForm] = useState({ local_name: '', notes: '' });

  useEffect(() => {
    supabase.from('global_breeds').select('*').order('common_name').then(({ data }) => setGlobalBreeds(data || []));
  }, []);

  useEffect(() => {
    if (!currentFarm) return;
    supabase.from('farm_breeds').select('*, global_breeds(common_name)').eq('farm_id', currentFarm.id).then(({ data }) => setFarmBreeds(data || []));
  }, [currentFarm]);

  const addBreedToFarm = async (globalBreedId: string) => {
    if (!currentFarm) return;
    const { error } = await supabase.from('farm_breeds').insert({ farm_id: currentFarm.id, global_breed_id: globalBreedId });
    if (error?.code === '23505') toast({ variant: 'destructive', title: 'Already added', description: 'This breed is already in your farm' });
    else if (error) toast({ variant: 'destructive', title: 'Error', description: error.message });
    else { toast({ title: 'Breed added to farm' }); supabase.from('farm_breeds').select('*, global_breeds(common_name)').eq('farm_id', currentFarm.id).then(({ data }) => setFarmBreeds(data || [])); }
  };

  const handleCustomBreed = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentFarm) return;
    const { error } = await supabase.from('farm_breeds').insert({ farm_id: currentFarm.id, local_name: form.local_name, notes: form.notes, is_custom: true });
    if (error) toast({ variant: 'destructive', title: 'Error', description: error.message });
    else { toast({ title: 'Custom breed created' }); setIsOpen(false); setForm({ local_name: '', notes: '' }); supabase.from('farm_breeds').select('*, global_breeds(common_name)').eq('farm_id', currentFarm.id).then(({ data }) => setFarmBreeds(data || [])); }
  };

  const filteredGlobal = globalBreeds.filter(b => b.common_name?.toLowerCase().includes(search.toLowerCase()));

  return (
    <AppLayout>
      <div className="space-y-6 animate-fade-in">
        <div className="flex items-center justify-between">
          <div><h1 className="text-3xl font-heading font-bold">Breeds</h1><p className="text-muted-foreground">Browse catalog and manage your farm's breeds</p></div>
          <Dialog open={isOpen} onOpenChange={setIsOpen}>
            <DialogTrigger asChild><Button variant="outline"><Plus className="h-4 w-4 mr-2" />Custom Breed</Button></DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Create Custom Breed</DialogTitle></DialogHeader>
              <form onSubmit={handleCustomBreed} className="space-y-4">
                <div><Label>Breed Name *</Label><Input value={form.local_name} onChange={(e) => setForm({...form, local_name: e.target.value})} required /></div>
                <div><Label>Notes</Label><Textarea value={form.notes} onChange={(e) => setForm({...form, notes: e.target.value})} /></div>
                <Button type="submit" className="w-full">Create</Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {farmBreeds.length > 0 && (
          <Card className="shadow-warm">
            <CardHeader><CardTitle className="font-heading">Your Farm Breeds</CardTitle></CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {farmBreeds.map((b) => (
                <Badge key={b.id} variant="secondary" className="text-sm py-1 px-3">
                  {b.local_name || b.global_breeds?.common_name}
                  {b.is_custom && <span className="ml-1 text-xs">(custom)</span>}
                </Badge>
              ))}
            </CardContent>
          </Card>
        )}

        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search global breeds..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
        </div>

        {filteredGlobal.length === 0 ? (
          <Card><CardContent className="flex flex-col items-center py-12"><Layers className="h-12 w-12 text-muted-foreground mb-4" /><p className="text-muted-foreground">No breeds found</p></CardContent></Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filteredGlobal.slice(0, 12).map((breed) => (
              <Card key={breed.id} className="shadow-warm">
                <CardHeader>
                  <CardTitle className="font-heading text-lg">{breed.common_name}</CardTitle>
                  <CardDescription>{breed.species_group} • {breed.primary_purpose || 'General'}</CardDescription>
                </CardHeader>
                <CardContent>
                  <Button size="sm" onClick={() => addBreedToFarm(breed.id)} disabled={farmBreeds.some(fb => fb.global_breed_id === breed.id)}>
                    {farmBreeds.some(fb => fb.global_breed_id === breed.id) ? 'Added' : 'Add to Farm'}
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
