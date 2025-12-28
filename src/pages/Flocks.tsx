import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useFarm } from '@/hooks/useFarm';
import { useAuth } from '@/hooks/useAuth';
import { AppLayout } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { useToast } from '@/hooks/use-toast';
import { Plus, Users } from 'lucide-react';
import { FlockCard } from '@/components/FlockCard';

interface Housing {
  id: string;
  name: string;
  type: string;
}

interface UnassignedBird {
  id: string;
  display_name: string | null;
  leg_band_id: string | null;
  flock_id: string | null;
}

interface FlockWithDetails {
  id: string;
  name: string;
  purpose: string | null;
  notes: string | null;
  housing_id: string | null;
  housing: { name: string; type: string } | null;
  flock_media: Array<{
    id: string;
    storage_url: string;
    is_primary: boolean;
  }> | null;
  farm_birds: Array<{
    id: string;
    display_name: string | null;
    eggs_total_lifetime: number | null;
    species_group: string;
    hatch_date: string | null;
    farm_breeds: {
      local_name: string | null;
      global_breeds: {
        common_name: string;
        egg_shell_color: string | null;
        beginner_friendly: boolean | null;
      } | null;
    } | null;
    bird_profile_media: Array<{
      id: string;
      storage_url: string;
      is_primary: boolean;
    }> | null;
  }> | null;
}

export default function Flocks() {
  const { currentFarm } = useFarm();
  const { user } = useAuth();
  const { toast } = useToast();
  const [flocks, setFlocks] = useState<FlockWithDetails[]>([]);
  const [housing, setHousing] = useState<Housing[]>([]);
  const [unassignedBirds, setUnassignedBirds] = useState<UnassignedBird[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [form, setForm] = useState({ name: '', purpose: '', housing_id: '', notes: '' });
  const [selectedBirds, setSelectedBirds] = useState<string[]>([]);

  const fetchFlocks = async () => {
    if (!currentFarm) return;
    
    // Fetch flocks with all related data for the enhanced cards
    const { data: flocksData } = await supabase
      .from('flocks')
      .select(`
        id,
        name,
        purpose,
        notes,
        housing_id,
        housing (name, type),
        flock_media (id, storage_url, is_primary),
        farm_birds (
          id,
          display_name,
          eggs_total_lifetime,
          species_group,
          hatch_date,
          farm_breeds (
            local_name,
            global_breeds (
              common_name,
              egg_shell_color,
              beginner_friendly
            )
          ),
          bird_profile_media (id, storage_url, is_primary)
        )
      `)
      .eq('farm_id', currentFarm.id)
      .order('name');

    if (flocksData) {
      const transformed = flocksData.map(flock => ({
        ...flock,
        housing: flock.housing as { name: string; type: string } | null,
        flock_media: flock.flock_media as FlockWithDetails['flock_media'],
        farm_birds: flock.farm_birds as FlockWithDetails['farm_birds'],
      }));
      setFlocks(transformed);
    }
  };

  const fetchHousing = async () => {
    if (!currentFarm) return;
    const { data } = await supabase
      .from('housing')
      .select('id, name, type')
      .eq('farm_id', currentFarm.id)
      .order('name');
    setHousing(data || []);
  };

  const fetchUnassignedBirds = async () => {
    if (!currentFarm) return;
    const { data } = await supabase
      .from('farm_birds')
      .select('id, display_name, leg_band_id, flock_id')
      .eq('farm_id', currentFarm.id)
      .is('flock_id', null)
      .order('display_name');
    setUnassignedBirds(data || []);
  };

  useEffect(() => {
    fetchFlocks();
    fetchHousing();
    fetchUnassignedBirds();
  }, [currentFarm]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentFarm || !user) return;

    // Create the flock
    const { data: newFlock, error } = await supabase
      .from('flocks')
      .insert({
        name: form.name,
        purpose: form.purpose || null,
        housing_id: form.housing_id || null,
        notes: form.notes || null,
        farm_id: currentFarm.id,
        created_by_user_id: user.id,
      })
      .select()
      .single();

    if (error) {
      toast({ variant: 'destructive', title: 'Error', description: error.message });
      return;
    }

    // Assign selected birds to the new flock
    if (selectedBirds.length > 0 && newFlock) {
      const { error: updateError } = await supabase
        .from('farm_birds')
        .update({ flock_id: newFlock.id })
        .in('id', selectedBirds);

      if (updateError) {
        toast({ variant: 'destructive', title: 'Error assigning birds', description: updateError.message });
      }
    }

    toast({ title: 'Flock created' });
    setIsOpen(false);
    setForm({ name: '', purpose: '', housing_id: '', notes: '' });
    setSelectedBirds([]);
    fetchFlocks();
    fetchUnassignedBirds();
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this flock? Birds will be unassigned.')) return;
    
    // Unassign birds first
    await supabase
      .from('farm_birds')
      .update({ flock_id: null })
      .eq('flock_id', id);
    
    await supabase.from('flocks').delete().eq('id', id);
    toast({ title: 'Flock deleted' });
    fetchFlocks();
    fetchUnassignedBirds();
  };

  const toggleBirdSelection = (birdId: string) => {
    setSelectedBirds(prev =>
      prev.includes(birdId)
        ? prev.filter(id => id !== birdId)
        : [...prev, birdId]
    );
  };

  return (
    <AppLayout>
      <div className="space-y-6 animate-fade-in">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-heading font-bold">Flocks</h1>
            <p className="text-muted-foreground">Organize birds into groups</p>
          </div>
          <Dialog open={isOpen} onOpenChange={(open) => {
            setIsOpen(open);
            if (open) {
              fetchUnassignedBirds();
            }
          }}>
            <DialogTrigger asChild>
              <Button><Plus className="h-4 w-4 mr-2" />Create Flock</Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Create Flock</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <Label>Name *</Label>
                  <Input
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    required
                    placeholder="e.g., Layer Flock A"
                  />
                </div>
                
                <div>
                  <Label>Purpose</Label>
                  <Select
                    value={form.purpose}
                    onValueChange={(value) => setForm({ ...form, purpose: value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select purpose (optional)" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Egg Production">🥚 Egg Production</SelectItem>
                      <SelectItem value="Breeding">💕 Breeding</SelectItem>
                      <SelectItem value="Show">🏆 Show</SelectItem>
                      <SelectItem value="Pets">🐣 Pets</SelectItem>
                      <SelectItem value="Meat">🍗 Meat</SelectItem>
                      <SelectItem value="Dual Purpose">⭐ Dual Purpose</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label>Housing</Label>
                  <Select
                    value={form.housing_id}
                    onValueChange={(value) => setForm({ ...form, housing_id: value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select housing (optional)" />
                    </SelectTrigger>
                    <SelectContent>
                      {housing.map((h) => (
                        <SelectItem key={h.id} value={h.id}>
                          {h.name} ({h.type})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label>Add Birds to Flock</Label>
                  {unassignedBirds.length === 0 ? (
                    <p className="text-sm text-muted-foreground py-2">
                      No unassigned birds available. Add birds first or they may already belong to other flocks.
                    </p>
                  ) : (
                    <div className="border rounded-md p-3 max-h-40 overflow-y-auto space-y-2 mt-1">
                      {unassignedBirds.map((bird) => (
                        <div key={bird.id} className="flex items-center gap-2">
                          <Checkbox
                            id={bird.id}
                            checked={selectedBirds.includes(bird.id)}
                            onCheckedChange={() => toggleBirdSelection(bird.id)}
                          />
                          <label htmlFor={bird.id} className="text-sm cursor-pointer">
                            {bird.display_name || bird.leg_band_id || 'Unnamed Bird'}
                          </label>
                        </div>
                      ))}
                    </div>
                  )}
                  {selectedBirds.length > 0 && (
                    <p className="text-xs text-muted-foreground mt-1">
                      {selectedBirds.length} bird{selectedBirds.length !== 1 ? 's' : ''} selected
                    </p>
                  )}
                </div>

                <div>
                  <Label>Notes</Label>
                  <Textarea
                    value={form.notes}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                    placeholder="Additional notes about this flock"
                  />
                </div>
                
                <Button type="submit" className="w-full">Create Flock</Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {flocks.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center py-12">
              <Users className="h-12 w-12 text-muted-foreground mb-4" />
              <p className="text-muted-foreground">No flocks yet</p>
              <p className="text-sm text-muted-foreground mt-1">Create a flock to organize your birds</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {flocks.map((flock) => (
              <FlockCard 
                key={flock.id} 
                flock={flock}
                onDelete={handleDelete}
              />
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}