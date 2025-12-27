import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useFarm } from '@/hooks/useFarm';
import { AppLayout } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { Plus, Egg, Trash2, Box } from 'lucide-react';

export default function NestingBoxes() {
  const { currentFarm } = useFarm();
  const { toast } = useToast();
  const [boxes, setBoxes] = useState<any[]>([]);
  const [housing, setHousing] = useState<any[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [form, setForm] = useState({ name_or_number: '', housing_id: '', location_description: '' });

  const fetchData = async () => {
    if (!currentFarm) return;
    const [boxRes, housingRes] = await Promise.all([
      supabase.from('nesting_boxes').select('*, housing(name)').eq('farm_id', currentFarm.id),
      supabase.from('housing').select('id, name').eq('farm_id', currentFarm.id)
    ]);
    setBoxes(boxRes.data || []);
    setHousing(housingRes.data || []);
  };

  useEffect(() => { fetchData(); }, [currentFarm]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentFarm) return;
    const { error } = await supabase.from('nesting_boxes').insert({ ...form, farm_id: currentFarm.id });
    if (error) toast({ variant: 'destructive', title: 'Error', description: error.message });
    else { toast({ title: 'Nesting box added' }); setIsOpen(false); setForm({ name_or_number: '', housing_id: '', location_description: '' }); fetchData(); }
  };

  return (
    <AppLayout>
      <div className="space-y-6 animate-fade-in">
        <div className="flex items-center justify-between">
          <div><h1 className="text-3xl font-heading font-bold">Nesting Boxes</h1><p className="text-muted-foreground">Track nesting boxes in your housing</p></div>
          <Dialog open={isOpen} onOpenChange={setIsOpen}>
            <DialogTrigger asChild><Button><Plus className="h-4 w-4 mr-2" />Add Box</Button></DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Add Nesting Box</DialogTitle></DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div><Label>Box Number/Name *</Label><Input value={form.name_or_number} onChange={(e) => setForm({...form, name_or_number: e.target.value})} required /></div>
                <div><Label>Housing *</Label>
                  <Select value={form.housing_id} onValueChange={(v) => setForm({...form, housing_id: v})}>
                    <SelectTrigger><SelectValue placeholder="Select housing" /></SelectTrigger>
                    <SelectContent>{housing.map(h => <SelectItem key={h.id} value={h.id}>{h.name}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div><Label>Location</Label><Input value={form.location_description} onChange={(e) => setForm({...form, location_description: e.target.value})} /></div>
                <Button type="submit" className="w-full">Add Box</Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>
        {boxes.length === 0 ? (
          <Card><CardContent className="flex flex-col items-center py-12"><Egg className="h-12 w-12 text-muted-foreground mb-4" /><p className="text-muted-foreground">No nesting boxes yet</p></CardContent></Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {boxes.map((b) => (
              <Card key={b.id} className="shadow-warm">
                <CardContent className="pt-6">
                  <h3 className="font-heading font-semibold">{b.name_or_number}</h3>
                  <p className="text-sm text-muted-foreground">{b.housing?.name}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
