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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { Plus, Egg, PlusCircle } from 'lucide-react';
import { EggIcon, EggRow } from '@/components/EggIcon';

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

export default function NestingBoxes() {
  const { currentFarm } = useFarm();
  const { user } = useAuth();
  const { toast } = useToast();
  const [boxes, setBoxes] = useState<any[]>([]);
  const [housing, setHousing] = useState<any[]>([]);
  const [cartons, setCartons] = useState<any[]>([]);
  const [eggs, setEggs] = useState<any[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isCollectOpen, setIsCollectOpen] = useState(false);
  const [selectedBox, setSelectedBox] = useState<any>(null);
  const [form, setForm] = useState({ name_or_number: '', housing_id: '', location_description: '' });
  const [collectForm, setCollectForm] = useState({ 
    shell_color: 'Brown', 
    egg_size: 'Large',
    carton_id: '', 
    new_carton_number: '',
    weight_g: '' 
  });

  const fetchData = async () => {
    if (!currentFarm) return;
    const [boxRes, housingRes, cartonRes, eggsRes] = await Promise.all([
      supabase.from('nesting_boxes').select('*, housing(name)').eq('farm_id', currentFarm.id),
      supabase.from('housing').select('id, name').eq('farm_id', currentFarm.id),
      supabase.from('cartons').select('*').eq('farm_id', currentFarm.id).eq('status', 'open').order('carton_number'),
      supabase.from('eggs').select('*').eq('farm_id', currentFarm.id).order('collected_at', { ascending: false })
    ]);
    setBoxes(boxRes.data || []);
    setHousing(housingRes.data || []);
    setCartons(cartonRes.data || []);
    setEggs(eggsRes.data || []);
  };

  useEffect(() => { fetchData(); }, [currentFarm]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentFarm) return;
    const { error } = await supabase.from('nesting_boxes').insert({ ...form, farm_id: currentFarm.id });
    if (error) toast({ variant: 'destructive', title: 'Error', description: error.message });
    else { toast({ title: 'Nesting box added' }); setIsOpen(false); setForm({ name_or_number: '', housing_id: '', location_description: '' }); fetchData(); }
  };

  const handleCollectEgg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentFarm || !selectedBox || !user) return;

    let cartonId = collectForm.carton_id;

    // Create new carton if needed
    if (collectForm.carton_id === 'new' && collectForm.new_carton_number) {
      const { data: newCarton, error: cartonError } = await supabase
        .from('cartons')
        .insert({ 
          farm_id: currentFarm.id, 
          carton_number: collectForm.new_carton_number,
          capacity_eggs: 12,
          status: 'open'
        })
        .select()
        .single();
      
      if (cartonError) {
        toast({ variant: 'destructive', title: 'Error creating carton', description: cartonError.message });
        return;
      }
      cartonId = newCarton.id;
    }

    if (!cartonId || cartonId === 'new') {
      toast({ variant: 'destructive', title: 'Error', description: 'Please select or create a carton' });
      return;
    }

    // Create collection log for this egg collection session
    const { data: collectionLog, error: logError } = await supabase
      .from('egg_collection_logs')
      .insert({
        farm_id: currentFarm.id,
        collected_by_user_id: user.id,
        total_eggs_collected: 1,
        related_housing_id: selectedBox.housing_id,
        related_nesting_box_id: selectedBox.id
      })
      .select()
      .single();

    if (logError) {
      console.error('Error creating collection log:', logError);
      // Continue anyway - collection log is optional for backwards compatibility
    }

    const { error } = await supabase.from('eggs').insert({
      farm_id: currentFarm.id,
      nesting_box_id: selectedBox.id,
      carton_id: cartonId,
      shell_color: collectForm.shell_color,
      egg_size: collectForm.egg_size,
      weight_g: collectForm.weight_g ? parseFloat(collectForm.weight_g) : null,
      laid_date: new Date().toISOString().split('T')[0],
      status: 'in_carton',
      collection_log_id: collectionLog?.id || null
    });

    if (error) toast({ variant: 'destructive', title: 'Error', description: error.message });
    else {
      toast({ title: 'Egg collected!' });
      setIsCollectOpen(false);
      setCollectForm({ shell_color: 'Brown', egg_size: 'Large', carton_id: '', new_carton_number: '', weight_g: '' });
      setSelectedBox(null);
      fetchData();
    }
  };

  const openCollectDialog = (box: any) => {
    setSelectedBox(box);
    setIsCollectOpen(true);
  };

  // Get eggs for a specific nesting box (today)
  const getBoxEggsToday = (boxId: string) => {
    const today = new Date().toISOString().split('T')[0];
    return eggs.filter(e => e.nesting_box_id === boxId && e.laid_date === today);
  };

  // Get recent egg colors for a box
  const getBoxRecentColors = (boxId: string) => {
    return eggs.filter(e => e.nesting_box_id === boxId).slice(0, 5).map(e => e.shell_color);
  };

  const SHELL_COLORS = ['White', 'Cream', 'Brown', 'Light Brown', 'Dark Brown', 'Blue', 'Blue-Green', 'Green', 'Olive', 'Pink-Tinted', 'Speckled'];
  const EGG_SIZES = ['Small', 'Medium', 'Large', 'Extra Large', 'Jumbo'];

  return (
    <AppLayout>
      <div className="space-y-6 animate-fade-in">
        <div className="flex items-center justify-between">
          <div><h1 className="text-3xl font-heading font-bold">Nesting Boxes</h1><p className="text-muted-foreground">Track nesting boxes and collect eggs</p></div>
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

        {/* Collect Egg Dialog */}
        <Dialog open={isCollectOpen} onOpenChange={setIsCollectOpen}>
          <DialogContent>
            <DialogHeader><DialogTitle>Collect Egg from {selectedBox?.name_or_number}</DialogTitle></DialogHeader>
            <form onSubmit={handleCollectEgg} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Shell Color *</Label>
                  <Select value={collectForm.shell_color} onValueChange={(v) => setCollectForm({...collectForm, shell_color: v})}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {SHELL_COLORS.map(c => (
                        <SelectItem key={c} value={c}>
                          <div className="flex items-center gap-2">
                            <EggIcon color={c} size="sm" />
                            {c}
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Egg Size</Label>
                  <Select value={collectForm.egg_size} onValueChange={(v) => setCollectForm({...collectForm, egg_size: v})}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {EGG_SIZES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <Label>Place in Carton *</Label>
                <Select 
                  value={collectForm.carton_id} 
                  onValueChange={(v) => {
                    if (v === 'new') {
                      const nextNumber = generateNextCartonNumber(cartons);
                      setCollectForm({...collectForm, carton_id: v, new_carton_number: nextNumber});
                    } else {
                      setCollectForm({...collectForm, carton_id: v, new_carton_number: ''});
                    }
                  }}
                >
                  <SelectTrigger><SelectValue placeholder="Select carton" /></SelectTrigger>
                  <SelectContent>
                    {cartons.map(c => {
                      const eggCount = eggs.filter(e => e.carton_id === c.id).length;
                      return (
                        <SelectItem key={c.id} value={c.id}>
                          {c.carton_number} ({eggCount}/{c.capacity_eggs})
                        </SelectItem>
                      );
                    })}
                    <SelectItem value="new">
                      <div className="flex items-center gap-2 text-primary">
                        <PlusCircle className="h-4 w-4" />
                        Create New Carton
                      </div>
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {collectForm.carton_id === 'new' && (
                <div>
                  <Label>New Carton Number</Label>
                  <Input 
                    value={collectForm.new_carton_number} 
                    readOnly
                    className="bg-muted"
                  />
                </div>
              )}

              <div>
                <Label>Weight (grams)</Label>
                <Input 
                  type="number" 
                  step="0.1"
                  value={collectForm.weight_g} 
                  onChange={(e) => setCollectForm({...collectForm, weight_g: e.target.value})}
                  placeholder="Optional"
                />
              </div>

              <Button type="submit" className="w-full">
                <Egg className="h-4 w-4 mr-2" />
                Collect Egg
              </Button>
            </form>
          </DialogContent>
        </Dialog>

        {boxes.length === 0 ? (
          <Card><CardContent className="flex flex-col items-center py-12"><Egg className="h-12 w-12 text-muted-foreground mb-4" /><p className="text-muted-foreground">No nesting boxes yet</p></CardContent></Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {boxes.map((b) => {
              const todayEggs = getBoxEggsToday(b.id);
              const recentColors = getBoxRecentColors(b.id);
              
              return (
                <Card key={b.id} className="shadow-warm hover:shadow-warm-lg transition-shadow">
                  <CardContent className="pt-6 space-y-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className="font-heading font-semibold">{b.name_or_number}</h3>
                        <p className="text-sm text-muted-foreground">{b.housing?.name}</p>
                      </div>
                      {todayEggs.length > 0 && (
                        <span className="bg-primary/10 text-primary text-xs font-medium px-2 py-1 rounded-full">
                          {todayEggs.length} today
                        </span>
                      )}
                    </div>

                    {recentColors.length > 0 && (
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-muted-foreground">Recent:</span>
                        <EggRow colors={recentColors} size="sm" />
                      </div>
                    )}

                    <Button 
                      size="sm" 
                      variant="outline" 
                      className="w-full"
                      onClick={() => openCollectDialog(b)}
                    >
                      <Egg className="h-4 w-4 mr-2" />
                      Collect Egg
                    </Button>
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
