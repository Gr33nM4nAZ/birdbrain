import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useFarm } from '@/hooks/useFarm';
import { useAuth } from '@/hooks/useAuth';
import { AppLayout } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { useToast } from '@/hooks/use-toast';
import { Plus, Users, Trash2, Building2, Bird } from 'lucide-react';

interface Housing {
  id: string;
  name: string;
  type: string;
}

interface FarmBird {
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
  bird_count: number;
}

export default function Flocks() {
  const { currentFarm } = useFarm();
  const { user } = useAuth();
  const { toast } = useToast();
  const [flocks, setFlocks] = useState<FlockWithDetails[]>([]);
  const [housing, setHousing] = useState<Housing[]>([]);
  const [unassignedBirds, setUnassignedBirds] = useState<FarmBird[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [form, setForm] = useState({ name: '', purpose: '', housing_id: '', notes: '' });
  const [selectedBirds, setSelectedBirds] = useState<string[]>([]);

  const fetchFlocks = async () => {
    if (!currentFarm) return;
    
    // Fetch flocks with housing join
    const { data: flocksData } = await supabase
      .from('flocks')
      .select(`
        id,
        name,
        purpose,
        notes,
        housing_id,
        housing (name, type)
      `)
      .eq('farm_id', currentFarm.id)
      .order('name');

    // Fetch bird counts for each flock
    const flocksWithCounts: FlockWithDetails[] = [];
    for (const flock of flocksData || []) {
      const { count } = await supabase
        .from('farm_birds')
        .select('id', { count: 'exact', head: true })
        .eq('flock_id', flock.id);
      
      flocksWithCounts.push({
        ...flock,
        housing: flock.housing as { name: string; type: string } | null,
        bird_count: count || 0,
      });
    }
    
    setFlocks(flocksWithCounts);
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
                  <Input
                    value={form.purpose}
                    onChange={(e) => setForm({ ...form, purpose: e.target.value })}
                    placeholder="e.g., Egg Production, Breeding"
                  />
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
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {flocks.map((f) => (
              <Card key={f.id} className="shadow-warm">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="font-heading">{f.name}</CardTitle>
                  <Button variant="ghost" size="icon" onClick={() => handleDelete(f.id)}>
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </CardHeader>
                <CardContent className="space-y-2">
                  {f.purpose && (
                    <p className="text-sm text-muted-foreground">{f.purpose}</p>
                  )}
                  <div className="flex items-center gap-4 text-sm">
                    <div className="flex items-center gap-1 text-muted-foreground">
                      <Bird className="h-4 w-4" />
                      <span>{f.bird_count} bird{f.bird_count !== 1 ? 's' : ''}</span>
                    </div>
                    {f.housing && (
                      <div className="flex items-center gap-1 text-muted-foreground">
                        <Building2 className="h-4 w-4" />
                        <span>{f.housing.name}</span>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
