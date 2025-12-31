import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { EggIcon } from '@/components/EggIcon';
import { Bird, Users, Building2, Flame, Smile } from 'lucide-react';

interface FlockBird {
  id: string;
  display_name: string | null;
  eggs_total_lifetime: number | null;
  species_group: string;
  farm_breeds?: {
    local_name: string | null;
    global_breeds?: {
      common_name: string;
      egg_shell_color: string | null;
      beginner_friendly: boolean | null;
    } | null;
  } | null;
}

interface PublicFlock {
  id: string;
  name: string;
  purpose: string | null;
  notes: string | null;
  housing?: { name: string; type: string } | null;
  flock_media?: Array<{
    id: string;
    storage_url: string;
    is_primary: boolean;
  }> | null;
  farm_birds?: FlockBird[] | null;
  farms?: {
    farm_name: string;
  } | null;
}

const PURPOSE_DISPLAY: Record<string, { icon: string; label: string; color: string }> = {
  'production': { icon: '🥚', label: 'Egg Production', color: 'bg-amber-50 text-amber-700 border-amber-200' },
  'egg production': { icon: '🥚', label: 'Egg Production', color: 'bg-amber-50 text-amber-700 border-amber-200' },
  'breeding': { icon: '💕', label: 'Breeding', color: 'bg-pink-50 text-pink-700 border-pink-200' },
  'show': { icon: '🏆', label: 'Show Birds', color: 'bg-purple-50 text-purple-700 border-purple-200' },
  'pets': { icon: '🐣', label: 'Pets', color: 'bg-green-50 text-green-700 border-green-200' },
  'meat': { icon: '🍗', label: 'Meat Production', color: 'bg-orange-50 text-orange-700 border-orange-200' },
  'dual purpose': { icon: '⭐', label: 'Dual Purpose', color: 'bg-blue-50 text-blue-700 border-blue-200' },
};

const SPECIES_ICONS: Record<string, string> = {
  'chicken': '🐔',
  'duck': '🦆',
  'turkey': '🦃',
  'goose': '🦢',
  'quail': '🐦',
  'guinea': '🐓',
  'pheasant': '🦚',
};

function getBreedComposition(birds: FlockBird[] | null | undefined): { breed: string; count: number; percentage: number; eggColor?: string }[] {
  if (!birds || birds.length === 0) return [];
  
  const breedCounts = new Map<string, { count: number; eggColor?: string }>();
  
  for (const bird of birds) {
    const breedName = bird.farm_breeds?.local_name || bird.farm_breeds?.global_breeds?.common_name || 'Unknown';
    const eggColor = bird.farm_breeds?.global_breeds?.egg_shell_color;
    const existing = breedCounts.get(breedName);
    breedCounts.set(breedName, { 
      count: (existing?.count || 0) + 1, 
      eggColor: existing?.eggColor || eggColor 
    });
  }
  
  const total = birds.length;
  return Array.from(breedCounts.entries())
    .map(([breed, { count, eggColor }]) => ({
      breed,
      count,
      percentage: Math.round((count / total) * 100),
      eggColor,
    }))
    .sort((a, b) => b.count - a.count);
}

function getSpeciesComposition(birds: FlockBird[] | null | undefined): { species: string; count: number }[] {
  if (!birds || birds.length === 0) return [];
  
  const speciesCounts = new Map<string, number>();
  
  for (const bird of birds) {
    const species = bird.species_group?.toLowerCase() || 'unknown';
    speciesCounts.set(species, (speciesCounts.get(species) || 0) + 1);
  }
  
  return Array.from(speciesCounts.entries())
    .map(([species, count]) => ({ species, count }))
    .sort((a, b) => b.count - a.count);
}

export default function PublicFlockProfile() {
  const { token } = useParams<{ token: string }>();
  const [flock, setFlock] = useState<PublicFlock | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchFlock() {
      if (!token) {
        setError('Invalid share link');
        setLoading(false);
        return;
      }

      try {
        const { data, error: fetchError } = await supabase
          .from('flocks')
          .select(`
            id, name, purpose, notes,
            housing (name, type),
            flock_media (id, storage_url, is_primary),
            farm_birds (
              id, display_name, eggs_total_lifetime, species_group,
              farm_breeds (
                local_name,
                global_breeds (common_name, egg_shell_color, beginner_friendly)
              )
            ),
            farms (farm_name)
          `)
          .eq('share_token', token)
          .eq('is_publicly_shareable', true)
          .single();

        if (fetchError || !data) {
          console.error('Error fetching flock:', fetchError);
          setError('This flock profile is not available or has been made private.');
          setLoading(false);
          return;
        }

        setFlock(data as unknown as PublicFlock);
        
        // Update document title
        document.title = `${data.name} | BirdBrain Farm Hub`;
        
        setLoading(false);
      } catch (err) {
        console.error('Unexpected error:', err);
        setError('Something went wrong loading this profile.');
        setLoading(false);
      }
    }

    fetchFlock();
  }, [token]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-amber-50 via-orange-50 to-yellow-50 flex items-center justify-center">
        <div className="text-center space-y-4">
          <Users className="h-16 w-16 text-primary mx-auto animate-bounce" />
          <p className="text-muted-foreground">Loading flock profile...</p>
        </div>
      </div>
    );
  }

  if (error || !flock) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-amber-50 via-orange-50 to-yellow-50 flex items-center justify-center p-4">
        <Card className="max-w-md w-full">
          <CardContent className="pt-6 text-center space-y-4">
            <Users className="h-16 w-16 text-muted-foreground mx-auto" />
            <h1 className="text-xl font-bold text-foreground">Flock Not Available</h1>
            <p className="text-muted-foreground">{error}</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const birds = flock.farm_birds || [];
  const birdCount = birds.length;
  const totalEggs = birds.reduce((sum, b) => sum + (b.eggs_total_lifetime || 0), 0);
  const breeds = getBreedComposition(birds);
  const species = getSpeciesComposition(birds);
  
  const flockPhoto = flock.flock_media?.find(m => m.is_primary) || flock.flock_media?.[0];
  const isHighProducer = totalEggs > 500;
  const purposeInfo = flock.purpose ? PURPOSE_DISPLAY[flock.purpose.toLowerCase()] : null;
  const allBeginnerFriendly = birds.length > 0 && birds.every(
    b => b.farm_breeds?.global_breeds?.beginner_friendly
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-50 via-orange-50 to-yellow-50 py-8 px-4">
      <div className="max-w-lg mx-auto">
        {/* Header */}
        <div className="text-center mb-6">
          <p className="text-sm text-muted-foreground mb-1">
            Shared from {flock.farms?.farm_name || 'BirdBrain Farm Hub'}
          </p>
          <img src="/birdbrain-logo.png" alt="BirdBrain" className="h-8 mx-auto opacity-70" />
        </div>

        {/* Flock Card */}
        <Card className="shadow-2xl overflow-hidden">
          {/* Photo Section */}
          <div className="relative aspect-video bg-muted">
            {flockPhoto ? (
              <img 
                src={flockPhoto.storage_url} 
                alt={flock.name}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-primary/10 to-accent/10">
                <Users className="h-20 w-20 text-muted-foreground/50" />
              </div>
            )}
            
            {/* Gradient overlay */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
            
            {/* Purpose Badge */}
            {purposeInfo && (
              <div className="absolute top-3 left-3">
                <Badge variant="outline" className={`${purposeInfo.color} backdrop-blur-sm text-sm`}>
                  {purposeInfo.icon} {purposeInfo.label}
                </Badge>
              </div>
            )}
            
            {/* Name overlay */}
            <div className="absolute bottom-4 left-4 text-white">
              <h1 className="font-heading font-bold text-3xl drop-shadow-lg">
                {flock.name}
              </h1>
            </div>
          </div>

          {/* Stats Bar */}
          <div className="grid grid-cols-3 divide-x divide-border bg-muted/50 py-4">
            <div className="text-center">
              <div className="flex items-center justify-center gap-1 mb-1">
                <Bird className="h-5 w-5 text-primary" />
              </div>
              <p className="font-bold text-2xl">{birdCount}</p>
              <p className="text-xs text-muted-foreground">Birds</p>
            </div>
            
            <div className="text-center">
              <div className="flex items-center justify-center gap-1 mb-1">
                <EggIcon size="sm" />
              </div>
              <p className="font-bold text-2xl">{totalEggs.toLocaleString()}</p>
              <p className="text-xs text-muted-foreground">Total Eggs</p>
            </div>
            
            <div className="text-center">
              <div className="flex items-center justify-center gap-1 mb-1">
                <Building2 className="h-5 w-5 text-muted-foreground" />
              </div>
              <p className="font-bold text-lg truncate px-2">{flock.housing?.name || '—'}</p>
              <p className="text-xs text-muted-foreground">Housing</p>
            </div>
          </div>

          {/* Details */}
          <CardContent className="pt-4 space-y-4">
            {/* Species Types */}
            {species.length > 0 && (
              <div className="flex items-center gap-2 flex-wrap">
                {species.map(({ species: s, count }) => (
                  <div key={s} className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-muted text-sm">
                    <span className="text-lg">{SPECIES_ICONS[s] || '🐦'}</span>
                    <span className="capitalize font-medium">{s}</span>
                    <span className="text-muted-foreground">×{count}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Breed Composition */}
            {breeds.length > 0 && (
              <div className="space-y-2">
                <p className="text-sm font-medium text-muted-foreground">Breed Composition</p>
                {breeds.slice(0, 5).map(({ breed, percentage, count, eggColor }) => (
                  <div key={breed} className="flex items-center gap-3">
                    {eggColor && <EggIcon color={eggColor} size="sm" />}
                    <div className="flex-1 h-3 bg-muted rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-gradient-to-r from-primary to-primary/70 rounded-full"
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                    <span className="text-sm w-24 truncate">{breed}</span>
                    <span className="text-sm font-medium w-12 text-right">{count} ({percentage}%)</span>
                  </div>
                ))}
                {breeds.length > 5 && (
                  <p className="text-sm text-muted-foreground">+{breeds.length - 5} more breeds</p>
                )}
              </div>
            )}

            {/* Notes */}
            {flock.notes && (
              <div className="p-3 bg-muted rounded-lg">
                <p className="text-sm text-muted-foreground font-medium mb-1">About this flock</p>
                <p className="text-sm">{flock.notes}</p>
              </div>
            )}

            {/* Badges */}
            <div className="flex flex-wrap gap-2 pt-2">
              {isHighProducer && (
                <Badge className="bg-gradient-to-r from-orange-500 to-red-500 text-white gap-1">
                  <Flame className="h-3 w-3" /> Top Producing Flock
                </Badge>
              )}
              
              {allBeginnerFriendly && (
                <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200 gap-1">
                  <Smile className="h-3 w-3" /> Easy Care Flock
                </Badge>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Footer */}
        <div className="text-center mt-6 text-sm text-muted-foreground">
          <p>Managed with <span className="font-semibold text-primary">BirdBrain Farm Hub</span></p>
        </div>
      </div>
    </div>
  );
}
