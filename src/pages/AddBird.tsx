import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useFarm } from '@/hooks/useFarm';
import { useAuth } from '@/hooks/useAuth';
import { AppLayout } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { BirdPhotoUpload } from '@/components/BirdPhotoUpload';
import { GenerateAvatarDialog } from '@/components/GenerateAvatarDialog';
import { ArrowLeft, Save, Sparkles, Loader2 } from 'lucide-react';
import { Link } from 'react-router-dom';

interface BirdPhoto {
  id: string;
  url: string;
  isPrimary: boolean;
  isUploading?: boolean;
  isAiGenerated?: boolean;
}

const SPECIES_GROUPS = ['Chicken', 'Duck', 'Turkey', 'Goose', 'Guinea Fowl', 'Quail', 'Pheasant', 'Other'];
const SEX_OPTIONS = ['Male', 'Female', 'Unknown'];
const HATCH_SOURCE_TYPES = ['Hatched on Farm', 'Purchased', 'Gifted', 'Rescued', 'Other'];

export default function AddBird() {
  const navigate = useNavigate();
  const { currentFarm } = useFarm();
  const { user } = useAuth();
  const { toast } = useToast();

  const [saving, setSaving] = useState(false);
  const [showAvatarDialog, setShowAvatarDialog] = useState(false);

  // Form state
  const [displayName, setDisplayName] = useState('');
  const [localBirdId, setLocalBirdId] = useState('');
  const [speciesGroup, setSpeciesGroup] = useState('');
  const [sex, setSex] = useState('');
  const [farmBreedId, setFarmBreedId] = useState('');
  const [housingId, setHousingId] = useState('');
  const [flockId, setFlockId] = useState('');
  const [hatchSourceType, setHatchSourceType] = useState('');
  const [hatchDate, setHatchDate] = useState('');
  const [hatchSourceDetails, setHatchSourceDetails] = useState('');
  const [colorDescription, setColorDescription] = useState('');
  const [legBandId, setLegBandId] = useState('');
  const [currentWeight, setCurrentWeight] = useState('');
  const [notes, setNotes] = useState('');
  const [photos, setPhotos] = useState<BirdPhoto[]>([]);

  // Data for dropdowns
  const [breeds, setBreeds] = useState<any[]>([]);
  const [housing, setHousing] = useState<any[]>([]);
  const [flocks, setFlocks] = useState<any[]>([]);

  useEffect(() => {
    if (!currentFarm) return;

    // Fetch breeds, housing, flocks in parallel
    Promise.all([
      supabase
        .from('farm_breeds')
        .select('*, global_breeds(common_name)')
        .eq('farm_id', currentFarm.id),
      supabase
        .from('housing')
        .select('*')
        .eq('farm_id', currentFarm.id)
        .eq('current_status', 'in use'),
      supabase
        .from('flocks')
        .select('*')
        .eq('farm_id', currentFarm.id),
    ]).then(([breedsRes, housingRes, flocksRes]) => {
      setBreeds(breedsRes.data || []);
      setHousing(housingRes.data || []);
      setFlocks(flocksRes.data || []);
    });
  }, [currentFarm]);

  const handleAvatarGenerated = (url: string) => {
    const newPhoto: BirdPhoto = {
      id: crypto.randomUUID(),
      url,
      isPrimary: photos.length === 0,
      isAiGenerated: true,
    };
    setPhotos(prev => [...prev, newPhoto]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!currentFarm || !user) {
      toast({ title: 'Error', description: 'No farm selected', variant: 'destructive' });
      return;
    }

    if (!localBirdId || !speciesGroup || !sex || !farmBreedId) {
      toast({ title: 'Missing fields', description: 'Please fill in all required fields', variant: 'destructive' });
      return;
    }

    setSaving(true);

    try {
      // Create the bird
      const { data: bird, error: birdError } = await supabase
        .from('farm_birds')
        .insert({
          farm_id: currentFarm.id,
          created_by_user_id: user.id,
          local_bird_id: localBirdId,
          display_name: displayName || null,
          species_group: speciesGroup,
          sex: sex.toLowerCase(),
          farm_breed_id: farmBreedId,
          location_id: housingId || null,
          flock_id: flockId || null,
          hatch_source_type: hatchSourceType || null,
          hatch_date: hatchDate || null,
          hatch_source_details: hatchSourceDetails || null,
          color_description: colorDescription || null,
          leg_band_id: legBandId || null,
          current_weight_kg: currentWeight ? parseFloat(currentWeight) : null,
          notes: notes || null,
          current_status: 'active',
        })
        .select()
        .single();

      if (birdError) throw birdError;

      // Save photos to bird_profile_media
      if (photos.length > 0 && bird) {
        const photoInserts = photos.map((photo, index) => ({
          bird_id: bird.id,
          farm_id: currentFarm.id,
          uploaded_by_user_id: user.id,
          storage_url: photo.url,
          is_primary: photo.isPrimary,
          sort_order: index,
          media_type: 'photo',
        }));

        const { error: photoError } = await supabase
          .from('bird_profile_media')
          .insert(photoInserts);

        if (photoError) {
          console.error('Photo save error:', photoError);
          // Don't throw - bird was created, just log the issue
        }
      }

      toast({ title: 'Bird added!', description: `${displayName || localBirdId} has been added to your farm.` });
      navigate('/birds');
    } catch (error) {
      console.error('Save error:', error);
      toast({ 
        title: 'Error', 
        description: error instanceof Error ? error.message : 'Failed to save bird', 
        variant: 'destructive' 
      });
    } finally {
      setSaving(false);
    }
  };

  const selectedBreed = breeds.find(b => b.id === farmBreedId);

  if (!currentFarm) {
    return (
      <AppLayout>
        <div className="flex items-center justify-center h-64">
          <p className="text-muted-foreground">Please select a farm first.</p>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="max-w-3xl mx-auto space-y-6 animate-fade-in">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild>
            <Link to="/birds"><ArrowLeft className="h-5 w-5" /></Link>
          </Button>
          <div>
            <h1 className="text-3xl font-heading font-bold">Add New Bird</h1>
            <p className="text-muted-foreground">Add a bird to {currentFarm.farm_name}</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Basic Info */}
          <Card className="shadow-warm">
            <CardHeader>
              <CardTitle>Basic Information</CardTitle>
              <CardDescription>Core details about your bird</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="localBirdId">Bird ID *</Label>
                <Input
                  id="localBirdId"
                  placeholder="e.g., HEN-001"
                  value={localBirdId}
                  onChange={(e) => setLocalBirdId(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="displayName">Nickname</Label>
                <Input
                  id="displayName"
                  placeholder="e.g., Goldie"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="speciesGroup">Species *</Label>
                <Select value={speciesGroup} onValueChange={setSpeciesGroup} required>
                  <SelectTrigger id="speciesGroup">
                    <SelectValue placeholder="Select species" />
                  </SelectTrigger>
                  <SelectContent>
                    {SPECIES_GROUPS.map(s => (
                      <SelectItem key={s} value={s}>{s}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="sex">Sex *</Label>
                <Select value={sex} onValueChange={setSex} required>
                  <SelectTrigger id="sex">
                    <SelectValue placeholder="Select sex" />
                  </SelectTrigger>
                  <SelectContent>
                    {SEX_OPTIONS.map(s => (
                      <SelectItem key={s} value={s}>{s}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="breed">Breed *</Label>
                <Select value={farmBreedId} onValueChange={setFarmBreedId} required>
                  <SelectTrigger id="breed">
                    <SelectValue placeholder="Select breed" />
                  </SelectTrigger>
                  <SelectContent>
                    {breeds.map(b => (
                      <SelectItem key={b.id} value={b.id}>
                        {b.local_name || b.global_breeds?.common_name || 'Unnamed Breed'}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {breeds.length === 0 && (
                  <p className="text-sm text-muted-foreground">
                    No breeds added yet. <Link to="/breeds" className="text-primary hover:underline">Add a breed first</Link>
                  </p>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Housing & Flock */}
          <Card className="shadow-warm">
            <CardHeader>
              <CardTitle>Housing & Flock</CardTitle>
              <CardDescription>Where does this bird live?</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="housing">Housing</Label>
                <Select value={housingId} onValueChange={setHousingId}>
                  <SelectTrigger id="housing">
                    <SelectValue placeholder="Select housing" />
                  </SelectTrigger>
                  <SelectContent>
                    {housing.map(h => (
                      <SelectItem key={h.id} value={h.id}>{h.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="flock">Flock</Label>
                <Select value={flockId} onValueChange={setFlockId}>
                  <SelectTrigger id="flock">
                    <SelectValue placeholder="Select flock" />
                  </SelectTrigger>
                  <SelectContent>
                    {flocks.map(f => (
                      <SelectItem key={f.id} value={f.id}>{f.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          {/* Origin */}
          <Card className="shadow-warm">
            <CardHeader>
              <CardTitle>Origin & Dates</CardTitle>
              <CardDescription>Where did this bird come from?</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="hatchSourceType">Source</Label>
                <Select value={hatchSourceType} onValueChange={setHatchSourceType}>
                  <SelectTrigger id="hatchSourceType">
                    <SelectValue placeholder="How acquired" />
                  </SelectTrigger>
                  <SelectContent>
                    {HATCH_SOURCE_TYPES.map(t => (
                      <SelectItem key={t} value={t}>{t}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="hatchDate">Hatch/Acquired Date</Label>
                <Input
                  id="hatchDate"
                  type="date"
                  value={hatchDate}
                  onChange={(e) => setHatchDate(e.target.value)}
                />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="hatchSourceDetails">Source Details</Label>
                <Input
                  id="hatchSourceDetails"
                  placeholder="e.g., Local farm, breeder name"
                  value={hatchSourceDetails}
                  onChange={(e) => setHatchSourceDetails(e.target.value)}
                />
              </div>
            </CardContent>
          </Card>

          {/* Appearance */}
          <Card className="shadow-warm">
            <CardHeader>
              <CardTitle>Appearance</CardTitle>
              <CardDescription>Physical characteristics</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="colorDescription">Color/Pattern</Label>
                <Input
                  id="colorDescription"
                  placeholder="e.g., Golden with black tail"
                  value={colorDescription}
                  onChange={(e) => setColorDescription(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="legBandId">Leg Band ID</Label>
                <Input
                  id="legBandId"
                  placeholder="Band number"
                  value={legBandId}
                  onChange={(e) => setLegBandId(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="currentWeight">Current Weight (kg)</Label>
                <Input
                  id="currentWeight"
                  type="number"
                  step="0.01"
                  placeholder="e.g., 2.5"
                  value={currentWeight}
                  onChange={(e) => setCurrentWeight(e.target.value)}
                />
              </div>
            </CardContent>
          </Card>

          {/* Profile Photos */}
          <Card className="shadow-warm">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Profile Photos</CardTitle>
                  <CardDescription>Upload up to 6 photos of your bird</CardDescription>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowAvatarDialog(true)}
                  disabled={!speciesGroup || photos.length >= 6}
                >
                  <Sparkles className="h-4 w-4 mr-2" />
                  Generate AI Avatar
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <BirdPhotoUpload
                photos={photos}
                onPhotosChange={setPhotos}
                maxPhotos={6}
                farmId={currentFarm.id}
              />
            </CardContent>
          </Card>

          {/* Notes */}
          <Card className="shadow-warm">
            <CardHeader>
              <CardTitle>Notes</CardTitle>
              <CardDescription>Any additional information</CardDescription>
            </CardHeader>
            <CardContent>
              <Textarea
                placeholder="Notes about this bird..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={3}
              />
            </CardContent>
          </Card>

          {/* Submit */}
          <div className="flex justify-end gap-3">
            <Button type="button" variant="outline" asChild>
              <Link to="/birds">Cancel</Link>
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
              Save Bird
            </Button>
          </div>
        </form>

        {/* AI Avatar Dialog */}
        <GenerateAvatarDialog
          open={showAvatarDialog}
          onOpenChange={setShowAvatarDialog}
          birdDetails={{
            name: displayName,
            breedName: selectedBreed?.local_name || selectedBreed?.global_breeds?.common_name,
            speciesGroup,
            colorDescription,
            sex,
          }}
          farmId={currentFarm.id}
          onAvatarGenerated={handleAvatarGenerated}
        />
      </div>
    </AppLayout>
  );
}
