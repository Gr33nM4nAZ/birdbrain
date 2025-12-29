import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useFarm } from '@/hooks/useFarm';
import { AppLayout } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { useToast } from '@/hooks/use-toast';
import { Plus, Box } from 'lucide-react';
import { EggIcon } from '@/components/EggIcon';

// Generate the next carton number (CRT-001, CRT-002, etc.)
const generateNextCartonNumber = (existingCartons: any[]) => {
  if (existingCartons.length === 0) return 'CRT-001';
  
  const numbers = existingCartons
    .map(c => {
      const match = c.carton_number?.match(/CRT-(\d+)/);
      return match ? parseInt(match[1], 10) : 0;
    })
    .filter(n => !isNaN(n));
  
  const maxNumber = numbers.length > 0 ? Math.max(...numbers) : 0;
  return `CRT-${String(maxNumber + 1).padStart(3, '0')}`;
};

export default function Cartons() {
  const { currentFarm } = useFarm();
  const { toast } = useToast();
  const [cartons, setCartons] = useState<any[]>([]);
  const [eggs, setEggs] = useState<any[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [form, setForm] = useState({ carton_number: '', capacity_eggs: '12', location_description: '' });

  const fetchData = async () => {
    if (!currentFarm) return;
    const [cartonRes, eggsRes] = await Promise.all([
      supabase.from('cartons').select('*').eq('farm_id', currentFarm.id).order('carton_number'),
      supabase.from('eggs').select('*').eq('farm_id', currentFarm.id).eq('status', 'in_carton')
    ]);
    setCartons(cartonRes.data || []);
    setEggs(eggsRes.data || []);
  };

  useEffect(() => { fetchData(); }, [currentFarm]);

  const handleOpenDialog = (open: boolean) => {
    setIsOpen(open);
    if (open) {
      const nextNumber = generateNextCartonNumber(cartons);
      setForm({ carton_number: nextNumber, capacity_eggs: '12', location_description: '' });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentFarm) return;
    const { error } = await supabase.from('cartons').insert({ ...form, capacity_eggs: parseInt(form.capacity_eggs), farm_id: currentFarm.id });
    if (error) toast({ variant: 'destructive', title: 'Error', description: error.message });
    else { toast({ title: 'Carton added' }); setIsOpen(false); fetchData(); }
  };

  // Get eggs for a specific carton
  const getCartonEggs = (cartonId: string) => {
    return eggs.filter(e => e.carton_id === cartonId);
  };

  const getStatusVariant = (status: string, fillPercent: number) => {
    if (status === 'closed') return 'secondary';
    if (fillPercent >= 100) return 'default';
    if (fillPercent >= 50) return 'outline';
    return 'outline';
  };

  const getStatusLabel = (status: string, fillPercent: number) => {
    if (status === 'closed') return 'Closed';
    if (fillPercent >= 100) return 'Full';
    return 'Open';
  };

  return (
    <AppLayout>
      <div className="space-y-6 animate-fade-in">
        <div className="flex items-center justify-between">
          <div><h1 className="text-3xl font-heading font-bold">Cartons</h1><p className="text-muted-foreground">Track egg cartons and inventory</p></div>
          <Dialog open={isOpen} onOpenChange={handleOpenDialog}>
            <DialogTrigger asChild><Button><Plus className="h-4 w-4 mr-2" />Add Carton</Button></DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Add Carton</DialogTitle></DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div><Label>Carton Number</Label><Input value={form.carton_number} readOnly className="bg-muted" /></div>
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
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {cartons.map((c) => {
              const cartonEggs = getCartonEggs(c.id);
              const fillPercent = (cartonEggs.length / c.capacity_eggs) * 100;
              
              return (
                <Card key={c.id} className="shadow-warm hover:shadow-warm-lg transition-shadow">
                  <CardContent className="pt-6 space-y-4">
                    <div className="flex justify-between items-start">
                      <div>
                        <h3 className="font-heading font-semibold text-lg">{c.carton_number}</h3>
                        {c.location_description && (
                          <p className="text-sm text-muted-foreground">{c.location_description}</p>
                        )}
                      </div>
                      <Badge variant={getStatusVariant(c.status, fillPercent)}>
                        {getStatusLabel(c.status, fillPercent)}
                      </Badge>
                    </div>

                    {/* Egg grid visualization */}
                    <div className="bg-muted/50 rounded-lg p-3">
                      <div className="grid grid-cols-6 gap-1 mb-2">
                        {Array.from({ length: c.capacity_eggs }).map((_, i) => {
                          const egg = cartonEggs[i];
                          return (
                            <div 
                              key={i} 
                              className="aspect-square flex items-center justify-center rounded bg-background/50"
                            >
                              {egg ? (
                                <EggIcon color={egg.shell_color} size="sm" />
                              ) : (
                                <div className="w-3 h-4 rounded-full border border-dashed border-muted-foreground/30" />
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Fill progress */}
                    <div className="space-y-1">
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Fill level</span>
                        <span className="font-medium">{cartonEggs.length}/{c.capacity_eggs}</span>
                      </div>
                      <Progress value={fillPercent} className="h-2" />
                    </div>

                    {/* Egg color summary */}
                    {cartonEggs.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {Object.entries(
                          cartonEggs.reduce((acc: Record<string, number>, egg) => {
                            acc[egg.shell_color] = (acc[egg.shell_color] || 0) + 1;
                            return acc;
                          }, {})
                        ).map(([color, count]) => (
                          <span key={color} className="inline-flex items-center gap-1 text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
                            <EggIcon color={color} size="sm" />
                            {String(count)}
                          </span>
                        ))}
                      </div>
                    )}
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
