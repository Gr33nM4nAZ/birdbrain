import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EggIcon } from '@/components/EggIcon';
import { ShareProfileDialog } from '@/components/ShareProfileDialog';
import { Pencil, Trash2, Building2, Bird, Flame, Users, Smile, Target, Share2 } from 'lucide-react';

interface FlockBird {
  id: string;
  display_name: string | null;
  eggs_total_lifetime: number | null;
  species_group: string;
  hatch_date: string | null;
  farm_breeds?: {
    local_name?: string | null;
    global_breeds?: {
      common_name: string;
      egg_shell_color?: string | null;
      beginner_friendly?: boolean | null;
    } | null;
  } | null;
  bird_profile_media?: Array<{
    id: string;
    storage_url: string;
    is_primary: boolean;
  }> | null;
}

interface FlockCardProps {
  flock: {
    id: string;
    name: string;
    purpose: string | null;
    notes: string | null;
    housing_id: string | null;
    share_token?: string | null;
    is_publicly_shareable?: boolean;
    housing?: { name: string; type: string } | null;
    flock_media?: Array<{
      id: string;
      storage_url: string;
      is_primary: boolean;
    }> | null;
    farm_birds?: FlockBird[] | null;
  };
  onDelete: (id: string) => void;
  onEdit?: (id: string) => void;
  onShareUpdate?: () => void;
}

const PURPOSE_ICONS: Record<string, { icon: string; color: string }> = {
  'production': { icon: '🥚', color: 'bg-amber-50 text-amber-700 border-amber-200' },
  'egg production': { icon: '🥚', color: 'bg-amber-50 text-amber-700 border-amber-200' },
  'breeding': { icon: '💕', color: 'bg-pink-50 text-pink-700 border-pink-200' },
  'show': { icon: '🏆', color: 'bg-purple-50 text-purple-700 border-purple-200' },
  'pets': { icon: '🐣', color: 'bg-green-50 text-green-700 border-green-200' },
  'meat': { icon: '🍗', color: 'bg-orange-50 text-orange-700 border-orange-200' },
  'dual purpose': { icon: '⭐', color: 'bg-blue-50 text-blue-700 border-blue-200' },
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

export function FlockCard({ flock, onDelete, onEdit, onShareUpdate }: FlockCardProps) {
  const [shareDialogOpen, setShareDialogOpen] = useState(false);
  const [isPublic, setIsPublic] = useState(flock.is_publicly_shareable ?? false);

  const birds = flock.farm_birds || [];
  const birdCount = birds.length;
  const totalEggs = birds.reduce((sum, b) => sum + (b.eggs_total_lifetime || 0), 0);
  
  const breeds = getBreedComposition(birds);
  const species = getSpeciesComposition(birds);
  
  const flockPhoto = flock.flock_media?.find(m => m.is_primary) || flock.flock_media?.[0];
  const fallbackBirdPhoto = birds.find(b => b.bird_profile_media?.length)?.bird_profile_media?.[0];
  const displayPhoto = flockPhoto?.storage_url || fallbackBirdPhoto?.storage_url;
  
  const isHighProducer = totalEggs > 500;
  const purposeInfo = flock.purpose ? PURPOSE_ICONS[flock.purpose.toLowerCase()] : null;
  
  const allBeginnerFriendly = birds.length > 0 && birds.every(
    b => b.farm_breeds?.global_breeds?.beginner_friendly
  );

  return (
    <>
    <Card className="shadow-warm hover:shadow-warm-lg transition-all duration-300 overflow-hidden group relative hover:-translate-y-1">
      {/* Action Buttons */}
      <div className="absolute top-2 right-2 z-20 opacity-0 group-hover:opacity-100 transition-opacity flex gap-1">
        <Button 
          size="icon" 
          variant="secondary" 
          className="h-8 w-8 backdrop-blur-sm bg-background/80"
          onClick={() => setShareDialogOpen(true)}
        >
          <Share2 className="h-4 w-4" />
        </Button>
        {onEdit && (
          <Button 
            size="icon" 
            variant="secondary" 
            className="h-8 w-8 backdrop-blur-sm bg-background/80"
            onClick={() => onEdit(flock.id)}
          >
            <Pencil className="h-4 w-4" />
          </Button>
        )}
        <Button 
          size="icon" 
          variant="secondary" 
          className="h-8 w-8 backdrop-blur-sm bg-background/80 hover:bg-destructive hover:text-destructive-foreground"
          onClick={() => onDelete(flock.id)}
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>

      {/* Photo Section with Gradient Overlay */}
      <div className="relative aspect-video bg-muted">
        {displayPhoto ? (
          <img 
            src={displayPhoto} 
            alt={flock.name}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-primary/10 to-accent/10">
            <Users className="h-16 w-16 text-muted-foreground/50" />
          </div>
        )}
        
        {/* Gradient overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
        
        {/* Purpose Badge */}
        {purposeInfo && (
          <div className="absolute top-2 left-2">
            <Badge variant="outline" className={`${purposeInfo.color} backdrop-blur-sm`}>
              {purposeInfo.icon} {flock.purpose}
            </Badge>
          </div>
        )}
        
        {/* Name overlay on photo */}
        <div className="absolute bottom-2 left-3 text-white">
          <h3 className="font-heading font-bold text-xl drop-shadow-lg leading-tight">
            {flock.name}
          </h3>
        </div>
      </div>

      {/* Hero Stats Bar */}
      <div className="flex items-center justify-around py-2.5 px-3 bg-muted/50 border-b border-border/50">
        {/* Bird Count */}
        <div className="flex items-center gap-1.5 text-center">
          <Bird className="h-4 w-4 text-primary" />
          <span className="font-bold text-sm">{birdCount}</span>
          <span className="text-xs text-muted-foreground">birds</span>
        </div>
        
        {/* Total Eggs */}
        <div className="flex items-center gap-1.5 text-center">
          <EggIcon size="sm" />
          <span className="font-bold text-sm">{totalEggs.toLocaleString()}</span>
          <span className="text-xs text-muted-foreground">eggs</span>
        </div>
        
        {/* Housing */}
        {flock.housing && (
          <div className="flex items-center gap-1 text-center text-muted-foreground">
            <Building2 className="h-3.5 w-3.5" />
            <span className="text-xs font-medium truncate max-w-[80px]">{flock.housing.name}</span>
          </div>
        )}
      </div>

      {/* Info Section */}
      <CardContent className="pt-3 pb-3 space-y-2.5">
        {/* Species Types Row */}
        {species.length > 0 && (
          <div className="flex items-center gap-2 flex-wrap">
            {species.map(({ species: s, count }) => (
              <div key={s} className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-muted text-xs">
                <span>{SPECIES_ICONS[s] || '🐦'}</span>
                <span className="capitalize">{s}</span>
                <span className="text-muted-foreground">×{count}</span>
              </div>
            ))}
          </div>
        )}

        {/* Breed Composition */}
        {breeds.length > 0 && (
          <div className="space-y-1">
            {breeds.slice(0, 3).map(({ breed, percentage, eggColor }) => (
              <div key={breed} className="flex items-center gap-2">
                {eggColor && <EggIcon color={eggColor} size="xs" />}
                <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-gradient-to-r from-primary to-primary/70 rounded-full transition-all"
                    style={{ width: `${percentage}%` }}
                  />
                </div>
                <span className="text-xs text-muted-foreground w-20 truncate">{breed}</span>
                <span className="text-xs font-medium w-8 text-right">{percentage}%</span>
              </div>
            ))}
            {breeds.length > 3 && (
              <p className="text-xs text-muted-foreground">+{breeds.length - 3} more breeds</p>
            )}
          </div>
        )}

        {/* Bottom Flair Row */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          {/* High Producer Badge */}
          {isHighProducer && (
            <Badge className="bg-gradient-to-r from-orange-500 to-red-500 text-white text-xs gap-1">
              <Flame className="h-3 w-3" /> Top Flock
            </Badge>
          )}
          
          {/* Beginner Friendly */}
          {allBeginnerFriendly && (
            <Badge variant="outline" className="text-xs bg-green-50 text-green-700 border-green-200 gap-1">
              <Smile className="h-3 w-3" /> Easy Care
            </Badge>
          )}
          
          {/* Breeding indicator */}
          {flock.purpose?.toLowerCase().includes('breed') && birdCount >= 2 && (
            <Badge variant="outline" className="text-xs bg-pink-50 text-pink-700 border-pink-200 gap-1">
              <Target className="h-3 w-3" /> Breeding Ready
            </Badge>
          )}
        </div>
      </CardContent>
    </Card>
    
    <ShareProfileDialog
      open={shareDialogOpen}
      onOpenChange={setShareDialogOpen}
      type="flock"
      id={flock.id}
      name={flock.name}
      shareToken={flock.share_token ?? null}
      isPubliclyShareable={isPublic}
      onVisibilityChange={(val) => {
        setIsPublic(val);
        onShareUpdate?.();
      }}
    />
    </>
  );
}