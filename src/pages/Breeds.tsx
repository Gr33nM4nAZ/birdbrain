import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useFarm } from '@/hooks/useFarm';
import { useSubscription } from '@/hooks/useSubscription';
import { AppLayout } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { Plus, Layers, Search, Volume2, VolumeX, Volume1, Baby, Heart, Lock, Camera } from 'lucide-react';
import { EggIcon } from '@/components/EggIcon';
import { CustomBreedForm } from '@/components/CustomBreedForm';
import { FarmBreedCard } from '@/components/FarmBreedCard';
import { EditFarmBreedDialog } from '@/components/EditFarmBreedDialog';
import { RemoveFarmBreedDialog } from '@/components/RemoveFarmBreedDialog';
import { BreedImageSubmission } from '@/components/BreedImageSubmission';
import { UpgradePrompt, LimitIndicator } from '@/components/UpgradePrompt';
import { LimitedActionButton, FEATURE_KEYS } from '@/components/LimitedActionButton';
import { useUpgradePricing } from '@/hooks/useUpgradePricing';
import { UpgradeDialog } from '@/components/UpgradeDialog';

// Species-specific placeholder gradients
const speciesPlaceholders: Record<string, string> = {
  'Chicken': 'from-amber-100 to-orange-200',
  'Duck': 'from-blue-100 to-cyan-200',
  'Goose': 'from-gray-100 to-slate-200',
  'Turkey': 'from-red-100 to-rose-200',
  'Quail': 'from-yellow-100 to-amber-200',
  'Guinea Fowl': 'from-purple-100 to-violet-200',
};

export default function Breeds() {
  const { currentFarm } = useFarm();
  const { toast } = useToast();
  const { canAddMoreBreeds, plan } = useSubscription();
  const { getPricing, getFeatureName } = useUpgradePricing();
  const [globalBreeds, setGlobalBreeds] = useState<any[]>([]);
  const [farmBreeds, setFarmBreeds] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [editingBreed, setEditingBreed] = useState<any | null>(null);
  const [deletingBreed, setDeletingBreed] = useState<any | null>(null);
  const [upgradeDialogOpen, setUpgradeDialogOpen] = useState(false);
  const [submitPhotoBreed, setSubmitPhotoBreed] = useState<{ id: string; name: string } | null>(null);

  const canAddBreed = canAddMoreBreeds(farmBreeds.length);

  const fetchBreeds = () => {
    supabase.from('global_breeds').select('*').order('common_name').then(({ data }) => setGlobalBreeds(data || []));
  };

  useEffect(() => {
    fetchBreeds();
  }, []);

  useEffect(() => {
    if (!currentFarm) return;
    supabase.from('farm_breeds').select('*, global_breeds(common_name, egg_shell_color)').eq('farm_id', currentFarm.id).then(({ data }) => setFarmBreeds(data || []));
  }, [currentFarm]);

  const addBreedToFarm = async (globalBreedId: string) => {
    if (!currentFarm) return;
    const { error } = await supabase.from('farm_breeds').insert({ farm_id: currentFarm.id, global_breed_id: globalBreedId });
    if (error?.code === '23505') toast({ variant: 'destructive', title: 'Already added', description: 'This breed is already in your farm' });
    else if (error) toast({ variant: 'destructive', title: 'Error', description: error.message });
    else { toast({ title: 'Breed added to farm' }); supabase.from('farm_breeds').select('*, global_breeds(common_name, egg_shell_color)').eq('farm_id', currentFarm.id).then(({ data }) => setFarmBreeds(data || [])); }
  };

  const refreshFarmBreeds = () => {
    if (!currentFarm) return;
    supabase.from('farm_breeds').select('*, global_breeds(common_name, egg_shell_color)').eq('farm_id', currentFarm.id).then(({ data }) => setFarmBreeds(data || []));
  };

  const handleCustomBreedSuccess = () => {
    setIsOpen(false);
    refreshFarmBreeds();
  };

  const handleEditSave = async (breedId: string, updates: any) => {
    const { error } = await supabase
      .from('farm_breeds')
      .update(updates)
      .eq('id', breedId)
      .eq('farm_id', currentFarm?.id);

    if (error) {
      toast({ variant: 'destructive', title: 'Error', description: error.message });
    } else {
      toast({ title: 'Breed updated' });
      refreshFarmBreeds();
    }
  };

  const handleDelete = async (breedId: string) => {
    if (!currentFarm) return;

    // First, null out breed references on birds
    await supabase
      .from('farm_birds')
      .update({ farm_breed_id: null })
      .eq('farm_breed_id', breedId)
      .eq('farm_id', currentFarm.id);

    // Then delete the breed
    const { error } = await supabase
      .from('farm_breeds')
      .delete()
      .eq('id', breedId)
      .eq('farm_id', currentFarm.id);

    if (error) {
      toast({ variant: 'destructive', title: 'Error', description: error.message });
    } else {
      toast({ title: 'Breed removed from farm' });
      refreshFarmBreeds();
    }
  };

  const filteredGlobal = globalBreeds.filter(b => {
    const searchLower = search.toLowerCase();
    const matchesName = b.common_name?.toLowerCase().includes(searchLower);
    const matchesPurpose = b.primary_purpose?.toLowerCase().includes(searchLower);
    const matchesSpecies = b.species_group?.toLowerCase().includes(searchLower);
    return matchesName || matchesPurpose || matchesSpecies;
  });

  const getNoiseIcon = (level: string | null) => {
    if (!level) return null;
    const lower = level.toLowerCase();
    if (lower.includes('low') || lower.includes('quiet')) return <VolumeX className="h-3.5 w-3.5 text-green-600" />;
    if (lower.includes('high') || lower.includes('loud')) return <Volume2 className="h-3.5 w-3.5 text-orange-500" />;
    return <Volume1 className="h-3.5 w-3.5 text-yellow-600" />;
  };

  const getPlaceholderGradient = (speciesGroup: string) => {
    return speciesPlaceholders[speciesGroup] || 'from-muted to-muted-foreground/20';
  };

  return (
    <AppLayout>
      <div className="space-y-6 animate-fade-in">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <h1 className="text-3xl font-heading font-bold">Breeds</h1>
            <p className="text-muted-foreground">Browse catalog and manage your farm's breeds</p>
          </div>
          <div className="flex items-center gap-4">
            {plan?.max_breeds && (
              <LimitIndicator 
                current={farmBreeds.length} 
                max={plan.max_breeds} 
                label="Breeds"
                className="hidden sm:block min-w-[120px]"
              />
            )}
            <Dialog open={isOpen} onOpenChange={setIsOpen}>
              <LimitedActionButton
                canPerformAction={canAddBreed}
                onClick={() => setIsOpen(true)}
                actionLabel="Custom Breed"
                featureKey={FEATURE_KEYS.breeds}
                actionIcon={<Plus className="h-4 w-4 mr-2" />}
                variant="outline"
              />
              <DialogContent className="max-w-2xl max-h-[90vh]">
                <DialogHeader><DialogTitle>Create Custom Breed</DialogTitle></DialogHeader>
                <CustomBreedForm 
                  onSuccess={handleCustomBreedSuccess} 
                  onCancel={() => setIsOpen(false)} 
                />
              </DialogContent>
            </Dialog>
          </div>
        </div>

        {!canAddBreed && (
          <UpgradePrompt 
            type="limit"
            currentCount={farmBreeds.length}
            maxCount={plan?.max_breeds || 0}
            title="Breed Limit Reached"
            description="Upgrade your plan to add more breeds to your farm."
          />
        )}

        {farmBreeds.length > 0 && (
          <Card className="shadow-warm">
            <CardHeader><CardTitle className="font-heading">Your Farm Breeds</CardTitle></CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {farmBreeds.map((breed) => (
                <FarmBreedCard
                  key={breed.id}
                  breed={breed}
                  onEdit={() => setEditingBreed(breed)}
                  onDelete={() => setDeletingBreed(breed)}
                />
              ))}
            </CardContent>
          </Card>
        )}

        <EditFarmBreedDialog
          breed={editingBreed}
          open={!!editingBreed}
          onOpenChange={(open) => !open && setEditingBreed(null)}
          onSave={handleEditSave}
        />

        <RemoveFarmBreedDialog
          breed={deletingBreed}
          farmId={currentFarm?.id}
          open={!!deletingBreed}
          onOpenChange={(open) => !open && setDeletingBreed(null)}
          onConfirm={handleDelete}
        />

        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search by name, purpose (eggs, meat, dual), or type..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
        </div>

        {filteredGlobal.length === 0 ? (
          <Card><CardContent className="flex flex-col items-center py-12"><Layers className="h-12 w-12 text-muted-foreground mb-4" /><p className="text-muted-foreground">No breeds found</p></CardContent></Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filteredGlobal.map((breed) => (
              <Card key={breed.id} className="shadow-warm hover:shadow-warm-lg transition-shadow overflow-hidden">
                {/* Image section */}
                <div className="relative h-40 overflow-hidden">
                  {breed.image_url ? (
                    <img 
                      src={breed.image_url} 
                      alt={breed.common_name}
                      className="w-full h-full object-cover transition-transform hover:scale-105"
                      onError={(e) => {
                        (e.target as HTMLImageElement).style.display = 'none';
                      }}
                    />
                  ) : (
                    <div className={`w-full h-full bg-gradient-to-br ${getPlaceholderGradient(breed.species_group)} flex items-center justify-center`}>
                      <div className="text-4xl opacity-60">
                        {breed.species_group === 'Duck' ? '🦆' : 
                         breed.species_group === 'Goose' ? '🪿' : 
                         breed.species_group === 'Turkey' ? '🦃' : '🐔'}
                      </div>
                    </div>
                  )}

                  {/* Species badge overlay */}
                  <Badge 
                    variant="secondary" 
                    className="absolute top-2 left-2 text-xs bg-background/80 backdrop-blur-sm"
                  >
                    {breed.species_group}
                  </Badge>
                </div>

                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1">
                      <CardTitle className="font-heading text-lg">{breed.common_name}</CardTitle>
                      <CardDescription>{breed.primary_purpose || 'General purpose'}</CardDescription>
                    </div>
                    <EggIcon color={breed.egg_shell_color} size="lg" />
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  {/* Egg info row */}
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    {breed.egg_size && (
                      <Badge variant="outline" className="text-xs font-normal">
                        {breed.egg_size}
                      </Badge>
                    )}
                    {breed.eggs_per_year_estimate && (
                      <span className="text-muted-foreground flex items-center gap-1">
                        <EggIcon color={breed.egg_shell_color} size="sm" />
                        ~{breed.eggs_per_year_estimate}/yr
                      </span>
                    )}
                  </div>

                  {/* Badges row */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {breed.beginner_friendly && (
                      <Badge variant="secondary" className="text-xs bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">
                        <Baby className="h-3 w-3 mr-1" />Beginner
                      </Badge>
                    )}
                    {breed.child_friendly && (
                      <Badge variant="secondary" className="text-xs bg-pink-100 text-pink-700 dark:bg-pink-900/30 dark:text-pink-400">
                        <Heart className="h-3 w-3 mr-1" />Kid-friendly
                      </Badge>
                    )}
                    {breed.noise_level && (
                      <span className="flex items-center gap-1 text-xs text-muted-foreground">
                        {getNoiseIcon(breed.noise_level)}
                        {breed.noise_level}
                      </span>
                    )}
                  </div>

                  {/* Temperament */}
                  {breed.temperament_summary && (
                    <p className="text-xs text-muted-foreground line-clamp-2" title={breed.temperament_summary}>
                      {breed.temperament_summary}
                    </p>
                  )}

                  <div className="flex gap-2 mt-2">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setSubmitPhotoBreed({ id: breed.id, name: breed.common_name })}
                      className="text-xs px-2"
                    >
                      <Camera className="h-3.5 w-3.5 mr-1" />Photo
                    </Button>
                  </div>

                  {farmBreeds.some(fb => fb.global_breed_id === breed.id) ? (
                    <Button size="sm" disabled className="w-full">Added</Button>
                  ) : !canAddBreed ? (
                    <Button 
                      size="sm" 
                      variant="outline"
                      onClick={() => setUpgradeDialogOpen(true)}
                      className="w-full mt-2"
                    >
                      <Lock className="h-3.5 w-3.5 mr-1.5" />Limit Reached
                    </Button>
                  ) : (
                    <Button size="sm" onClick={() => addBreedToFarm(breed.id)} className="w-full mt-2">
                      Add to Farm
                    </Button>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        <UpgradeDialog
          open={upgradeDialogOpen}
          onOpenChange={setUpgradeDialogOpen}
          featureName={getFeatureName(FEATURE_KEYS.breeds)}
          pricing={getPricing(FEATURE_KEYS.breeds)}
        />

        {submitPhotoBreed && (
          <BreedImageSubmission
            breedId={submitPhotoBreed.id}
            breedName={submitPhotoBreed.name}
            open={!!submitPhotoBreed}
            onOpenChange={(open) => !open && setSubmitPhotoBreed(null)}
          />
        )}
      </div>
    </AppLayout>
  );
}
