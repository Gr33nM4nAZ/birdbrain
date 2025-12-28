import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useFarm } from '@/hooks/useFarm';
import { AppLayout } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { Plus, Layers, Search, Volume2, VolumeX, Volume1, Baby, Heart, Wand2, Loader2 } from 'lucide-react';
import { EggIcon } from '@/components/EggIcon';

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
  const [globalBreeds, setGlobalBreeds] = useState<any[]>([]);
  const [farmBreeds, setFarmBreeds] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [form, setForm] = useState({ local_name: '', notes: '' });
  const [loadingImages, setLoadingImages] = useState<Set<string>>(new Set());
  const [isSeeding, setIsSeeding] = useState(false);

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

  const handleCustomBreed = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentFarm) return;
    const { error } = await supabase.from('farm_breeds').insert({ farm_id: currentFarm.id, local_name: form.local_name, notes: form.notes, is_custom: true });
    if (error) toast({ variant: 'destructive', title: 'Error', description: error.message });
    else { toast({ title: 'Custom breed created' }); setIsOpen(false); setForm({ local_name: '', notes: '' }); supabase.from('farm_breeds').select('*, global_breeds(common_name, egg_shell_color)').eq('farm_id', currentFarm.id).then(({ data }) => setFarmBreeds(data || [])); }
  };

  const generateImageForBreed = async (breed: any) => {
    setLoadingImages(prev => new Set(prev).add(breed.id));
    
    try {
      const response = await supabase.functions.invoke('generate-breed-image', {
        body: {
          breedName: breed.common_name,
          speciesGroup: breed.species_group,
          characteristics: [breed.recognized_color_varieties, breed.body_shape_notes].filter(Boolean).join(', ')
        }
      });

      if (response.error) throw response.error;

      // Update the breed in database
      await supabase.from('global_breeds').update({ image_url: response.data.imageUrl }).eq('id', breed.id);
      
      // Refresh breeds
      fetchBreeds();
      toast({ title: 'Image generated!', description: `Created image for ${breed.common_name}` });
    } catch (error: any) {
      console.error('Error generating image:', error);
      toast({ variant: 'destructive', title: 'Generation failed', description: error.message || 'Could not generate image' });
    } finally {
      setLoadingImages(prev => {
        const next = new Set(prev);
        next.delete(breed.id);
        return next;
      });
    }
  };

  const seedAllImages = async () => {
    setIsSeeding(true);
    try {
      const response = await supabase.functions.invoke('seed-breed-images', {
        body: { batchSize: 5 }
      });

      if (response.error) throw response.error;

      const data = response.data;
      toast({ 
        title: 'Batch complete', 
        description: `Processed ${data.processed} breeds. ${data.remaining} remaining.` 
      });
      
      // Refresh breeds
      fetchBreeds();
    } catch (error: any) {
      console.error('Error seeding images:', error);
      toast({ variant: 'destructive', title: 'Seeding failed', description: error.message || 'Could not seed images' });
    } finally {
      setIsSeeding(false);
    }
  };

  const filteredGlobal = globalBreeds.filter(b => b.common_name?.toLowerCase().includes(search.toLowerCase()));
  const breedsWithoutImages = globalBreeds.filter(b => !b.image_url).length;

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
          <div className="flex gap-2">
            {breedsWithoutImages > 0 && (
              <Button 
                variant="outline" 
                onClick={seedAllImages} 
                disabled={isSeeding}
                className="gap-2"
              >
                {isSeeding ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
                Generate Images ({breedsWithoutImages})
              </Button>
            )}
            <Dialog open={isOpen} onOpenChange={setIsOpen}>
              <DialogTrigger asChild><Button variant="outline"><Plus className="h-4 w-4 mr-2" />Custom Breed</Button></DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>Create Custom Breed</DialogTitle></DialogHeader>
                <form onSubmit={handleCustomBreed} className="space-y-4">
                  <div><Label>Breed Name *</Label><Input value={form.local_name} onChange={(e) => setForm({...form, local_name: e.target.value})} required /></div>
                  <div><Label>Notes</Label><Textarea value={form.notes} onChange={(e) => setForm({...form, notes: e.target.value})} /></div>
                  <Button type="submit" className="w-full">Create</Button>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        {farmBreeds.length > 0 && (
          <Card className="shadow-warm">
            <CardHeader><CardTitle className="font-heading">Your Farm Breeds</CardTitle></CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {farmBreeds.map((b) => (
                <Badge key={b.id} variant="secondary" className="text-sm py-1 px-3 flex items-center gap-1.5">
                  {b.global_breeds?.egg_shell_color && <EggIcon color={b.global_breeds.egg_shell_color} size="sm" />}
                  {b.local_name || b.global_breeds?.common_name}
                  {b.is_custom && <span className="ml-1 text-xs">(custom)</span>}
                </Badge>
              ))}
            </CardContent>
          </Card>
        )}

        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search global breeds..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
        </div>

        {filteredGlobal.length === 0 ? (
          <Card><CardContent className="flex flex-col items-center py-12"><Layers className="h-12 w-12 text-muted-foreground mb-4" /><p className="text-muted-foreground">No breeds found</p></CardContent></Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filteredGlobal.map((breed) => (
              <Card key={breed.id} className="shadow-warm hover:shadow-warm-lg transition-shadow overflow-hidden">
                {/* Image section */}
                <div className="relative h-40 overflow-hidden">
                  {loadingImages.has(breed.id) ? (
                    <div className={`w-full h-full bg-gradient-to-br ${getPlaceholderGradient(breed.species_group)} flex items-center justify-center`}>
                      <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                    </div>
                  ) : breed.image_url ? (
                    <img 
                      src={breed.image_url} 
                      alt={breed.common_name}
                      className="w-full h-full object-cover transition-transform hover:scale-105"
                      onError={(e) => {
                        // Fallback to placeholder on error
                        (e.target as HTMLImageElement).style.display = 'none';
                        (e.target as HTMLImageElement).nextElementSibling?.classList.remove('hidden');
                      }}
                    />
                  ) : null}
                  
                  {/* Placeholder fallback */}
                  {!breed.image_url && !loadingImages.has(breed.id) && (
                    <div 
                      className={`w-full h-full bg-gradient-to-br ${getPlaceholderGradient(breed.species_group)} flex flex-col items-center justify-center cursor-pointer group`}
                      onClick={() => generateImageForBreed(breed)}
                    >
                      <div className="text-4xl mb-2 opacity-60">
                        {breed.species_group === 'Duck' ? '🦆' : 
                         breed.species_group === 'Goose' ? '🪿' : 
                         breed.species_group === 'Turkey' ? '🦃' : '🐔'}
                      </div>
                      <span className="text-xs text-muted-foreground group-hover:text-foreground transition-colors flex items-center gap-1">
                        <Wand2 className="h-3 w-3" /> Click to generate
                      </span>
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

                  <Button 
                    size="sm" 
                    onClick={() => addBreedToFarm(breed.id)} 
                    disabled={farmBreeds.some(fb => fb.global_breed_id === breed.id)}
                    className="w-full mt-2"
                  >
                    {farmBreeds.some(fb => fb.global_breed_id === breed.id) ? 'Added' : 'Add to Farm'}
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
