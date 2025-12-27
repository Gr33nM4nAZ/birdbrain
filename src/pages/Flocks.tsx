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
import { useToast } from '@/hooks/use-toast';
import { Plus, Users, Trash2 } from 'lucide-react';

export default function Flocks() {
  const { currentFarm } = useFarm();
  const { user } = useAuth();
  const { toast } = useToast();
  const [flocks, setFlocks] = useState<any[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [form, setForm] = useState({ name: '', purpose: '', primary_species_group: '', notes: '' });

  const fetchFlocks = async () => {
    if (!currentFarm) return;
    const { data } = await supabase.from('flocks').select('*').eq('farm_id', currentFarm.id).order('name');
    setFlocks(data || []);
  };

  useEffect(() => { fetchFlocks(); }, [currentFarm]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentFarm || !user) return;
    const { error } = await supabase.from('flocks').insert({ ...form, farm_id: currentFarm.id, created_by_user_id: user.id });
    if (error) toast({ variant: 'destructive', title: 'Error', description: error.message });
    else { toast({ title: 'Flock created' }); setIsOpen(false); setForm({ name: '', purpose: '', primary_species_group: '', notes: '' }); fetchFlocks(); }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this flock?')) return;
    await supabase.from('flocks').delete().eq('id', id);
    fetchFlocks();
  };

  return (
    <AppLayout>
      <div className="space-y-6 animate-fade-in">
        <div className="flex items-center justify-between">
          <div><h1 className="text-3xl font-heading font-bold">Flocks</h1><p className="text-muted-foreground">Organize birds into groups</p></div>
          <Dialog open={isOpen} onOpenChange={setIsOpen}>
            <DialogTrigger asChild><Button><Plus className="h-4 w-4 mr-2" />Create Flock</Button></DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Create Flock</DialogTitle></DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div><Label>Name *</Label><Input value={form.name} onChange={(e) => setForm({...form, name: e.target.value})} required /></div>
                <div><Label>Purpose</Label><Input value={form.purpose} onChange={(e) => setForm({...form, purpose: e.target.value})} placeholder="e.g., Layers, Breeders" /></div>
                <div><Label>Species Group</Label><Input value={form.primary_species_group} onChange={(e) => setForm({...form, primary_species_group: e.target.value})} placeholder="e.g., Chicken, Duck" /></div>
                <div><Label>Notes</Label><Textarea value={form.notes} onChange={(e) => setForm({...form, notes: e.target.value})} /></div>
                <Button type="submit" className="w-full">Create Flock</Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>
        {flocks.length === 0 ? (
          <Card><CardContent className="flex flex-col items-center py-12"><Users className="h-12 w-12 text-muted-foreground mb-4" /><p className="text-muted-foreground">No flocks yet</p></CardContent></Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {flocks.map((f) => (
              <Card key={f.id} className="shadow-warm">
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle className="font-heading">{f.name}</CardTitle>
                  <Button variant="ghost" size="icon" onClick={() => handleDelete(f.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                </CardHeader>
                <CardContent><p className="text-sm text-muted-foreground">{f.purpose || 'General flock'}</p>{f.primary_species_group && <p className="text-sm text-muted-foreground">Species: {f.primary_species_group}</p>}</CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
