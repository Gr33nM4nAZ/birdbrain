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
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { BirdPhotoUpload } from '@/components/BirdPhotoUpload';
import { BirdIllustrationGenerator } from '@/components/BirdIllustrationGenerator';
import { ArrowLeft, Save, Loader2, Plus } from 'lucide-react';
import { Link } from 'react-router-dom';

interface BirdPhoto {
  id: string;
  url: string;
  isPrimary: boolean;
  isUploading?: boolean;
  isAiGenerated?: boolean;
  positionX?: number;
  positionY?: number;
  zoom?: number;
}

const SEX_OPTIONS = ['Male', 'Female', 'Unknown'];
const HATCH_SOURCE_TYPES = ['Hatched on Farm', 'Purchased', 'Gifted', 'Rescued', 'Other'];
const BAND_COLORS = ['Red', 'Blue', 'Green', 'Yellow', 'Black', 'White', 'Orange', 'Pink', 'Purple', 'None'];
const HOUSING_TYPES = ['Coop', 'Barn', 'Run', 'Pen', 'Other'];
const FLOCK_PURPOSES = ['Breeding', 'Production', 'Show', 'Pets'];

export default function AddBird() {
  const navigate = useNavigate();
  const { currentFarm } = useFarm();
  const { user } = useAuth();
  const { toast } = useToast();

  const [saving, setSaving] = useState(false);
  

  // Quick-add dialogs state
  const [showAddHousingDialog, setShowAddHousingDialog] = useState(false);
  const [showAddFlockDialog, setShowAddFlockDialog] = useState(false);
  const [savingHousing, setSavingHousing] = useState(false);
  const [savingFlock, setSavingFlock] = useState(false);
  const [newHousingName, setNewHousingName] = useState('');
  const [newHousingType, setNewHousingType] = useState('');
  const [newFlockName, setNewFlockName] = useState('');
  const [newFlockPurpose, setNewFlockPurpose] = useState('');

  // Form state
  const [displayName, setDisplayName] = useState('');
  const [sex, setSex] = useState('');
  const [farmBreedId, setFarmBreedId] = useState('');
  const [housingId, setHousingId] = useState('');
  const [flockId, setFlockId] = useState('');
  const [hatchSourceType, setHatchSourceType] = useState('');
  const [hatchDate, setHatchDate] = useState('');
  const [hatchSourceDetails, setHatchSourceDetails] = useState('');
  const [colorDescription, setColorDescription] = useState('');
  const [bandColor, setBandColor] = useState('');
  const [legBandId, setLegBandId] = useState('');
  const [currentWeight, setCurrentWeight] = useState('');
  const [notes, setNotes] = useState('');
  const [photos, setPhotos] = useState<BirdPhoto[]>([]);
  const [illustrationUrl, setIllustrationUrl] = useState<string | null>(null);
  const [illustrationStyle, setIllustrationStyle] = useState<string>('watercolor');

  // Lineage state
  const [sireId, setSireId] = useState('');
  const [damId, setDamId] = useState('');

  // Data for dropdowns
  const [breeds, setBreeds] = useState<any[]>([]);
  const [housing, setHousing] = useState<any[]>([]);
  const [maleBirds, setMaleBirds] = useState<any[]>([]);
  const [femaleBirds, setFemaleBirds] = useState<any[]>([]);
  const [flocks, setFlocks] = useState<any[]>([]);

  useEffect(() => {
    if (!currentFarm) return;

    // Fetch breeds, housing, flocks, and potential parents in parallel
    Promise.all([
      supabase
        .from('farm_breeds')
        .select('*, global_breeds(common_name, species_group)')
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
      supabase
        .from('farm_birds')
        .select('id, display_name, leg_band_id, sex, farm_breeds(local_name, global_breeds(common_name))')
        .eq('farm_id', currentFarm.id)
        .eq('sex', 'male'),
      supabase
        .from('farm_birds')
        .select('id, display_name, leg_band_id, sex, farm_breeds(local_name, global_breeds(common_name))')
        .eq('farm_id', currentFarm.id)
        .eq('sex', 'female'),
    ]).then(([breedsRes, housingRes, flocksRes, malesRes, femalesRes]) => {
      setBreeds(breedsRes.data || []);
      setHousing(housingRes.data || []);
      setFlocks(flocksRes.data || []);
      setMaleBirds(malesRes.data || []);
      setFemaleBirds(femalesRes.data || []);
    });
  }, [currentFarm]);

  const refreshHousing = async () => {
    if (!currentFarm) return;
    const { data } = await supabase
      .from('housing')
      .select('*')
      .eq('farm_id', currentFarm.id)
      .eq('current_status', 'in use');
    setHousing(data || []);
  };

  const refreshFlocks = async () => {
    if (!currentFarm) return;
    const { data } = await supabase
      .from('flocks')
      .select('*')
      .eq('farm_id', currentFarm.id);
    setFlocks(data || []);
  };

  const handleAddHousing = async () => {
    if (!currentFarm || !user || !newHousingName || !newHousingType) {
      toast({ title: 'Missing fields', description: 'Please enter name and type', variant: 'destructive' });
      return;
    }
    setSavingHousing(true);
    try {
      const { data, error } = await supabase
        .from('housing')
        .insert({
          farm_id: currentFarm.id,
          created_by_user_id: user.id,
          name: newHousingName,
          type: newHousingType,
        })
        .select()
        .single();
      if (error) throw error;
      await refreshHousing();
      setHousingId(data.id);
      setShowAddHousingDialog(false);
      setNewHousingName('');
      setNewHousingType('');
      toast({ title: 'Housing added!', description: `${newHousingName} has been created.` });
    } catch (error) {
      toast({ title: 'Error', description: 'Failed to add housing', variant: 'destructive' });
    } finally {
      setSavingHousing(false);
    }
  };

  const handleAddFlock = async () => {
    if (!currentFarm || !user || !newFlockName) {
      toast({ title: 'Missing fields', description: 'Please enter a name', variant: 'destructive' });
      return;
    }
    setSavingFlock(true);
    try {
      const { data, error } = await supabase
        .from('flocks')
        .insert({
          farm_id: currentFarm.id,
          created_by_user_id: user.id,
          name: newFlockName,
          purpose: newFlockPurpose || null,
        })
        .select()
        .single();
      if (error) throw error;
      await refreshFlocks();
      setFlockId(data.id);
      setShowAddFlockDialog(false);
      setNewFlockName('');
      setNewFlockPurpose('');
      toast({ title: 'Flock added!', description: `${newFlockName} has been created.` });
    } catch (error) {
      toast({ title: 'Error', description: 'Failed to add flock', variant: 'destructive' });
    } finally {
      setSavingFlock(false);
    }
  };


  const FUN_BIRD_NAMES = [
    'Clucky', 'Nugget', 'Henrietta', 'Colonel', 'Pecky', 'Ginger', 'Rosie',
    'Daisy', 'Maple', 'Pepper', 'Sunny', 'Hazel', 'Wren', 'Birdie', 'Sage',
    'Honey', 'Cricket', 'Poppy', 'Olive', 'Goldie', 'Fern', 'Biscuit',
    'Truffle', 'Cinnamon', 'Buttercup', 'Pebbles', 'Patches', 'Dottie',
  ];

  const generateAutoName = (): string => {
    const name = FUN_BIRD_NAMES[Math.floor(Math.random() * FUN_BIRD_NAMES.length)];
    const suffix = Math.floor(Math.random() * 99) + 1;
    return `${name} #${suffix}`;
  };

  // Get the selected breed's species_group
  const selectedBreed = breeds.find(b => b.id === farmBreedId);
  const speciesGroup = selectedBreed?.global_breeds?.species_group || 'Chicken';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!currentFarm || !user) {
      toast({ title: 'Error', description: 'No farm selected', variant: 'destructive' });
      return;
    }

    if (!sex || !farmBreedId) {
      toast({ title: 'Missing fields', description: 'Please select sex and breed', variant: 'destructive' });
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
          display_name: displayName || generateAutoName(),
          species_group: speciesGroup,
          sex: sex.toLowerCase(),
          farm_breed_id: farmBreedId,
          illustration_url: illustrationUrl || null,
          illustration_style: illustrationStyle,
          location_id: housingId || null,
          flock_id: flockId || null,
          hatch_source_type: hatchSourceType || null,
          hatch_date: hatchDate || null,
          hatch_source_details: hatchSourceDetails || null,
          color_description: colorDescription || null,
          band_color: bandColor || null,
          leg_band_id: legBandId || null,
          current_weight_kg: currentWeight ? parseFloat(currentWeight) / 2.205 : null,
          notes: notes || null,
          current_status: 'active',
          pedigree_sire_bird_id: sireId || null,
          pedigree_dam_bird_id: damId || null,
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
          position_x: photo.positionX ?? 50,
          position_y: photo.positionY ?? 50,
          zoom: photo.zoom ?? 100,
        }));

        const { error: photoError } = await supabase
          .from('bird_profile_media')
          .insert(photoInserts);

        if (photoError) {
          console.error('Photo save error:', photoError);
        }
      }

      // Note: AI illustration is already included in the photos array via onIllustrationGenerated callback,
      // so it gets saved to bird_profile_media above. No separate insert needed.

      toast({ title: 'Bird added!', description: `${displayName || 'New bird'} has been added to your farm.` });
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
                <Label htmlFor="displayName">Nickname</Label>
                <Input
                  id="displayName"
                  placeholder="e.g., Goldie"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">
                  Optional — if left blank, we'll give your bird a fun auto-generated name!
                </p>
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
                <Select value={housingId} onValueChange={(val) => {
                  if (val === '__add_new__') {
                    setShowAddHousingDialog(true);
                  } else {
                    setHousingId(val);
                  }
                }}>
                  <SelectTrigger id="housing">
                    <SelectValue placeholder="Select housing" />
                  </SelectTrigger>
                  <SelectContent>
                    {housing.map(h => (
                      <SelectItem key={h.id} value={h.id}>{h.name}</SelectItem>
                    ))}
                    <div className="border-t my-1" />
                    <SelectItem value="__add_new__" className="text-primary font-medium">
                      <span className="flex items-center gap-2">
                        <Plus className="h-4 w-4" /> Add New Housing
                      </span>
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="flock">Flock</Label>
                <Select value={flockId} onValueChange={(val) => {
                  if (val === '__add_new__') {
                    setShowAddFlockDialog(true);
                  } else {
                    setFlockId(val);
                  }
                }}>
                  <SelectTrigger id="flock">
                    <SelectValue placeholder="Select flock" />
                  </SelectTrigger>
                  <SelectContent>
                    {flocks.map(f => (
                      <SelectItem key={f.id} value={f.id}>{f.name}</SelectItem>
                    ))}
                    <div className="border-t my-1" />
                    <SelectItem value="__add_new__" className="text-primary font-medium">
                      <span className="flex items-center gap-2">
                        <Plus className="h-4 w-4" /> Add New Flock
                      </span>
                    </SelectItem>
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

          {/* Lineage */}
          <Card className="shadow-warm">
            <CardHeader>
              <CardTitle>Lineage</CardTitle>
              <CardDescription>Who are this bird's parents?</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="sire">Sire (Father) 🐓</Label>
                <Select value={sireId} onValueChange={(val) => {
                  if (val === '__add_new__') {
                    window.open('/birds/add', '_blank');
                  } else if (val === '__clear__') {
                    setSireId('');
                  } else {
                    setSireId(val);
                  }
                }}>
                  <SelectTrigger id="sire">
                    <SelectValue placeholder="Select sire" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__clear__">None / Unknown</SelectItem>
                    {maleBirds.map(bird => (
                      <SelectItem key={bird.id} value={bird.id}>
                        {bird.display_name || bird.leg_band_id || 'Unnamed'} - {bird.farm_breeds?.local_name || bird.farm_breeds?.global_breeds?.common_name || 'Unknown Breed'}
                      </SelectItem>
                    ))}
                    <div className="border-t my-1" />
                    <SelectItem value="__add_new__" className="text-primary font-medium">
                      <span className="flex items-center gap-2">
                        <Plus className="h-4 w-4" /> Add New Bird
                      </span>
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="dam">Dam (Mother) 🐔</Label>
                <Select value={damId} onValueChange={(val) => {
                  if (val === '__add_new__') {
                    window.open('/birds/add', '_blank');
                  } else if (val === '__clear__') {
                    setDamId('');
                  } else {
                    setDamId(val);
                  }
                }}>
                  <SelectTrigger id="dam">
                    <SelectValue placeholder="Select dam" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__clear__">None / Unknown</SelectItem>
                    {femaleBirds.map(bird => (
                      <SelectItem key={bird.id} value={bird.id}>
                        {bird.display_name || bird.leg_band_id || 'Unnamed'} - {bird.farm_breeds?.local_name || bird.farm_breeds?.global_breeds?.common_name || 'Unknown Breed'}
                      </SelectItem>
                    ))}
                    <div className="border-t my-1" />
                    <SelectItem value="__add_new__" className="text-primary font-medium">
                      <span className="flex items-center gap-2">
                        <Plus className="h-4 w-4" /> Add New Bird
                      </span>
                    </SelectItem>
                  </SelectContent>
                </Select>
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
                <Label htmlFor="bandColor">Band Color</Label>
                <Select value={bandColor} onValueChange={setBandColor}>
                  <SelectTrigger id="bandColor">
                    <SelectValue placeholder="Select band color" />
                  </SelectTrigger>
                  <SelectContent>
                    {BAND_COLORS.map(c => (
                      <SelectItem key={c} value={c}>{c}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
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
                <Label htmlFor="currentWeight">Current Weight (lbs)</Label>
                <Input
                  id="currentWeight"
                  type="number"
                  step="0.1"
                  placeholder="e.g., 5.5"
                  value={currentWeight}
                  onChange={(e) => setCurrentWeight(e.target.value)}
                />
              </div>
            </CardContent>
          </Card>

          {/* Profile Photos & AI Illustration */}
          <Card className="shadow-warm">
            <CardHeader>
                <div>
                  <CardTitle>Profile Photos</CardTitle>
                  <CardDescription>Upload up to 6 photos of your bird</CardDescription>
                </div>
            </CardHeader>
            <CardContent className="space-y-6">
              <BirdPhotoUpload
                photos={photos}
                onPhotosChange={setPhotos}
                maxPhotos={6}
                farmId={currentFarm.id}
              />

              {/* AI Illustration — embedded directly after photos */}
              {(
                <div className="animate-fade-in border-t pt-6">
                  <BirdIllustrationGenerator
                    birdId="pending"
                    farmId={currentFarm.id}
                    photoUrl={photos.find(p => p.isPrimary && !p.isUploading)?.url || photos.find(p => !p.isUploading)?.url || null}
                    breedName={selectedBreed?.local_name || selectedBreed?.global_breeds?.common_name || 'Bird'}
                    speciesGroup={speciesGroup}
                    displayName={displayName}
                    sex={sex}
                    colorDescription={colorDescription}
                    notes={notes}
                    eggShellColor={selectedBreed?.egg_shell_color || selectedBreed?.global_breeds?.egg_shell_color || undefined}
                    currentIllustrationUrl={illustrationUrl}
                    currentStyle={illustrationStyle}
                    onIllustrationGenerated={(url, style) => {
                      setIllustrationUrl(url);
                      setIllustrationStyle(style);
                      // Append AI illustration to photos array so it's saved with the bird
                      setPhotos(prev => [
                        ...prev,
                        {
                          id: `ai-${Date.now()}`,
                          url,
                          isPrimary: false,
                          isAiGenerated: true,
                        },
                      ]);
                    }}
                  />
                </div>
              )}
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


        {/* Quick Add Housing Dialog */}
        <Dialog open={showAddHousingDialog} onOpenChange={setShowAddHousingDialog}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Add New Housing</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="newHousingName">Name *</Label>
                <Input
                  id="newHousingName"
                  placeholder="e.g., Main Coop"
                  value={newHousingName}
                  onChange={(e) => setNewHousingName(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="newHousingType">Type *</Label>
                <Select value={newHousingType} onValueChange={setNewHousingType}>
                  <SelectTrigger id="newHousingType">
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                  <SelectContent>
                    {HOUSING_TYPES.map(t => (
                      <SelectItem key={t} value={t}>{t}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowAddHousingDialog(false)}>Cancel</Button>
              <Button onClick={handleAddHousing} disabled={savingHousing || !newHousingName || !newHousingType}>
                {savingHousing ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Plus className="h-4 w-4 mr-2" />}
                Add Housing
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Quick Add Flock Dialog */}
        <Dialog open={showAddFlockDialog} onOpenChange={setShowAddFlockDialog}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Add New Flock</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="newFlockName">Name *</Label>
                <Input
                  id="newFlockName"
                  placeholder="e.g., Layer Flock"
                  value={newFlockName}
                  onChange={(e) => setNewFlockName(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="newFlockPurpose">Purpose</Label>
                <Select value={newFlockPurpose} onValueChange={setNewFlockPurpose}>
                  <SelectTrigger id="newFlockPurpose">
                    <SelectValue placeholder="Select purpose (optional)" />
                  </SelectTrigger>
                  <SelectContent>
                    {FLOCK_PURPOSES.map(p => (
                      <SelectItem key={p} value={p}>{p}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowAddFlockDialog(false)}>Cancel</Button>
              <Button onClick={handleAddFlock} disabled={savingFlock || !newFlockName}>
                {savingFlock ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Plus className="h-4 w-4 mr-2" />}
                Add Flock
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </AppLayout>
  );
}
