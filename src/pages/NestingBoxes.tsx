import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useFarm } from '@/hooks/useFarm';
import { useAuth } from '@/hooks/useAuth';
import { useNestingBoxAssignments } from '@/hooks/useNestingBoxAssignments';
import { getOrCreateEggCollectionDuty, createNestingBoxDutyInstance } from '@/lib/dutyHelpers';
import { AppLayout } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { Plus, Egg, Camera, Loader2, QrCode, UserCheck } from 'lucide-react';
import { EggRow } from '@/components/EggIcon';
import { AssetPhotoUpload, AssetPhoto } from '@/components/AssetPhotoUpload';
import { GenerateQRDialog } from '@/components/qr/GenerateQRDialog';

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
  const navigate = useNavigate();
  const { getAssignmentForBox, upsertAssignment } = useNestingBoxAssignments();

  const [boxes, setBoxes] = useState<NestingBoxWithMedia[]>([]);
  const [housing, setHousing] = useState<any[]>([]);
  const [eggs, setEggs] = useState<any[]>([]);
  const [teamMembers, setTeamMembers] = useState<any[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [form, setForm] = useState({ name_or_number: '', housing_id: '', location_description: '' });
  const [pendingPhoto, setPendingPhoto] = useState<AssetPhoto | null>(null);
  const [uploadingBoxId, setUploadingBoxId] = useState<string | null>(null);
  const [creatingDutyForBox, setCreatingDutyForBox] = useState<string | null>(null);
  const [qrDialogOpen, setQrDialogOpen] = useState(false);
  const [qrBoxId, setQrBoxId] = useState<string | null>(null);
  const [qrBoxLabel, setQrBoxLabel] = useState<string>('');

  const MAX_IMAGE_DIMENSION = 1200;
  const MAX_FILE_SIZE = 2 * 1024 * 1024;

  const optimizeImage = async (file: File): Promise<File> => {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > MAX_IMAGE_DIMENSION || height > MAX_IMAGE_DIMENSION) {
          if (width > height) {
            height = (height / width) * MAX_IMAGE_DIMENSION;
            width = MAX_IMAGE_DIMENSION;
          } else {
            width = (width / height) * MAX_IMAGE_DIMENSION;
            height = MAX_IMAGE_DIMENSION;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d')!;
        ctx.drawImage(img, 0, 0, width, height);
        
        let quality = 0.85;
        const tryCompress = () => {
          canvas.toBlob((blob) => {
            if (blob && (blob.size <= MAX_FILE_SIZE || quality <= 0.3)) {
              resolve(new File([blob], 'photo.jpg', { type: 'image/jpeg' }));
            } else {
              quality -= 0.1;
              tryCompress();
            }
          }, 'image/jpeg', quality);
        };
        tryCompress();
      };
      img.src = URL.createObjectURL(file);
    });
  };

  const handleCardPhotoUpload = async (boxId: string, file: File) => {
    if (!currentFarm || !user) return;
    setUploadingBoxId(boxId);
    
    try {
      const optimizedFile = await optimizeImage(file);
      const fileName = `nesting_box/${currentFarm.id}/${crypto.randomUUID()}.jpg`;
      
      const { error: uploadError } = await supabase.storage.from('asset-photos').upload(fileName, optimizedFile);
      if (uploadError) throw uploadError;
      
      const { data: { publicUrl } } = supabase.storage.from('asset-photos').getPublicUrl(fileName);
      
      const existingBox = boxes.find(b => b.id === boxId);
      if (existingBox?.photo) {
        await supabase.from('nesting_box_media').delete().eq('id', existingBox.photo.id);
      }
      
      await supabase.from('nesting_box_media').insert({
        nesting_box_id: boxId,
        farm_id: currentFarm.id,
        uploaded_by_user_id: user.id,
        storage_url: publicUrl,
        is_primary: true
      });
      
      toast({ title: 'Photo uploaded' });
      fetchData();
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Upload failed', description: error.message });
    } finally {
      setUploadingBoxId(null);
    }
  };

  const fetchData = async () => {
    if (!currentFarm) return;
    const [boxRes, housingRes, eggsRes, mediaRes, teamRes] = await Promise.all([
      supabase.from('nesting_boxes').select('*, housing(name)').eq('farm_id', currentFarm.id),
      supabase.from('housing').select('id, name').eq('farm_id', currentFarm.id),
      supabase.from('eggs').select('*').eq('farm_id', currentFarm.id).order('collected_at', { ascending: false }),
      supabase.from('nesting_box_media').select('*').eq('farm_id', currentFarm.id).eq('is_primary', true),
      supabase.from('farm_users').select('user_id, role, profiles:profiles!farm_users_user_id_profiles_fkey(full_name)').eq('farm_id', currentFarm.id).eq('is_active', true),
    ]);
    
    const boxesWithPhotos = (boxRes.data || []).map(box => ({
      ...box,
      photo: mediaRes.data?.find(m => m.nesting_box_id === box.id) || null
    }));
    
    setBoxes(boxesWithPhotos);
    setHousing(housingRes.data || []);
    setEggs(eggsRes.data || []);
    setTeamMembers(teamRes.data || []);
  };

  useEffect(() => { fetchData(); }, [currentFarm]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentFarm || !user) return;
    
    const { data: newBox, error } = await supabase
      .from('nesting_boxes')
      .insert({ ...form, farm_id: currentFarm.id })
      .select()
      .single();
      
    if (error) {
      toast({ variant: 'destructive', title: 'Error', description: error.message });
      return;
    }
    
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

  const handleCollect = async (box: NestingBoxWithMedia) => {
    if (!currentFarm || !user) return;
    setCreatingDutyForBox(box.id);

    try {
      const dutyId = await getOrCreateEggCollectionDuty(currentFarm.id);
      if (!dutyId) {
        toast({ variant: 'destructive', title: 'Error', description: 'Could not find or create egg collection duty' });
        return;
      }

      const instanceId = await createNestingBoxDutyInstance(
        currentFarm.id, dutyId, box.housing_id, box.id, user.id
      );

      if (!instanceId) {
        toast({ variant: 'destructive', title: 'Error', description: 'Could not create duty instance' });
        return;
      }

      navigate(`/duties/${instanceId}`);
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Error', description: error.message });
    } finally {
      setCreatingDutyForBox(null);
    }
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
              const assignedUserId = getAssignmentForBox(b.id);
              const assignedMember = teamMembers.find(m => m.user_id === assignedUserId);
              const assignedName = assignedMember?.profiles?.full_name;
              
              return (
                <Card key={b.id} className="shadow-warm hover:shadow-warm-lg transition-shadow overflow-hidden">
                  {/* Photo section */}
                  {b.photo ? (
                    <label 
                      htmlFor={`box-photo-${b.id}`}
                      className="aspect-video w-full overflow-hidden bg-muted relative group cursor-pointer block"
                    >
                      <input
                        id={`box-photo-${b.id}`}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          if (e.target.files?.[0]) {
                            handleCardPhotoUpload(b.id, e.target.files[0]);
                            e.target.value = '';
                          }
                        }}
                      />
                      <img 
                        src={b.photo.storage_url} 
                        alt={b.name_or_number}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <Camera className="h-6 w-6 text-white" />
                      </div>
                      {uploadingBoxId === b.id && (
                        <div className="absolute inset-0 bg-background/80 flex items-center justify-center">
                          <Loader2 className="h-8 w-8 animate-spin text-primary" />
                        </div>
                      )}
                    </label>
                  ) : (
                    <label 
                      htmlFor={`box-photo-${b.id}`}
                      className="aspect-video w-full bg-muted flex items-center justify-center cursor-pointer hover:bg-muted/80 transition-colors"
                    >
                      <input
                        id={`box-photo-${b.id}`}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          if (e.target.files?.[0]) {
                            handleCardPhotoUpload(b.id, e.target.files[0]);
                            e.target.value = '';
                          }
                        }}
                      />
                      {uploadingBoxId === b.id ? (
                        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                      ) : (
                        <Camera className="h-8 w-8 text-muted-foreground/50" />
                      )}
                    </label>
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

                    {/* Assignment dropdown */}
                    <div className="flex items-center gap-2">
                      <UserCheck className="h-3.5 w-3.5 text-muted-foreground" />
                      <Select
                        value={assignedUserId || 'unassigned'}
                        onValueChange={(v) => upsertAssignment.mutate({ nestingBoxId: b.id, userId: v === 'unassigned' ? null : v })}
                      >
                        <SelectTrigger className="h-7 text-xs">
                          <SelectValue placeholder="Assign..." />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="unassigned">Unassigned</SelectItem>
                          {teamMembers.map(m => (
                            <SelectItem key={m.user_id} value={m.user_id}>
                              {m.profiles?.full_name || m.user_id.slice(0, 8)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="flex gap-2">
                      <Button 
                        size="sm" 
                        variant="outline" 
                        className="flex-1"
                        disabled={creatingDutyForBox === b.id}
                        onClick={() => handleCollect(b)}
                      >
                        {creatingDutyForBox === b.id ? (
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        ) : (
                          <Egg className="h-4 w-4 mr-2" />
                        )}
                        Collect
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setQrBoxId(b.id);
                          setQrBoxLabel(`${b.housing?.name} - ${b.name_or_number}`);
                          setQrDialogOpen(true);
                        }}
                      >
                        <QrCode className="h-4 w-4" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {/* QR Code Dialog */}
        {qrBoxId && (
          <GenerateQRDialog
            open={qrDialogOpen}
            onOpenChange={(open) => {
              setQrDialogOpen(open);
              if (!open) setQrBoxId(null);
            }}
            assetType="NESTING_BOX"
            assetId={qrBoxId}
            defaultLabel={qrBoxLabel}
          />
        )}
      </div>
    </AppLayout>
  );
}
