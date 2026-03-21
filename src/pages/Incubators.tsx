import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useFarm } from '@/hooks/useFarm';
import { useAuth } from '@/hooks/useAuth';
import { useSubscription } from '@/hooks/useSubscription';
import { supabase } from '@/integrations/supabase/client';
import { AppLayout } from '@/components/AppLayout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Progress } from '@/components/ui/progress';
import { useToast } from '@/hooks/use-toast';
import { HatchRateMeter } from '@/components/hatchery/HatchRateMeter';
import { LockedFeaturePage, UpgradeDialog } from '@/components/UpgradeDialog';
import { Thermometer, Plus, MapPin, Calendar, Egg, Trophy, Settings2, Camera, Loader2 } from 'lucide-react';
import { format } from 'date-fns';
import type { Tables } from '@/integrations/supabase/types';

interface IncubatorMedia {
  id: string;
  storage_url: string;
}

type Incubator = Tables<'incubators'> & {
  active_batch_count?: number;
  eggs_incubating?: number;
  photo?: IncubatorMedia | null;
};

export default function Incubators() {
  const { currentFarm } = useFarm();
  const { user } = useAuth();
  const { toast } = useToast();
  const { canUseIncubation, isFreeTier } = useSubscription();
  const [incubators, setIncubators] = useState<Incubator[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [uploadingIncubatorId, setUploadingIncubatorId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    model: '',
    capacity_eggs: '',
    location_description: '',
    notes: '',
    humidity_checks_per_day: '1',
  });

  // Show locked page for Free tier users
  if (isFreeTier && !canUseIncubation) {
    return (
      <AppLayout>
        <LockedFeaturePage
          featureName="Incubators"
          featureDescription="Track your incubators, manage capacity, and monitor hatch rates. This feature is available on paid plans."
          icon={<Thermometer className="h-8 w-8 text-muted-foreground" />}
        />
      </AppLayout>
    );
  }

  const MAX_IMAGE_DIMENSION = 1200;
  const MAX_FILE_SIZE = 2 * 1024 * 1024;

  const optimizeImage = async (file: File): Promise<File> => {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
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

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d')!;
        ctx.drawImage(img, 0, 0, width, height);

        const tryCompress = (quality: number) => {
          canvas.toBlob(
            (blob) => {
              if (blob && (blob.size <= MAX_FILE_SIZE || quality <= 0.5)) {
                resolve(new File([blob], file.name, { type: 'image/jpeg' }));
              } else {
                tryCompress(quality - 0.1);
              }
            },
            'image/jpeg',
            quality
          );
        };
        tryCompress(0.85);
      };
      img.src = URL.createObjectURL(file);
    });
  };

  const handleCardPhotoUpload = async (incubatorId: string, file: File) => {
    if (!currentFarm || !user) return;
    setUploadingIncubatorId(incubatorId);
    
    try {
      const optimizedFile = await optimizeImage(file);
      const fileName = `incubator/${currentFarm.id}/${crypto.randomUUID()}.jpg`;
      
      const { error: uploadError } = await supabase.storage
        .from('asset-photos')
        .upload(fileName, optimizedFile, { contentType: 'image/jpeg' });

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('asset-photos')
        .getPublicUrl(fileName);

      // Delete existing photo record if any
      const existingIncubator = incubators.find(i => i.id === incubatorId);
      if (existingIncubator?.photo) {
        await supabase.from('incubator_media').delete().eq('id', existingIncubator.photo.id);
      }

      // Insert new photo record
      const { error: insertError } = await supabase.from('incubator_media').insert({
        incubator_id: incubatorId,
        farm_id: currentFarm.id,
        uploaded_by_user_id: user.id,
        storage_url: publicUrl,
        is_primary: true,
      });

      if (insertError) throw insertError;

      toast({ title: 'Photo uploaded!' });
      fetchIncubators();
    } catch (error: any) {
      toast({ title: 'Upload failed', description: error.message, variant: 'destructive' });
    } finally {
      setUploadingIncubatorId(null);
    }
  };

  const fetchIncubators = async () => {
    if (!currentFarm) return;
    
    const { data: incubatorData, error } = await supabase
      .from('incubators')
      .select('*')
      .eq('farm_id', currentFarm.id)
      .order('name');

    if (error) {
      toast({ title: 'Error loading incubators', variant: 'destructive' });
      return;
    }

    // Get active batch counts for each incubator
    const { data: batches } = await supabase
      .from('incubation_batches')
      .select('incubator_id, total_eggs_set')
      .eq('farm_id', currentFarm.id)
      .in('status', ['set', 'incubating', 'candling', 'lockdown', 'hatching']);

    const batchCounts = batches?.reduce((acc, batch) => {
      acc[batch.incubator_id] = acc[batch.incubator_id] || { count: 0, eggs: 0 };
      acc[batch.incubator_id].count += 1;
      acc[batch.incubator_id].eggs += batch.total_eggs_set;
      return acc;
    }, {} as Record<string, { count: number; eggs: number }>);

    // Fetch photos for incubators
    const { data: mediaData } = await supabase
      .from('incubator_media')
      .select('id, incubator_id, storage_url')
      .eq('farm_id', currentFarm.id)
      .eq('is_primary', true);

    const mediaByIncubator = mediaData?.reduce((acc, m) => {
      acc[m.incubator_id] = { id: m.id, storage_url: m.storage_url };
      return acc;
    }, {} as Record<string, IncubatorMedia>) || {};

    const enrichedIncubators = incubatorData?.map(inc => ({
      ...inc,
      active_batch_count: batchCounts?.[inc.id]?.count || 0,
      eggs_incubating: batchCounts?.[inc.id]?.eggs || 0,
      photo: mediaByIncubator[inc.id] || null,
    })) || [];

    setIncubators(enrichedIncubators);
    setLoading(false);
  };

  useEffect(() => {
    fetchIncubators();
  }, [currentFarm]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentFarm || !user) return;

    const { error } = await supabase.from('incubators').insert({
      farm_id: currentFarm.id,
      created_by_user_id: user.id,
      name: formData.name,
      model: formData.model || null,
      capacity_eggs: parseInt(formData.capacity_eggs),
      location_description: formData.location_description || null,
      notes: formData.notes || null,
      humidity_checks_per_day: parseInt(formData.humidity_checks_per_day) || 1,
    } as any);

    if (error) {
      toast({ title: 'Error creating incubator', description: error.message, variant: 'destructive' });
      return;
    }

    toast({ title: 'Incubator added!' });
    setDialogOpen(false);
    setFormData({ name: '', model: '', capacity_eggs: '', location_description: '', notes: '', humidity_checks_per_day: '1' });
    fetchIncubators();
  };

  // Find the champion incubator (highest hatch rate)
  const champion = incubators.reduce((best, inc) => {
    if (!best || (inc.avg_hatch_rate_percent || 0) > (best.avg_hatch_rate_percent || 0)) {
      return inc;
    }
    return best;
  }, null as Incubator | null);

  return (
    <AppLayout>
      <div className="space-y-6 animate-fade-in">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-heading font-bold text-foreground flex items-center gap-3">
              <Thermometer className="h-8 w-8 text-farm-terracotta" />
              Incubators
            </h1>
            <p className="text-muted-foreground">
              Manage your incubation equipment and track performance
            </p>
          </div>
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button className="gap-2">
                <Plus className="h-4 w-4" />
                Add Incubator
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add New Incubator</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="name">Name *</Label>
                  <Input
                    id="name"
                    value={formData.name}
                    onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                    placeholder="e.g., Main Incubator"
                    required
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="model">Model</Label>
                    <Input
                      id="model"
                      value={formData.model}
                      onChange={(e) => setFormData(prev => ({ ...prev, model: e.target.value }))}
                      placeholder="e.g., Brinsea Ova-Easy"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="capacity">Egg Capacity *</Label>
                    <Input
                      id="capacity"
                      type="number"
                      value={formData.capacity_eggs}
                      onChange={(e) => setFormData(prev => ({ ...prev, capacity_eggs: e.target.value }))}
                      placeholder="e.g., 48"
                      required
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="location">Location</Label>
                  <Input
                    id="location"
                    value={formData.location_description}
                    onChange={(e) => setFormData(prev => ({ ...prev, location_description: e.target.value }))}
                    placeholder="e.g., Barn, Shelf 2"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="humidity_checks">Humidity Checks Per Day</Label>
                  <Select
                    value={formData.humidity_checks_per_day}
                    onValueChange={(v) => setFormData(prev => ({ ...prev, humidity_checks_per_day: v }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1">1× daily</SelectItem>
                      <SelectItem value="2">2× daily (Morning & Evening)</SelectItem>
                      <SelectItem value="3">3× daily (AM, Noon, PM)</SelectItem>
                      <SelectItem value="4">4× daily (every 6 hours)</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">How often to check humidity & temp during incubation</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="notes">Notes</Label>
                  <Textarea
                    id="notes"
                    value={formData.notes}
                    onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
                    placeholder="Any additional notes..."
                  />
                </div>
                <Button type="submit" className="w-full">Add Incubator</Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {/* Champion Highlight */}
        {champion && champion.avg_hatch_rate_percent && champion.avg_hatch_rate_percent > 0 && (
          <Card className="bg-gradient-to-r from-farm-gold/10 to-transparent border-farm-gold/30">
            <CardContent className="flex items-center gap-4 py-4">
              <Trophy className="h-8 w-8 text-farm-gold" />
              <div>
                <p className="text-sm text-muted-foreground">Top Performer</p>
                <p className="font-heading font-bold text-lg">{champion.name}</p>
              </div>
              <div className="ml-auto">
                <HatchRateMeter rate={champion.avg_hatch_rate_percent || 0} size="sm" />
              </div>
            </CardContent>
          </Card>
        )}

        {/* Incubators Grid */}
        {loading ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map(i => (
              <Card key={i} className="animate-pulse">
                <CardHeader>
                  <div className="h-6 bg-muted rounded w-1/2" />
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="h-4 bg-muted rounded w-3/4" />
                    <div className="h-8 bg-muted rounded" />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : incubators.length === 0 ? (
          <Card className="text-center py-12">
            <CardContent>
              <Thermometer className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-lg font-heading font-semibold mb-2">No Incubators Yet</h3>
              <p className="text-muted-foreground mb-4">
                Add your first incubator to start tracking batches
              </p>
              <Button onClick={() => setDialogOpen(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Add Incubator
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {incubators.map((incubator) => {
              const occupancyPercent = incubator.eggs_incubating 
                ? Math.min((incubator.eggs_incubating / incubator.capacity_eggs) * 100, 100)
                : 0;
              const isRunningHot = occupancyPercent >= 95;

              return (
                <Card 
                  key={incubator.id} 
                  className={`shadow-warm hover:shadow-warm-lg transition-all overflow-hidden ${
                    !incubator.is_active ? 'opacity-60' : ''
                  }`}
                >
                  {/* Clickable Photo Area */}
                  {incubator.photo ? (
                    <label 
                      htmlFor={`incubator-photo-${incubator.id}`}
                      className="aspect-video w-full overflow-hidden bg-muted relative group cursor-pointer block"
                    >
                      <input
                        id={`incubator-photo-${incubator.id}`}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          if (e.target.files?.[0]) {
                            handleCardPhotoUpload(incubator.id, e.target.files[0]);
                            e.target.value = '';
                          }
                        }}
                      />
                      <img 
                        src={incubator.photo.storage_url} 
                        alt={incubator.name}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <Camera className="h-6 w-6 text-white" />
                      </div>
                      {uploadingIncubatorId === incubator.id && (
                        <div className="absolute inset-0 bg-background/80 flex items-center justify-center">
                          <Loader2 className="h-8 w-8 animate-spin text-primary" />
                        </div>
                      )}
                    </label>
                  ) : (
                    <label 
                      htmlFor={`incubator-photo-${incubator.id}`}
                      className="aspect-video w-full bg-muted flex items-center justify-center cursor-pointer hover:bg-muted/80 transition-colors"
                    >
                      <input
                        id={`incubator-photo-${incubator.id}`}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          if (e.target.files?.[0]) {
                            handleCardPhotoUpload(incubator.id, e.target.files[0]);
                            e.target.value = '';
                          }
                        }}
                      />
                      {uploadingIncubatorId === incubator.id ? (
                        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                      ) : (
                        <Camera className="h-8 w-8 text-muted-foreground/50" />
                      )}
                    </label>
                  )}
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between">
                      <div>
                        <CardTitle className="font-heading flex items-center gap-2">
                          {incubator.name}
                          {isRunningHot && (
                            <Badge variant="secondary" className="bg-farm-terracotta/20 text-farm-terracotta text-[10px]">
                              🔥 Hot
                            </Badge>
                          )}
                        </CardTitle>
                        {incubator.model && (
                          <CardDescription>{incubator.model}</CardDescription>
                        )}
                      </div>
                      <div className="flex items-center gap-1">
                        <Badge variant={incubator.is_active ? 'default' : 'secondary'}>
                          {incubator.is_active ? 'Active' : 'Inactive'}
                        </Badge>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {/* Capacity Meter */}
                    <div className="space-y-1">
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Capacity</span>
                        <span className="font-medium">
                          {incubator.eggs_incubating || 0} / {incubator.capacity_eggs} eggs
                        </span>
                      </div>
                      <Progress 
                        value={occupancyPercent} 
                        className="h-2"
                      />
                    </div>

                    {/* Stats Row */}
                    <div className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-1 text-muted-foreground">
                        <Egg className="h-3.5 w-3.5" />
                        <span>{incubator.active_batch_count || 0} active batch{incubator.active_batch_count !== 1 ? 'es' : ''}</span>
                      </div>
                      {incubator.avg_hatch_rate_percent && (
                        <HatchRateMeter rate={incubator.avg_hatch_rate_percent} size="sm" />
                      )}
                    </div>

                    {/* Location */}
                    {incubator.location_description && (
                      <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                        <MapPin className="h-3.5 w-3.5" />
                        {incubator.location_description}
                      </div>
                    )}

                    {/* Last Sanitized */}
                    {incubator.last_sanitized_date && (
                      <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                        <Calendar className="h-3.5 w-3.5" />
                        Sanitized {format(new Date(incubator.last_sanitized_date), 'MMM d, yyyy')}
                      </div>
                    )}

                    {/* Actions */}
                    <div className="flex gap-2 pt-2">
                      <Button asChild variant="default" size="sm" className="flex-1">
                        <Link to={`/incubation-batches?incubator=${incubator.id}`}>
                          Start Batch
                        </Link>
                      </Button>
                      <Button variant="outline" size="sm">
                        <Settings2 className="h-4 w-4" />
                      </Button>
                    </div>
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
