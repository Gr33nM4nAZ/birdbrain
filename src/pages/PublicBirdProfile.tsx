import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { EggIcon } from '@/components/EggIcon';
import { Scale, Cake, Heart, Flame, Smile, Baby, Bird } from 'lucide-react';
import { differenceInMonths, differenceInYears, parseISO, format } from 'date-fns';

interface PublicBird {
  id: string;
  display_name: string | null;
  leg_band_id: string | null;
  band_color: string | null;
  sex: string;
  species_group: string;
  current_status: string;
  health_status: string | null;
  is_layer: boolean;
  eggs_total_lifetime: number | null;
  current_weight_kg: number | null;
  hatch_date: string | null;
  farm_breeds?: {
    local_name: string | null;
    species_group: string | null;
    global_breeds?: {
      common_name: string;
      egg_shell_color: string | null;
      beginner_friendly: boolean | null;
      child_friendly: boolean | null;
      temperament_summary: string | null;
    } | null;
  } | null;
  bird_profile_media?: Array<{
    id: string;
    storage_url: string;
    is_primary: boolean;
  }> | null;
  farms?: {
    farm_name: string;
  } | null;
}

function formatAge(hatchDate: string | null | undefined): string | null {
  if (!hatchDate) return null;
  const date = parseISO(hatchDate);
  const years = differenceInYears(new Date(), date);
  const months = differenceInMonths(new Date(), date) % 12;
  
  if (years > 0) {
    return months > 0 ? `${years} years, ${months} months` : `${years} years`;
  }
  if (months > 0) return `${months} months`;
  return 'Just hatched';
}

function getSexDisplay(sex: string): { icon: string; label: string; color: string } {
  switch (sex?.toLowerCase()) {
    case 'male': case 'm': return { icon: '♂', label: 'Male', color: 'text-blue-500' };
    case 'female': case 'f': return { icon: '♀', label: 'Female', color: 'text-pink-500' };
    default: return { icon: '?', label: 'Unsexed', color: 'text-muted-foreground' };
  }
}

const BAND_COLORS: Record<string, string> = {
  red: 'bg-red-500',
  blue: 'bg-blue-500',
  green: 'bg-green-500',
  yellow: 'bg-yellow-400',
  orange: 'bg-orange-500',
  purple: 'bg-purple-500',
  pink: 'bg-pink-500',
  black: 'bg-gray-900',
  white: 'bg-white border border-gray-300',
  silver: 'bg-gray-400',
  gold: 'bg-yellow-500',
};

export default function PublicBirdProfile() {
  const { token } = useParams<{ token: string }>();
  const [bird, setBird] = useState<PublicBird | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchBird() {
      if (!token) {
        setError('Invalid share link');
        setLoading(false);
        return;
      }

      try {
        const { data, error: fetchError } = await supabase
          .from('farm_birds')
          .select(`
            id, display_name, leg_band_id, band_color, sex, species_group,
            current_status, health_status, is_layer, eggs_total_lifetime,
            current_weight_kg, hatch_date,
            farm_breeds (
              local_name, species_group,
              global_breeds (
                common_name, egg_shell_color, beginner_friendly, 
                child_friendly, temperament_summary
              )
            ),
            bird_profile_media (id, storage_url, is_primary),
            farms (farm_name)
          `)
          .eq('share_token', token)
          .eq('is_publicly_shareable', true)
          .single();

        if (fetchError || !data) {
          console.error('Error fetching bird:', fetchError);
          setError('This bird profile is not available or has been made private.');
          setLoading(false);
          return;
        }

        setBird(data as PublicBird);
        
        // Update document title
        const displayName = data.display_name || data.leg_band_id || 'Bird Profile';
        document.title = `${displayName} | BirdBrain Farm Hub`;
        
        setLoading(false);
      } catch (err) {
        console.error('Unexpected error:', err);
        setError('Something went wrong loading this profile.');
        setLoading(false);
      }
    }

    fetchBird();
  }, [token]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-amber-50 via-orange-50 to-yellow-50 flex items-center justify-center">
        <div className="text-center space-y-4">
          <Bird className="h-16 w-16 text-primary mx-auto animate-bounce" />
          <p className="text-muted-foreground">Loading bird profile...</p>
        </div>
      </div>
    );
  }

  if (error || !bird) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-amber-50 via-orange-50 to-yellow-50 flex items-center justify-center p-4">
        <Card className="max-w-md w-full">
          <CardContent className="pt-6 text-center space-y-4">
            <span className="text-6xl">🐔</span>
            <h1 className="text-xl font-bold text-foreground">Profile Not Available</h1>
            <p className="text-muted-foreground">{error}</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const primaryPhoto = bird.bird_profile_media?.find((m) => m.is_primary) || bird.bird_profile_media?.[0];
  const breedName = bird.farm_breeds?.local_name || bird.farm_breeds?.global_breeds?.common_name || 'Unknown Breed';
  const eggColor = bird.farm_breeds?.global_breeds?.egg_shell_color;
  const age = formatAge(bird.hatch_date);
  const sexInfo = getSexDisplay(bird.sex);
  const isTopProducer = (bird.eggs_total_lifetime || 0) > 200;
  const bandColorClass = bird.band_color ? BAND_COLORS[bird.band_color.toLowerCase()] || 'bg-gray-400' : null;

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-50 via-orange-50 to-yellow-50 py-8 px-4">
      <div className="max-w-lg mx-auto">
        {/* Header */}
        <div className="text-center mb-6">
          <p className="text-sm text-muted-foreground mb-1">
            Shared from {bird.farms?.farm_name || 'BirdBrain Farm Hub'}
          </p>
          <img src="/birdbrain-logo.png" alt="BirdBrain" className="h-8 mx-auto opacity-70" />
        </div>

        {/* Bird Card */}
        <Card className="shadow-2xl overflow-hidden">
          {/* Band Color Ribbon */}
          {bandColorClass && (
            <div className="absolute top-0 left-0 z-10">
              <div className={`w-20 h-20 ${bandColorClass} opacity-90`} 
                   style={{ clipPath: 'polygon(0 0, 100% 0, 0 100%)' }} />
            </div>
          )}

          {/* Photo Section */}
          <div className="relative aspect-square bg-muted">
            {primaryPhoto ? (
              <img 
                src={primaryPhoto.storage_url} 
                alt={bird.display_name || bird.leg_band_id || 'Bird'}
                className="w-full h-full object-cover"
                onError={(e) => {
                  // Hide broken image and show fallback
                  e.currentTarget.style.display = 'none';
                  const fallback = e.currentTarget.nextElementSibling as HTMLElement;
                  if (fallback) fallback.style.display = 'flex';
                }}
              />
            ) : null}
            <div 
              className="w-full h-full items-center justify-center bg-gradient-to-br from-primary/10 to-accent/10"
              style={{ display: primaryPhoto ? 'none' : 'flex' }}
            >
              <span className="text-8xl">🐔</span>
            </div>
            
            {/* Gradient overlay */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
            
            {/* Name overlay */}
            <div className="absolute bottom-4 left-4 text-white">
              <h1 className="font-heading font-bold text-3xl drop-shadow-lg">
                {bird.display_name || bird.leg_band_id || 'Unnamed Bird'}
              </h1>
              <p className="text-white/80 text-lg">{breedName}</p>
            </div>

            {/* Status Badge */}
            <div className="absolute bottom-4 right-4">
              <Badge 
                variant={bird.current_status === 'active' ? 'default' : 'secondary'}
                className={`${bird.current_status === 'active' ? 'bg-green-500 shadow-lg shadow-green-500/50' : ''} uppercase font-bold`}
              >
                {bird.current_status}
              </Badge>
            </div>
          </div>

          {/* Stats Bar */}
          <div className="grid grid-cols-3 divide-x divide-border bg-muted/50 py-4">
            <div className="text-center">
              <div className="flex items-center justify-center gap-1 mb-1">
                <EggIcon color={eggColor} size="sm" />
              </div>
              <p className="font-bold text-xl">{bird.eggs_total_lifetime || 0}</p>
              <p className="text-xs text-muted-foreground">Eggs Laid</p>
            </div>
            
            <div className="text-center">
              <div className="flex items-center justify-center gap-1 mb-1">
                <Scale className="h-4 w-4 text-muted-foreground" />
              </div>
              <p className="font-bold text-xl">{bird.current_weight_kg || '—'}</p>
              <p className="text-xs text-muted-foreground">kg Weight</p>
            </div>
            
            <div className="text-center">
              <div className="flex items-center justify-center gap-1 mb-1">
                <Cake className="h-4 w-4 text-muted-foreground" />
              </div>
              <p className="font-bold text-xl">{age || '—'}</p>
              <p className="text-xs text-muted-foreground">Age</p>
            </div>
          </div>

          {/* Details */}
          <CardContent className="pt-4 space-y-4">
            {/* Sex & Layer Status */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className={`text-3xl font-bold ${sexInfo.color}`}>{sexInfo.icon}</span>
                <span className="font-medium">{sexInfo.label}</span>
              </div>
              
              {bird.is_layer && (
                <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200">
                  🥚 Active Layer
                </Badge>
              )}
            </div>

            {/* Hatch Date */}
            {bird.hatch_date && (
              <div className="text-sm text-muted-foreground">
                <span className="font-medium">Hatched:</span> {format(parseISO(bird.hatch_date), 'MMMM d, yyyy')}
              </div>
            )}

            {/* Temperament */}
            {bird.farm_breeds?.global_breeds?.temperament_summary && (
              <div className="p-3 bg-muted rounded-lg">
                <p className="text-sm text-muted-foreground font-medium mb-1">Temperament</p>
                <p className="text-sm">{bird.farm_breeds.global_breeds.temperament_summary}</p>
              </div>
            )}

            {/* Badges */}
            <div className="flex flex-wrap gap-2 pt-2">
              {/* Band Color */}
              {bird.band_color && (
                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-muted text-sm">
                  <div className={`w-4 h-4 rounded-full ${bandColorClass}`} />
                  <span className="capitalize">{bird.band_color} Band</span>
                </div>
              )}
              
              {isTopProducer && (
                <Badge className="bg-gradient-to-r from-orange-500 to-red-500 text-white gap-1">
                  <Flame className="h-3 w-3" /> Top Producer
                </Badge>
              )}
              
              {bird.farm_breeds?.global_breeds?.beginner_friendly && (
                <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200 gap-1">
                  <Smile className="h-3 w-3" /> Beginner Friendly
                </Badge>
              )}
              
              {bird.farm_breeds?.global_breeds?.child_friendly && (
                <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200 gap-1">
                  <Baby className="h-3 w-3" /> Child Friendly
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
