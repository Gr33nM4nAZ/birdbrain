import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useFarm } from '@/hooks/useFarm';
import { AppLayout } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { Plus, Box, Trash2 } from 'lucide-react';

export default function Cartons() {
  const { currentFarm } = useFarm();
  const { toast } = useToast();
  const [cartons, setCartons] = useState<any[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [form, setForm] = useState({ carton_number: '', capacity_eggs: '12', location_description: '' });

  const fetchCartons = async () => {
    if (!currentFarm) return;
    const { data } = await supabase.from('cartons').select('*').eq('farm_id', currentFarm.id).order('carton_number');
    setCartons(data || []);
  };

  useEffect(() => { fetchCartons(); }, [currentFarm]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentFarm) return;
    const { error } = await supabase.from('cartons').insert({ ...form, capacity_eggs: parseInt(form.capacity_eggs), farm_id: currentFarm.id });
    if (error) toast({ variant: 'destructive', title: 'Error', description: error.message });
    else { toast({ title: 'Carton added' }); setIsOpen(false); setForm({ carton_number: '', capacity_eggs: '12', location_description: '' }); fetchCartons(); }
  };

  return (
    <AppLayout>
      <div className="space-y-6 animate-fade-in">
        <div className="flex items-center justify-between">
          <div><h1 className="text-3xl font-heading font-bold">Cartons</h1><p className="text-muted-foreground">Track egg cartons</p></div>
          <Dialog open={isOpen} onOpenChange={setIsOpen}>
            <DialogTrigger asChild><Button><Plus className="h-4 w-4 mr-2" />Add Carton</Button></DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Add Carton</DialogTitle></DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div><Label>Carton Number *</Label><Input value={form.carton_number} onChange={(e) => setForm({...form, carton_number: e.target.value})} required /></div>
                <div><Label>Capacity (eggs) *</Label><Input type="number" value={form.capacity_eggs} onChange={(e) => setForm({...form, capacity_eggs: e.target.value})} required /></div>
                <div><Label>Location</Label><Input value={form.location_description} onChange={(e) => setForm({...form, location_description: e.target.value})} /></div>
                <Button type="submit" className="w-full">Add Carton</Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>
        {cartons.length === 0 ? (
          <Card><CardContent className="flex flex-col items-center py-12"><Box className="h-12 w-12 text-muted-foreground mb-4" /><p className="text-muted-foreground">No cartons yet</p></CardContent></Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {cartons.map((c) => (
              <Card key={c.id} className="shadow-warm">
                <CardContent className="pt-6">
                  <div className="flex justify-between items-start">
                    <h3 className="font-heading font-semibold">{c.carton_number}</h3>
                    <Badge variant={c.status === 'open' ? 'default' : 'secondary'}>{c.status}</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">Capacity: {c.capacity_eggs} eggs</p>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
