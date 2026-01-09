import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { EggIcon } from '@/components/EggIcon';
import { Progress } from '@/components/ui/progress';
import { 
  Scale, Cake, Heart, Flame, Smile, Baby, Bird, 
  Crown, Shield, Sparkles, TreePine, Award, Zap
} from 'lucide-react';
import { differenceInMonths, differenceInYears, differenceInDays, parseISO, format } from 'date-fns';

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
  last_health_check_date: string | null;
  pedigree_dam_bird_id: string | null;
  pedigree_sire_bird_id: string | null;
  farm_breeds?: {
    local_name: string | null;
    species_group: string | null;
    egg_size: string | null;
    eggs_per_year_estimate: number | null;
    global_breeds?: {
      common_name: string;
      egg_shell_color: string | null;
      egg_size: string | null;
      conservation_status: string | null;
      eggs_per_year_estimate: number | null;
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

// Helper: Format age with friendly display
function formatAge(hatchDate: string | null | undefined): string | null {
  if (!hatchDate) return null;
  const date = parseISO(hatchDate);
  const years = differenceInYears(new Date(), date);
  const months = differenceInMonths(new Date(), date) % 12;
  
  if (years > 0) {
    return months > 0 ? `${years}y ${months}mo` : `${years} years`;
  }
  if (months > 0) return `${months} months`;
  return 'Just hatched';
}

// Helper: Get sex display info
function getSexDisplay(sex: string): { icon: string; label: string; color: string } {
  switch (sex?.toLowerCase()) {
    case 'male': case 'm': return { icon: '♂', label: 'Male', color: 'text-blue-500' };
    case 'female': case 'f': return { icon: '♀', label: 'Female', color: 'text-pink-500' };
    default: return { icon: '?', label: 'Unsexed', color: 'text-muted-foreground' };
  }
}

// Helper: Get rarity badge based on conservation status
function getRarityBadge(conservationStatus: string | null): { 
  label: string; 
  color: string; 
  bgColor: string; 
  glow: string;
  icon: typeof Crown;
} {
  switch (conservationStatus?.toLowerCase()) {
    case 'threatened':
    case 'critical':
      return { 
        label: 'Legendary', 
        color: 'text-purple-100', 
        bgColor: 'bg-gradient-to-br from-purple-600 to-purple-800',
        glow: 'shadow-lg shadow-purple-500/50',
        icon: Crown
      };
    case 'watch':
      return { 
        label: 'Rare', 
        color: 'text-amber-100', 
        bgColor: 'bg-gradient-to-br from-amber-500 to-amber-700',
        glow: 'shadow-lg shadow-amber-500/40',
        icon: Sparkles
      };
    case 'recovering':
      return { 
        label: 'Uncommon', 
        color: 'text-slate-100', 
        bgColor: 'bg-gradient-to-br from-slate-400 to-slate-600',
        glow: 'shadow-md shadow-slate-400/30',
        icon: Shield
      };
    default:
      return { 
        label: 'Common', 
        color: 'text-orange-100', 
        bgColor: 'bg-gradient-to-br from-orange-400 to-orange-600',
        glow: 'shadow-md shadow-orange-400/30',
        icon: Award
      };
  }
}

// Helper: Get egg size power level (0-100)
function getEggSizePowerLevel(eggSize: string | null): { level: number; label: string } {
  switch (eggSize?.toLowerCase()) {
    case 'jumbo': return { level: 100, label: 'JUMBO' };
    case 'extra large': return { level: 85, label: 'XL' };
    case 'large': return { level: 70, label: 'LARGE' };
    case 'medium': return { level: 50, label: 'MED' };
    case 'small': return { level: 30, label: 'SMALL' };
    default: return { level: 0, label: 'N/A' };
  }
}

// Helper: Check if bird has heritage (pedigree)
function hasHeritage(damId: string | null, sireId: string | null): boolean {
  return !!(damId || sireId);
}

// Helper: Check if bird is verified healthy
function isVerifiedHealthy(healthStatus: string | null, lastCheckDate: string | null): boolean {
  if (healthStatus?.toLowerCase() !== 'healthy') return false;
  if (!lastCheckDate) return healthStatus?.toLowerCase() === 'healthy';
  
  const daysSinceCheck = differenceInDays(new Date(), parseISO(lastCheckDate));
  return daysSinceCheck <= 30;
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
            current_weight_kg, hatch_date, last_health_check_date,
            pedigree_dam_bird_id, pedigree_sire_bird_id,
            farm_breeds (
              local_name, species_group, egg_size, eggs_per_year_estimate,
              global_breeds (
                common_name, egg_shell_color, egg_size, conservation_status,
                eggs_per_year_estimate, beginner_friendly, 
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

  // Derived data
  const primaryPhoto = bird.bird_profile_media?.find((m) => m.is_primary) || bird.bird_profile_media?.[0];
  const breedName = bird.farm_breeds?.local_name || bird.farm_breeds?.global_breeds?.common_name || 'Unknown Breed';
  const eggColor = bird.farm_breeds?.global_breeds?.egg_shell_color;
  const eggSize = bird.farm_breeds?.global_breeds?.egg_size || bird.farm_breeds?.egg_size;
  const conservationStatus = bird.farm_breeds?.global_breeds?.conservation_status;
  const eggsPerYear = bird.farm_breeds?.global_breeds?.eggs_per_year_estimate || bird.farm_breeds?.eggs_per_year_estimate;
  const age = formatAge(bird.hatch_date);
  const sexInfo = getSexDisplay(bird.sex);
  const isTopProducer = (bird.eggs_total_lifetime || 0) > 200;
  const bandColorClass = bird.band_color ? BAND_COLORS[bird.band_color.toLowerCase()] || 'bg-gray-400' : null;
  
  // Trading Card stats
  const rarityInfo = getRarityBadge(conservationStatus);
  const eggPower = getEggSizePowerLevel(eggSize);
  const hasPedigree = hasHeritage(bird.pedigree_dam_bird_id, bird.pedigree_sire_bird_id);
  const healthyVerified = isVerifiedHealthy(bird.health_status, bird.last_health_check_date);

  const RarityIcon = rarityInfo.icon;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 py-6 px-4">
      <div className="max-w-md mx-auto">
        {/* Trading Card */}
        <div className="relative">
          {/* Card Glow Effect based on Rarity */}
          <div className={`absolute -inset-1 ${rarityInfo.bgColor} rounded-2xl blur-sm opacity-50`} />
          
          <Card className="relative shadow-2xl overflow-hidden border-2 border-white/10 bg-gradient-to-br from-slate-800 to-slate-900">
            {/* Band Color Ribbon */}
            {bandColorClass && (
              <div className="absolute top-0 left-0 z-20">
                <div className={`w-16 h-16 ${bandColorClass} opacity-90`} 
                     style={{ clipPath: 'polygon(0 0, 100% 0, 0 100%)' }} />
              </div>
            )}

            {/* Rarity Badge - Top Right */}
            <div className="absolute top-3 right-3 z-20">
              <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full ${rarityInfo.bgColor} ${rarityInfo.glow}`}>
                <RarityIcon className={`h-3.5 w-3.5 ${rarityInfo.color}`} />
                <span className={`text-xs font-bold uppercase tracking-wide ${rarityInfo.color}`}>
                  {rarityInfo.label}
                </span>
              </div>
            </div>

            {/* Photo Section */}
            <div className="relative aspect-[4/3] bg-muted">
              {primaryPhoto ? (
                <img 
                  src={primaryPhoto.storage_url} 
                  alt={bird.display_name || bird.leg_band_id || 'Bird'}
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                    const fallback = e.currentTarget.nextElementSibling as HTMLElement;
                    if (fallback) fallback.style.display = 'flex';
                  }}
                />
              ) : null}
              <div 
                className="w-full h-full items-center justify-center bg-gradient-to-br from-primary/20 to-accent/20"
                style={{ display: primaryPhoto ? 'none' : 'flex' }}
              >
                <span className="text-8xl">🐔</span>
              </div>
              
              {/* Gradient overlay */}
              <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-slate-900/20 to-transparent" />
              
              {/* Name overlay */}
              <div className="absolute bottom-3 left-4 right-4">
                <div className="flex items-end justify-between">
                  <div>
                    <h1 className="font-heading font-bold text-2xl text-white drop-shadow-lg">
                      {bird.display_name || bird.leg_band_id || 'Unnamed Bird'}
                    </h1>
                    <p className="text-white/70 text-sm">{breedName}</p>
                  </div>
                  <Badge 
                    variant={bird.current_status === 'active' ? 'default' : 'secondary'}
                    className={`${bird.current_status === 'active' ? 'bg-green-500/90 shadow-lg shadow-green-500/30' : 'bg-slate-600'} uppercase text-xs font-bold`}
                  >
                    {bird.current_status}
                  </Badge>
                </div>
              </div>
            </div>

            {/* Egg Production Section */}
            <div className="bg-gradient-to-r from-amber-500/10 via-orange-500/10 to-amber-500/10 border-y border-white/5 p-4">
              <div className="flex items-center gap-2 mb-3">
                <Zap className="h-4 w-4 text-amber-400" />
                <h3 className="text-sm font-bold text-white/90 uppercase tracking-wide">Egg Production</h3>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                {/* Egg Color & Count */}
                <div className="flex items-center gap-3">
                  <div className="relative">
                    <EggIcon color={eggColor} size="lg" />
                    <div className="absolute -bottom-1 -right-1 bg-slate-800 rounded-full px-1.5 py-0.5">
                      <span className="text-[10px] font-bold text-amber-400">
                        {bird.eggs_total_lifetime || 0}
                      </span>
                    </div>
                  </div>
                  <div>
                    <p className="text-white font-bold text-lg">{bird.eggs_total_lifetime || 0}</p>
                    <p className="text-white/50 text-xs">Total Eggs</p>
                  </div>
                </div>

                {/* Egg Size Power Level */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs text-white/50">Power Level</span>
                    <span className="text-xs font-bold text-amber-400">{eggPower.label}</span>
                  </div>
                  <div className="relative">
                    <Progress 
                      value={eggPower.level} 
                      className="h-3 bg-slate-700"
                    />
                    <div 
                      className="absolute inset-0 bg-gradient-to-r from-amber-500 to-orange-500 rounded-full transition-all duration-500"
                      style={{ width: `${eggPower.level}%` }}
                    />
                  </div>
                  {eggsPerYear && (
                    <p className="text-[10px] text-white/40 mt-1">~{eggsPerYear} eggs/year potential</p>
                  )}
                </div>
              </div>

              {/* Egg Color Display */}
              {eggColor && (
                <div className="mt-3 flex items-center gap-2">
                  <EggIcon color={eggColor} size="sm" />
                  <span className="text-xs text-white/60">Lays {eggColor} eggs</span>
                </div>
              )}
            </div>

            {/* Attributes Grid */}
            <div className="grid grid-cols-3 gap-2 p-4 bg-slate-800/50">
              {/* Rarity */}
              <div className={`text-center p-3 rounded-lg ${rarityInfo.bgColor} ${rarityInfo.glow}`}>
                <RarityIcon className={`h-5 w-5 mx-auto mb-1 ${rarityInfo.color}`} />
                <p className={`text-xs font-bold ${rarityInfo.color}`}>{rarityInfo.label}</p>
                <p className="text-[10px] text-white/50">Rarity</p>
              </div>

              {/* Heritage */}
              <div className={`text-center p-3 rounded-lg ${hasPedigree ? 'bg-gradient-to-br from-emerald-600 to-emerald-800 shadow-md shadow-emerald-500/30' : 'bg-slate-700'}`}>
                <TreePine className={`h-5 w-5 mx-auto mb-1 ${hasPedigree ? 'text-emerald-200' : 'text-slate-400'}`} />
                <p className={`text-xs font-bold ${hasPedigree ? 'text-emerald-100' : 'text-slate-400'}`}>
                  {hasPedigree ? 'Pedigreed' : 'Unknown'}
                </p>
                <p className="text-[10px] text-white/50">Heritage</p>
              </div>

              {/* Health */}
              <div className={`text-center p-3 rounded-lg ${healthyVerified ? 'bg-gradient-to-br from-green-600 to-green-800 shadow-md shadow-green-500/30' : 'bg-slate-700'}`}>
                <Heart className={`h-5 w-5 mx-auto mb-1 ${healthyVerified ? 'text-green-200' : 'text-slate-400'}`} />
                <p className={`text-xs font-bold ${healthyVerified ? 'text-green-100' : 'text-slate-400'}`}>
                  {healthyVerified ? 'Verified' : 'Unverified'}
                </p>
                <p className="text-[10px] text-white/50">Health</p>
              </div>
            </div>

            {/* Traits Badges */}
            <CardContent className="pt-3 pb-4 space-y-3">
              <div className="flex flex-wrap gap-2">
                {/* Sex Badge */}
                <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-700/50 border border-slate-600`}>
                  <span className={`text-lg font-bold ${sexInfo.color}`}>{sexInfo.icon}</span>
                  <span className="text-xs text-white/80">{sexInfo.label}</span>
                </div>

                {/* Band Color */}
                {bird.band_color && (
                  <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-700/50 border border-slate-600">
                    <div className={`w-3 h-3 rounded-full ${bandColorClass}`} />
                    <span className="text-xs text-white/80 capitalize">{bird.band_color}</span>
                  </div>
                )}

                {/* Layer Badge */}
                {bird.is_layer && (
                  <Badge className="bg-amber-500/20 text-amber-300 border border-amber-500/30">
                    🥚 Active Layer
                  </Badge>
                )}
                
                {isTopProducer && (
                  <Badge className="bg-gradient-to-r from-orange-500 to-red-500 text-white gap-1 shadow-lg shadow-orange-500/30">
                    <Flame className="h-3 w-3" /> Top Producer
                  </Badge>
                )}
                
                {bird.farm_breeds?.global_breeds?.beginner_friendly && (
                  <Badge className="bg-green-500/20 text-green-300 border border-green-500/30 gap-1">
                    <Smile className="h-3 w-3" /> Beginner Friendly
                  </Badge>
                )}
                
                {bird.farm_breeds?.global_breeds?.child_friendly && (
                  <Badge className="bg-blue-500/20 text-blue-300 border border-blue-500/30 gap-1">
                    <Baby className="h-3 w-3" /> Child Friendly
                  </Badge>
                )}
              </div>

              {/* Details Grid */}
              <div className="grid grid-cols-2 gap-3 pt-2">
                {age && (
                  <div className="flex items-center gap-2 text-white/70">
                    <Cake className="h-4 w-4 text-white/40" />
                    <span className="text-sm">{age}</span>
                  </div>
                )}
                {bird.current_weight_kg && (
                  <div className="flex items-center gap-2 text-white/70">
                    <Scale className="h-4 w-4 text-white/40" />
                    <span className="text-sm">{bird.current_weight_kg} kg</span>
                  </div>
                )}
              </div>

              {/* Temperament */}
              {bird.farm_breeds?.global_breeds?.temperament_summary && (
                <div className="p-3 bg-slate-700/30 rounded-lg border border-slate-600/50">
                  <p className="text-[10px] uppercase tracking-wide text-white/40 mb-1">Temperament</p>
                  <p className="text-sm text-white/80">{bird.farm_breeds.global_breeds.temperament_summary}</p>
                </div>
              )}
            </CardContent>

            {/* Footer */}
            <div className="bg-slate-900/80 border-t border-white/5 py-3 px-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <img src="/birdbrain-logo.png" alt="BirdBrain" className="h-5 opacity-60" />
                  <span className="text-[10px] text-white/40">BirdBrain Farm Hub</span>
                </div>
                <p className="text-[10px] text-white/30">
                  {bird.farms?.farm_name || 'Unknown Farm'}
                </p>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
