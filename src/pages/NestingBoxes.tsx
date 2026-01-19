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
import { Plus, Egg, Camera } from 'lucide-react';
import { EggRow } from '@/components/EggIcon';
import { EggCollectionDialog } from '@/components/EggCollectionDialog';
import { AssetPhotoUpload, AssetPhoto } from '@/components/AssetPhotoUpload';

interface NestingBoxWithMedia {
  id: string;
  name_or_number: string;
  housing_id: string;
  location_description: string | null;
  housing?: { name: string } | null;
  photo?: { id: string; storage_url: string } | null;
}

export default function NestingBoxes() {
  const { currentFarm } = useFarm();
  const { user } = useAuth();
  const { toast } = useToast();
  const [boxes, setBoxes] = useState<NestingBoxWithMedia[]>([]);
  const [housing, setHousing] = useState<any[]>([]);
  const [cartons, setCartons] = useState<any[]>([]);
  const [eggs, setEggs] = useState<any[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isCollectOpen, setIsCollectOpen] = useState(false);
  const [selectedBox, setSelectedBox] = useState<any>(null);
  const [form, setForm] = useState({ name_or_number: '', housing_id: '', location_description: '' });
  const [pendingPhoto, setPendingPhoto] = useState<AssetPhoto | null>(null);

  const fetchData = async () => {
    if (!currentFarm) return;
    const [boxRes, housingRes, cartonRes, eggsRes, mediaRes] = await Promise.all([
      supabase.from('nesting_boxes').select('*, housing(name)').eq('farm_id', currentFarm.id),
      supabase.from('housing').select('id, name').eq('farm_id', currentFarm.id),
      supabase.from('cartons').select('*').eq('farm_id', currentFarm.id).eq('status', 'open').order('carton_number'),
      supabase.from('eggs').select('*').eq('farm_id', currentFarm.id).order('collected_at', { ascending: false }),
      supabase.from('nesting_box_media').select('*').eq('farm_id', currentFarm.id).eq('is_primary', true)
    ]);
    
    // Map photos to boxes
    const boxesWithPhotos = (boxRes.data || []).map(box => ({
      ...box,
      photo: mediaRes.data?.find(m => m.nesting_box_id === box.id) || null
    }));
    
    setBoxes(boxesWithPhotos);
    setHousing(housingRes.data || []);
    setCartons(cartonRes.data || []);
    setEggs(eggsRes.data || []);
  };

  useEffect(() => { fetchData(); }, [currentFarm]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentFarm || !user) return;
    
    // Create the nesting box
    const { data: newBox, error } = await supabase
      .from('nesting_boxes')
      .insert({ ...form, farm_id: currentFarm.id })
      .select()
      .single();
      
    if (error) {
      toast({ variant: 'destructive', title: 'Error', description: error.message });
      return;
    }
    
    // If there's a pending photo, save it to nesting_box_media
    if (pendingPhoto && !pendingPhoto.isUploading && newBox) {
      await supabase.from('nesting_box_media').insert({
        nesting_box_id: newBox.id,
        farm_id: currentFarm.id,
        uploaded_by_user_id: user.id,
        storage_url: pendingPhoto.url,
        is_primary: true
      });
    }
    
    toast({ title: 'Nesting box added' }); 
    setIsOpen(false); 
    setForm({ name_or_number: '', housing_id: '', location_description: '' });
    setPendingPhoto(null);
    fetchData();
  };

  const openCollectDialog = (box: any) => {
    setSelectedBox(box);
    setIsCollectOpen(true);
  };

  const getBoxEggsToday = (boxId: string) => {
    const today = new Date().toISOString().split('T')[0];
    return eggs.filter(e => e.nesting_box_id === boxId && e.laid_date === today);
  };

  const getBoxRecentColors = (boxId: string) => {
    return eggs.filter(e => e.nesting_box_id === boxId).slice(0, 5).map(e => e.shell_color);
  };

  return (
    <AppLayout>
      <div className="space-y-6 animate-fade-in">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-heading font-bold">Nesting Boxes</h1>
            <p className="text-muted-foreground">Track nesting boxes and collect eggs</p>
          </div>
          <Dialog open={isOpen} onOpenChange={(open) => {
            setIsOpen(open);
            if (!open) {
              setForm({ name_or_number: '', housing_id: '', location_description: '' });
              setPendingPhoto(null);
            }
          }}>
            <DialogTrigger asChild>
              <Button><Plus className="h-4 w-4 mr-2" />Add Box</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Add Nesting Box</DialogTitle></DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <Label>Box Number/Name *</Label>
                  <Input value={form.name_or_number} onChange={(e) => setForm({...form, name_or_number: e.target.value})} required />
                </div>
                <div>
                  <Label>Housing *</Label>
                  <Select value={form.housing_id} onValueChange={(v) => setForm({...form, housing_id: v})}>
                    <SelectTrigger><SelectValue placeholder="Select housing" /></SelectTrigger>
                    <SelectContent>
                      {housing.map(h => <SelectItem key={h.id} value={h.id}>{h.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Location</Label>
                  <Input value={form.location_description} onChange={(e) => setForm({...form, location_description: e.target.value})} />
                </div>
                <div>
                  <Label>Photo</Label>
                  {currentFarm && (
                    <AssetPhotoUpload
                      assetType="nesting_box"
                      farmId={currentFarm.id}
                      photo={pendingPhoto}
                      onPhotoChange={setPendingPhoto}
                    />
                  )}
                </div>
                <Button type="submit" className="w-full" disabled={pendingPhoto?.isUploading}>
                  Add Box
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {/* Egg Collection Dialog */}
        {currentFarm && (
          <EggCollectionDialog
            open={isCollectOpen}
            onOpenChange={setIsCollectOpen}
            selectedBox={selectedBox}
            farmId={currentFarm.id}
            cartons={cartons}
            onSuccess={fetchData}
          />
        )}

        {boxes.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center py-12">
              <Egg className="h-12 w-12 text-muted-foreground mb-4" />
              <p className="text-muted-foreground">No nesting boxes yet</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {boxes.map((b) => {
              const todayEggs = getBoxEggsToday(b.id);
              const recentColors = getBoxRecentColors(b.id);
              
              return (
                <Card key={b.id} className="shadow-warm hover:shadow-warm-lg transition-shadow overflow-hidden">
                  {/* Photo section */}
                  {b.photo ? (
                    <div className="aspect-video w-full overflow-hidden bg-muted">
                      <img 
                        src={b.photo.storage_url} 
                        alt={b.name_or_number}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ) : (
                    <div className="aspect-video w-full bg-muted flex items-center justify-center">
                      <Camera className="h-8 w-8 text-muted-foreground/50" />
                    </div>
                  )}
                  
                  <CardContent className="pt-4 space-y-3">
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
