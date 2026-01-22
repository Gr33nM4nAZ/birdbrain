import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useFarm } from '@/hooks/useFarm';
import { useAuth } from '@/hooks/useAuth';
import { useSubscription } from '@/hooks/useSubscription';
import { AppLayout } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { Plus, Building2, Trash2, Lock } from 'lucide-react';
import { UpgradePrompt, LimitIndicator } from '@/components/UpgradePrompt';
import { UpgradeComingSoonDialog } from '@/components/UpgradeComingSoonDialog';

export default function Housing() {
  const { currentFarm } = useFarm();
  const { user } = useAuth();
  const { toast } = useToast();
  const { canAddMoreHousing, plan } = useSubscription();
  const [housing, setHousing] = useState<any[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [upgradeDialogOpen, setUpgradeDialogOpen] = useState(false);
  const [form, setForm] = useState({ name: '', type: 'coop', location_description: '', capacity_notes: '', notes: '' });

  const canAddHousing = canAddMoreHousing(housing.length);

  const fetchHousing = async () => {
    if (!currentFarm) return;
    const { data } = await supabase.from('housing').select('*').eq('farm_id', currentFarm.id).order('name');
    setHousing(data || []);
  };

  useEffect(() => { fetchHousing(); }, [currentFarm]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentFarm || !user) return;
    const { error } = await supabase.from('housing').insert({ ...form, farm_id: currentFarm.id, created_by_user_id: user.id });
    if (error) toast({ variant: 'destructive', title: 'Error', description: error.message });
    else { toast({ title: 'Housing added' }); setIsOpen(false); setForm({ name: '', type: 'coop', location_description: '', capacity_notes: '', notes: '' }); fetchHousing(); }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this housing?')) return;
    await supabase.from('housing').delete().eq('id', id);
    fetchHousing();
  };

  return (
    <AppLayout>
      <div className="space-y-6 animate-fade-in">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <h1 className="text-3xl font-heading font-bold">Housing</h1>
            <p className="text-muted-foreground">Manage coops, pens, and enclosures</p>
          </div>
          <div className="flex items-center gap-4">
            {plan?.max_housing && (
              <LimitIndicator 
                current={housing.length} 
                max={plan.max_housing} 
                label="Buildings"
                className="hidden sm:block min-w-[120px]"
              />
            )}
            {canAddHousing ? (
              <Dialog open={isOpen} onOpenChange={setIsOpen}>
                <DialogTrigger asChild>
                  <Button>
                    <Plus className="h-4 w-4 mr-2" />Add Housing
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader><DialogTitle>Add Housing</DialogTitle></DialogHeader>
                  <form onSubmit={handleSubmit} className="space-y-4">
                    <div><Label>Name *</Label><Input value={form.name} onChange={(e) => setForm({...form, name: e.target.value})} required /></div>
                    <div><Label>Type *</Label>
                      <Select value={form.type} onValueChange={(v) => setForm({...form, type: v})}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent><SelectItem value="coop">Coop</SelectItem><SelectItem value="pen">Pen</SelectItem><SelectItem value="barn">Barn</SelectItem><SelectItem value="run">Run</SelectItem><SelectItem value="other">Other</SelectItem></SelectContent>
                      </Select>
                    </div>
                    <div><Label>Location</Label><Input value={form.location_description} onChange={(e) => setForm({...form, location_description: e.target.value})} /></div>
                    <div><Label>Capacity Notes</Label><Textarea value={form.capacity_notes} onChange={(e) => setForm({...form, capacity_notes: e.target.value})} /></div>
                    <Button type="submit" className="w-full">Add Housing</Button>
                  </form>
                </DialogContent>
              </Dialog>
            ) : (
              <Button variant="outline" onClick={() => setUpgradeDialogOpen(true)}>
                <Lock className="h-4 w-4 mr-2" />Limit Reached
              </Button>
            )}
          </div>
        </div>

        {!canAddHousing && (
          <UpgradePrompt 
            type="limit"
            currentCount={housing.length}
            maxCount={plan?.max_housing || 0}
            title="Housing Limit Reached"
            description="Upgrade your plan to add more housing structures."
          />
        )}

        {housing.length === 0 ? (
          <Card><CardContent className="flex flex-col items-center py-12"><Building2 className="h-12 w-12 text-muted-foreground mb-4" /><p className="text-muted-foreground">No housing yet</p></CardContent></Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {housing.map((h) => (
              <Card key={h.id} className="shadow-warm">
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle className="font-heading">{h.name}</CardTitle>
                  <Button variant="ghost" size="icon" onClick={() => handleDelete(h.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                </CardHeader>
                <CardContent><p className="text-sm text-muted-foreground">Type: {h.type}</p>{h.location_description && <p className="text-sm text-muted-foreground">Location: {h.location_description}</p>}</CardContent>
              </Card>
            ))}
          </div>
        )}

        <UpgradeComingSoonDialog
          open={upgradeDialogOpen}
          onOpenChange={setUpgradeDialogOpen}
          featureName="More Housing"
        />
      </div>
    </AppLayout>
  );
}
