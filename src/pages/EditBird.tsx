import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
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
import { BirdHistoryAccordion } from '@/components/BirdHistoryAccordion';
import { ArrowLeft, Save, Loader2, Plus, Trash2, History } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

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
const STATUS_OPTIONS = ['active', 'sold', 'deceased', 'listed_for_sale'];
const HATCH_SOURCE_TYPES = ['Hatched on Farm', 'Purchased', 'Gifted', 'Rescued', 'Other'];
const BAND_COLORS = ['Red', 'Blue', 'Green', 'Yellow', 'Black', 'White', 'Orange', 'Pink', 'Purple', 'None'];
const HOUSING_TYPES = ['Coop', 'Barn', 'Run', 'Pen', 'Other'];
const FLOCK_PURPOSES = ['Breeding', 'Production', 'Show', 'Pets'];

export default function EditBird() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { currentFarm } = useFarm();
  const { user } = useAuth();
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  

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
  const [currentStatus, setCurrentStatus] = useState('active');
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
  const [flocks, setFlocks] = useState<any[]>([]);
  const [maleBirds, setMaleBirds] = useState<any[]>([]);
  const [femaleBirds, setFemaleBirds] = useState<any[]>([]);

  useEffect(() => {
    if (!currentFarm || !id) return;

    const fetchData = async () => {
      setLoading(true);
      
      // Fetch bird data and dropdown options in parallel
      const [birdRes, breedsRes, housingRes, flocksRes, photosRes, malesRes, femalesRes] = await Promise.all([
        supabase
          .from('farm_birds')
          .select('*, farm_breeds(local_name, global_breeds(common_name, species_group))')
          .eq('id', id)
          .eq('farm_id', currentFarm.id)
          .maybeSingle(),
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
          .from('bird_profile_media')
          .select('*')
          .eq('bird_id', id)
          .order('sort_order'),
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
      ]);

      if (birdRes.error || !birdRes.data) {
        toast({ title: 'Error', description: 'Bird not found', variant: 'destructive' });
        navigate('/birds');
        return;
      }

      const bird = birdRes.data;
      
      // Populate form with existing data
      setDisplayName(bird.display_name || '');
      setSex(bird.sex ? bird.sex.charAt(0).toUpperCase() + bird.sex.slice(1) : '');
      setCurrentStatus(bird.current_status || 'active');
      setFarmBreedId(bird.farm_breed_id || '');
      setHousingId(bird.location_id || '');
      setFlockId(bird.flock_id || '');
      setHatchSourceType(bird.hatch_source_type || '');
      setHatchDate(bird.hatch_date || '');
      setHatchSourceDetails(bird.hatch_source_details || '');
      setColorDescription(bird.color_description || '');
      setBandColor(bird.band_color || '');
      setLegBandId(bird.leg_band_id || '');
      setCurrentWeight(bird.current_weight_kg ? (bird.current_weight_kg * 2.205).toFixed(2) : '');
      setNotes(bird.notes || '');
      setSireId(bird.pedigree_sire_bird_id || '');
      setDamId(bird.pedigree_dam_bird_id || '');
      setIllustrationUrl(bird.illustration_url || null);
      setIllustrationStyle(bird.illustration_style || 'watercolor');

      // Map photos with position data
      const existingPhotos: BirdPhoto[] = (photosRes.data || []).map((p: any) => ({
        id: p.id,
        url: p.storage_url,
        isPrimary: p.is_primary,
        positionX: p.position_x ?? 50,
        positionY: p.position_y ?? 50,
        zoom: p.zoom ?? 100,
      }));
      setPhotos(existingPhotos);

      setBreeds(breedsRes.data || []);
      setHousing(housingRes.data || []);
      setFlocks(flocksRes.data || []);
      // Filter out the current bird from potential parents
      setMaleBirds((malesRes.data || []).filter((b: any) => b.id !== id));
      setFemaleBirds((femalesRes.data || []).filter((b: any) => b.id !== id));
      setLoading(false);
    };

    fetchData();
  }, [currentFarm, id]);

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


  const selectedBreed = breeds.find(b => b.id === farmBreedId);
  const speciesGroup = selectedBreed?.global_breeds?.species_group || 'Chicken';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!currentFarm || !user || !id) {
      toast({ title: 'Error', description: 'No farm selected', variant: 'destructive' });
      return;
    }

    if (!sex || !farmBreedId) {
      toast({ title: 'Missing fields', description: 'Please select sex and breed', variant: 'destructive' });
      return;
    }

    setSaving(true);

    try {
      // Update the bird
      const { error: birdError } = await supabase
        .from('farm_birds')
        .update({
          display_name: displayName || null,
          species_group: speciesGroup,
          sex: sex.toLowerCase(),
          current_status: currentStatus,
          farm_breed_id: farmBreedId,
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
          pedigree_sire_bird_id: sireId || null,
          pedigree_dam_bird_id: damId || null,
          illustration_url: illustrationUrl || null,
          illustration_style: illustrationStyle,
        })
        .eq('id', id);

      if (birdError) throw birdError;

      // Delete existing photos and re-insert
      await supabase.from('bird_profile_media').delete().eq('bird_id', id);

      if (photos.length > 0) {
        const photoInserts = photos.map((photo, index) => ({
          bird_id: id,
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

      toast({ title: 'Bird updated!', description: `${displayName || 'Bird'} has been updated.` });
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

  const handleDelete = async () => {
    if (!id) return;
    
    setDeleting(true);
    try {
      // Delete photos first
      await supabase.from('bird_profile_media').delete().eq('bird_id', id);
      // Delete bird
      const { error } = await supabase.from('farm_birds').delete().eq('id', id);
      if (error) throw error;
      
      toast({ title: 'Bird deleted', description: 'The bird has been removed from your farm.' });
      navigate('/birds');
    } catch (error) {
      toast({ title: 'Error', description: 'Failed to delete bird', variant: 'destructive' });
    } finally {
      setDeleting(false);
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

  if (loading) {
    return (
      <AppLayout>
        <div className="flex items-center justify-center h-64">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="max-w-3xl mx-auto space-y-6 animate-fade-in">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" asChild>
              <Link to="/birds"><ArrowLeft className="h-5 w-5" /></Link>
            </Button>
            <div>
              <h1 className="text-3xl font-heading font-bold">Edit Bird</h1>
              <p className="text-muted-foreground">Update {displayName || 'bird'} information</p>
            </div>
          </div>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" size="sm">
                <Trash2 className="h-4 w-4 mr-2" />
                Delete
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete Bird?</AlertDialogTitle>
                <AlertDialogDescription>
                  This will permanently delete {displayName || 'this bird'} and all associated photos.
                  This action cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={handleDelete} disabled={deleting}>
                  {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Delete'}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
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
              <div className="space-y-2">
                <Label htmlFor="status">Status</Label>
                <Select value={currentStatus} onValueChange={setCurrentStatus}>
                  <SelectTrigger id="status">
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
                  <SelectContent>
                    {STATUS_OPTIONS.map(s => (
                      <SelectItem key={s} value={s}>{s.replace('_', ' ')}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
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
              {id && (
                <div className="animate-fade-in border-t pt-6">
                  <BirdIllustrationGenerator
                    birdId={id}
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
                      // Append AI illustration to photos array so it persists through save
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

          {/* Movement History */}
          <Card className="shadow-warm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <History className="h-5 w-5" />
                Movement History
              </CardTitle>
              <CardDescription>Track housing and flock changes over time</CardDescription>
            </CardHeader>
            <CardContent>
              <BirdHistoryAccordion birdId={id!} farmId={currentFarm.id} />
            </CardContent>
          </Card>

          {/* Submit */}
          <div className="flex justify-end gap-3">
            <Button type="button" variant="outline" asChild>
              <Link to="/birds">Cancel</Link>
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
              Save Changes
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
