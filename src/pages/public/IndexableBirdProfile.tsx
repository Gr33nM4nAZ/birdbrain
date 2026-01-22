import { useEffect, useState, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { toPng } from 'html-to-image';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EggIcon } from '@/components/EggIcon';
import { Progress } from '@/components/ui/progress';
import { ImageLightbox } from '@/components/ImageLightbox';
import { JsonLd } from '@/components/seo/JsonLd';
import { toast } from 'sonner';
import { 
  Scale, Cake, Heart, Flame, Smile, Baby, Bird, 
  Crown, Shield, Sparkles, TreePine, Award, Zap,
  Volume2, VolumeX, Leaf, Snowflake, Sun, Globe, Star,
  Feather, Trophy, Target, Download, FileImage, ArrowLeft
} from 'lucide-react';
import { differenceInMonths, differenceInYears, differenceInDays, parseISO } from 'date-fns';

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
  public_slug: string | null;
  offspring_count?: number;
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
      origin_region: string | null;
      strain_type: string | null;
      foraging_ability: string | null;
      noise_level: string | null;
      flight_ability: string | null;
      heat_tolerance: string | null;
      cold_tolerance: string | null;
      broodiness_tendency: string | null;
      general_hardiness: string | null;
      avg_user_rating_temperament: number | null;
      avg_user_rating_hardiness: number | null;
      avg_user_rating_productivity: number | null;
    } | null;
  } | null;
  bird_profile_media?: Array<{
    id: string;
    storage_url: string;
    is_primary: boolean;
    position_x?: number | null;
    position_y?: number | null;
  }> | null;
  farms?: {
    farm_name: string;
  } | null;
}

// Country flags for origin regions
const ORIGIN_FLAGS: Record<string, string> = {
  'usa': '🇺🇸', 'united states': '🇺🇸', 'america': '🇺🇸',
  'italy': '🇮🇹', 'italian': '🇮🇹',
  'england': '🇬🇧', 'uk': '🇬🇧', 'britain': '🇬🇧',
  'france': '🇫🇷', 'french': '🇫🇷',
  'germany': '🇩🇪', 'german': '🇩🇪',
  'holland': '🇳🇱', 'netherlands': '🇳🇱', 'dutch': '🇳🇱',
  'china': '🇨🇳', 'chinese': '🇨🇳',
  'australia': '🇦🇺', 'australian': '🇦🇺',
  'canada': '🇨🇦', 'canadian': '🇨🇦',
  'asia': '🌏', 'indonesia': '🇮🇩', 'japan': '🇯🇵',
  'india': '🇮🇳', 'africa': '🌍', 'europe': '🇪🇺',
  'south america': '🌎', 'wales': '🏴󠁧󠁢󠁷󠁬󠁳󠁿',
};

function getOriginFlag(region: string | null): string {
  if (!region) return '🌐';
  const lower = region.toLowerCase();
  for (const [key, flag] of Object.entries(ORIGIN_FLAGS)) {
    if (lower.includes(key)) return flag;
  }
  return '🌐';
}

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

function getSexDisplay(sex: string): { icon: string; label: string; color: string } {
  switch (sex?.toLowerCase()) {
    case 'male': case 'm': return { icon: '♂', label: 'Male', color: 'text-blue-500' };
    case 'female': case 'f': return { icon: '♀', label: 'Female', color: 'text-pink-500' };
    default: return { icon: '?', label: 'Unsexed', color: 'text-muted-foreground' };
  }
}

function getRarityBadge(conservationStatus: string | null): { 
  label: string; 
  color: string; 
  bgColor: string; 
  glow: string;
  borderClass: string;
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
        borderClass: 'border-purple-400 animate-pulse',
        icon: Crown
      };
    case 'watch':
      return { 
        label: 'Rare', 
        color: 'text-amber-100', 
        bgColor: 'bg-gradient-to-br from-amber-500 to-amber-700',
        glow: 'shadow-lg shadow-amber-500/40',
        borderClass: 'border-amber-400',
        icon: Sparkles
      };
    case 'recovering':
      return { 
        label: 'Uncommon', 
        color: 'text-slate-100', 
        bgColor: 'bg-gradient-to-br from-slate-400 to-slate-600',
        glow: 'shadow-md shadow-slate-400/30',
        borderClass: 'border-slate-400',
        icon: Shield
      };
    default:
      return { 
        label: 'Common', 
        color: 'text-orange-100', 
        bgColor: 'bg-gradient-to-br from-orange-400 to-orange-600',
        glow: 'shadow-md shadow-orange-400/30',
        borderClass: 'border-orange-400',
        icon: Award
      };
  }
}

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

function getRatingFromText(rating: string | null): number {
  if (!rating) return 50;
  switch (rating.toLowerCase()) {
    case 'excellent': case 'very high': case 'extreme': return 100;
    case 'very good': case 'high': return 80;
    case 'good': case 'moderate': case 'medium': return 60;
    case 'fair': case 'average': case 'variable': return 50;
    case 'low': case 'poor': return 30;
    case 'none': case 'non-setters': return 10;
    default: return 50;
  }
}

function hasHeritage(damId: string | null, sireId: string | null): boolean {
  return !!(damId || sireId);
}

function isVerifiedHealthy(healthStatus: string | null, lastCheckDate: string | null): boolean {
  if (healthStatus?.toLowerCase() !== 'healthy') return false;
  if (!lastCheckDate) return healthStatus?.toLowerCase() === 'healthy';
  
  const daysSinceCheck = differenceInDays(new Date(), parseISO(lastCheckDate));
  return daysSinceCheck <= 30;
}

function isOneYearOld(hatchDate: string | null): boolean {
  if (!hatchDate) return false;
  return differenceInYears(new Date(), parseISO(hatchDate)) >= 1;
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

function StatBar({ label, value, icon: Icon, color }: { label: string; value: number; icon: typeof Zap; color: string }) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Icon className={`h-3 w-3 ${color}`} />
          <span className="text-[10px] text-white/60 uppercase tracking-wide">{label}</span>
        </div>
        <span className="text-[10px] font-bold text-white/80">{value}</span>
      </div>
      <div className="h-2 bg-slate-700 rounded-full overflow-hidden">
        <div 
          className={`h-full rounded-full transition-all duration-1000 ease-out ${color.replace('text-', 'bg-')}`}
          style={{ width: `${value}%` }}
        />
      </div>
    </div>
  );
}

export default function IndexableBirdProfile() {
  const { slug } = useParams<{ slug: string }>();
  const [bird, setBird] = useState<PublicBird | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    async function fetchBird() {
      if (!slug) {
        setError('Invalid bird profile');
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
            pedigree_dam_bird_id, pedigree_sire_bird_id, public_slug,
            farm_breeds (
              local_name, species_group, egg_size, eggs_per_year_estimate,
              global_breeds (
                common_name, egg_shell_color, egg_size, conservation_status,
                eggs_per_year_estimate, beginner_friendly, child_friendly, 
                temperament_summary, origin_region, strain_type,
                foraging_ability, noise_level, flight_ability,
                heat_tolerance, cold_tolerance, broodiness_tendency,
                general_hardiness, avg_user_rating_temperament,
                avg_user_rating_hardiness, avg_user_rating_productivity
              )
            ),
            bird_profile_media (id, storage_url, is_primary, position_x, position_y),
            farms (farm_name)
          `)
          .eq('public_slug', slug)
          .eq('is_public_indexable', true)
          .eq('is_publicly_shareable', true)
          .single();

        if (fetchError || !data) {
          setError('This bird profile is not available or has been made private.');
          setLoading(false);
          return;
        }

        // For male birds, fetch offspring count
        let offspringCount = 0;
        const isMale = data.sex?.toLowerCase() === 'male' || data.sex?.toLowerCase() === 'm';
        if (isMale) {
          const { count } = await supabase
            .from('farm_birds')
            .select('*', { count: 'exact', head: true })
            .eq('pedigree_sire_bird_id', data.id);
          offspringCount = count || 0;
        }

        setBird({ ...data, offspring_count: offspringCount } as PublicBird);
        
        const displayName = data.display_name || data.leg_band_id || 'Bird Profile';
        document.title = `${displayName} | BirdBrain Research Database`;
        
        setLoading(false);
      } catch (err) {
        console.error('Unexpected error:', err);
        setError('Something went wrong loading this profile.');
        setLoading(false);
      }
    }

    fetchBird();
  }, [slug]);

  async function handleDownloadPNG() {
    if (!cardRef.current) return;
    setIsDownloading(true);
    
    try {
      const dataUrl = await toPng(cardRef.current, {
        cacheBust: true,
        pixelRatio: 2,
        backgroundColor: '#1e293b',
      });
      
      const link = document.createElement('a');
      const fileName = bird?.display_name || bird?.leg_band_id || 'bird';
      link.download = `${fileName.replace(/\s+/g, '-').toLowerCase()}-profile.png`;
      link.href = dataUrl;
      link.click();
      
      toast.success('Profile card downloaded!');
    } catch (err) {
      console.error('Download failed:', err);
      toast.error('Failed to download. Try again.');
    } finally {
      setIsDownloading(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center">
        <div className="text-center space-y-4">
          <Bird className="h-16 w-16 text-primary mx-auto animate-bounce" />
          <p className="text-white/60">Loading bird profile...</p>
        </div>
      </div>
    );
  }

  if (error || !bird) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center p-4">
        <Card className="max-w-md w-full bg-slate-800 border-slate-700">
          <CardContent className="pt-6 text-center space-y-4">
            <span className="text-6xl">🐔</span>
            <h1 className="text-xl font-bold text-white">Profile Not Available</h1>
            <p className="text-white/60">{error}</p>
            <Link to="/encyclopedia">
              <Button variant="outline" className="mt-4">
                <ArrowLeft className="h-4 w-4 mr-2" />
                Browse Breeds
              </Button>
            </Link>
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
  const isMale = bird.sex?.toLowerCase() === 'male' || bird.sex?.toLowerCase() === 'm';
  const offspringCount = bird.offspring_count || 0;
  
  const isTopProducer = !isMale && (bird.eggs_total_lifetime || 0) > 200;
  const isCenturyClub = !isMale && (bird.eggs_total_lifetime || 0) >= 100;
  const isProlificSire = isMale && offspringCount >= 10;
  const isLineageFounder = isMale && offspringCount >= 5;
  
  const bandColorClass = bird.band_color ? BAND_COLORS[bird.band_color.toLowerCase()] || 'bg-gray-400' : null;
  
  const rarityInfo = getRarityBadge(conservationStatus);
  const eggPower = getEggSizePowerLevel(eggSize);
  const hasPedigree = hasHeritage(bird.pedigree_dam_bird_id, bird.pedigree_sire_bird_id);
  const healthyVerified = isVerifiedHealthy(bird.health_status, bird.last_health_check_date);
  const healthyOneYear = healthyVerified && isOneYearOld(bird.hatch_date);

  const globalBreed = bird.farm_breeds?.global_breeds;
  const originRegion = globalBreed?.origin_region;
  const originFlag = getOriginFlag(originRegion);
  const strainType = globalBreed?.strain_type;
  const isHeritage = strainType?.toLowerCase() === 'heritage';
  const isOrnamental = strainType?.toLowerCase() === 'ornamental';
  
  const productivityOrOffspringRating = isMale
    ? Math.min(100, offspringCount * 10)
    : globalBreed?.avg_user_rating_productivity 
      ? globalBreed.avg_user_rating_productivity * 20 
      : (eggsPerYear ? Math.min(100, (eggsPerYear / 300) * 100) : 50);
  const hardinessRating = globalBreed?.avg_user_rating_hardiness 
    ? globalBreed.avg_user_rating_hardiness * 20 
    : getRatingFromText(globalBreed?.general_hardiness);
  const temperamentRating = globalBreed?.avg_user_rating_temperament 
    ? globalBreed.avg_user_rating_temperament * 20 
    : 50;
  const foragingRating = getRatingFromText(globalBreed?.foraging_ability);
  
  const heatChamp = globalBreed?.heat_tolerance?.toLowerCase() === 'high' || globalBreed?.heat_tolerance?.toLowerCase() === 'extreme';
  const frostWarrior = globalBreed?.cold_tolerance?.toLowerCase() === 'high' || globalBreed?.cold_tolerance?.toLowerCase() === 'extreme';
  const isQuiet = globalBreed?.noise_level?.toLowerCase() === 'low';
  const broodyQueen = !isMale && (globalBreed?.broodiness_tendency?.toLowerCase() === 'very high' || globalBreed?.broodiness_tendency?.toLowerCase() === 'high');

  const RarityIcon = rarityInfo.icon;
  const isLegendary = conservationStatus?.toLowerCase() === 'threatened' || conservationStatus?.toLowerCase() === 'critical';
  const cardBorderClass = isLegendary 
    ? 'border-2 border-purple-400/50 animate-pulse' 
    : isHeritage 
      ? 'border-2 border-amber-600/50' 
      : 'border-2 border-white/10';

  const displayName = bird.display_name || bird.leg_band_id || 'Bird';
  const canonicalUrl = `https://birdbrain.site/birds/${slug}`;

  // JSON-LD for this bird
  const birdJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    "name": `${displayName} - ${breedName}`,
    "description": `Research profile for ${displayName}, a ${breedName} ${sexInfo.label.toLowerCase()}. ${globalBreed?.temperament_summary || ''}`,
    "url": canonicalUrl,
    "mainEntity": {
      "@type": "Thing",
      "name": displayName,
      "description": `${breedName} - ${age || 'Unknown age'}`,
      "additionalType": "Bird",
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 py-8 px-4">
      <JsonLd data={birdJsonLd} />
      
      {/* Header with back link */}
      <div className="max-w-md mx-auto mb-4">
        <Link to="/encyclopedia" className="inline-flex items-center gap-2 text-white/60 hover:text-white transition-colors text-sm">
          <ArrowLeft className="h-4 w-4" />
          Back to Encyclopedia
        </Link>
      </div>

      {/* Trading Card */}
      <div className="flex justify-center">
        <div 
          ref={cardRef}
          className={`w-full max-w-sm bg-gradient-to-br from-slate-800 via-slate-850 to-slate-900 rounded-2xl overflow-hidden ${cardBorderClass} shadow-2xl`}
        >
          {/* Photo Section */}
          <div className="relative aspect-[4/3] overflow-hidden">
            {primaryPhoto ? (
              <img 
                src={primaryPhoto.storage_url}
                alt={displayName}
                className="w-full h-full object-cover cursor-pointer hover:scale-105 transition-transform duration-500"
                style={{
                  objectPosition: `${primaryPhoto.position_x ?? 50}% ${primaryPhoto.position_y ?? 50}%`
                }}
                onClick={() => setLightboxOpen(true)}
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-slate-700 to-slate-800 flex items-center justify-center">
                <Bird className="h-20 w-20 text-slate-600" />
              </div>
            )}
            
            {/* Rarity Badge */}
            <div className={`absolute top-3 right-3 ${rarityInfo.bgColor} ${rarityInfo.glow} px-3 py-1.5 rounded-full flex items-center gap-1.5`}>
              <RarityIcon className={`h-3.5 w-3.5 ${rarityInfo.color}`} />
              <span className={`text-xs font-bold uppercase tracking-wide ${rarityInfo.color}`}>
                {rarityInfo.label}
              </span>
            </div>

            {/* Heritage Badge */}
            {isHeritage && (
              <div className="absolute top-3 left-3 bg-gradient-to-br from-amber-600 to-amber-800 px-2 py-1 rounded-full flex items-center gap-1">
                <TreePine className="h-3 w-3 text-amber-200" />
                <span className="text-[10px] font-bold text-amber-100 uppercase">Heritage</span>
              </div>
            )}

            {/* Band color indicator */}
            {bandColorClass && (
              <div className={`absolute bottom-3 left-3 w-8 h-8 rounded-full ${bandColorClass} border-2 border-white/50 shadow-lg`} />
            )}
          </div>

          {/* Name & Breed */}
          <div className="p-4 space-y-3">
            <div className="flex items-start justify-between">
              <div>
                <h1 className="text-xl font-bold text-white flex items-center gap-2">
                  {displayName}
                  <span className={`${sexInfo.color}`}>{sexInfo.icon}</span>
                </h1>
                <p className="text-sm text-white/60 flex items-center gap-2">
                  {originFlag} {breedName}
                </p>
              </div>
              {eggColor && !isMale && (
                <div className="flex items-center gap-1.5">
                  <EggIcon color={eggColor} size="md" />
                  <span className="text-[10px] text-white/50 uppercase">{eggPower.label}</span>
                </div>
              )}
            </div>

            {/* Quick Stats Bar */}
            <div className="flex items-center gap-4 text-xs text-white/60">
              {age && (
                <div className="flex items-center gap-1">
                  <Cake className="h-3.5 w-3.5" />
                  <span>{age}</span>
                </div>
              )}
              {bird.current_weight_kg && (
                <div className="flex items-center gap-1">
                  <Scale className="h-3.5 w-3.5" />
                  <span>{bird.current_weight_kg.toFixed(1)} kg</span>
                </div>
              )}
              {!isMale && bird.eggs_total_lifetime !== null && (
                <div className="flex items-center gap-1">
                  <span>🥚</span>
                  <span>{bird.eggs_total_lifetime} eggs</span>
                </div>
              )}
              {isMale && offspringCount > 0 && (
                <div className="flex items-center gap-1">
                  <Baby className="h-3.5 w-3.5" />
                  <span>{offspringCount} offspring</span>
                </div>
              )}
            </div>

            {/* Stat Bars */}
            <div className="space-y-2 pt-2 border-t border-white/10">
              <StatBar 
                label={isMale ? "Siring" : "Productivity"} 
                value={Math.round(productivityOrOffspringRating)} 
                icon={isMale ? Baby : Zap} 
                color="text-yellow-400" 
              />
              <StatBar label="Hardiness" value={Math.round(hardinessRating)} icon={Shield} color="text-green-400" />
              <StatBar label="Temperament" value={Math.round(temperamentRating)} icon={Smile} color="text-pink-400" />
              <StatBar label="Foraging" value={Math.round(foragingRating)} icon={Leaf} color="text-emerald-400" />
            </div>

            {/* Badges */}
            <div className="flex flex-wrap gap-1.5 pt-2">
              {hasPedigree && (
                <Badge variant="outline" className="text-[10px] border-amber-500/50 text-amber-400 bg-amber-500/10">
                  <Crown className="h-3 w-3 mr-1" /> Pedigreed
                </Badge>
              )}
              {healthyVerified && (
                <Badge variant="outline" className="text-[10px] border-green-500/50 text-green-400 bg-green-500/10">
                  <Heart className="h-3 w-3 mr-1" /> Healthy
                </Badge>
              )}
              {isTopProducer && (
                <Badge variant="outline" className="text-[10px] border-yellow-500/50 text-yellow-400 bg-yellow-500/10">
                  <Trophy className="h-3 w-3 mr-1" /> Top Producer
                </Badge>
              )}
              {isCenturyClub && !isTopProducer && (
                <Badge variant="outline" className="text-[10px] border-orange-500/50 text-orange-400 bg-orange-500/10">
                  <Target className="h-3 w-3 mr-1" /> Century Club
                </Badge>
              )}
              {isProlificSire && (
                <Badge variant="outline" className="text-[10px] border-blue-500/50 text-blue-400 bg-blue-500/10">
                  <Star className="h-3 w-3 mr-1" /> Prolific Sire
                </Badge>
              )}
              {isLineageFounder && !isProlificSire && (
                <Badge variant="outline" className="text-[10px] border-indigo-500/50 text-indigo-400 bg-indigo-500/10">
                  <Feather className="h-3 w-3 mr-1" /> Lineage Founder
                </Badge>
              )}
              {heatChamp && (
                <Badge variant="outline" className="text-[10px] border-red-500/50 text-red-400 bg-red-500/10">
                  <Sun className="h-3 w-3 mr-1" /> Heat Tolerant
                </Badge>
              )}
              {frostWarrior && (
                <Badge variant="outline" className="text-[10px] border-cyan-500/50 text-cyan-400 bg-cyan-500/10">
                  <Snowflake className="h-3 w-3 mr-1" /> Cold Hardy
                </Badge>
              )}
              {isQuiet && (
                <Badge variant="outline" className="text-[10px] border-purple-500/50 text-purple-400 bg-purple-500/10">
                  <VolumeX className="h-3 w-3 mr-1" /> Quiet
                </Badge>
              )}
              {broodyQueen && (
                <Badge variant="outline" className="text-[10px] border-pink-500/50 text-pink-400 bg-pink-500/10">
                  <Heart className="h-3 w-3 mr-1" /> Broody
                </Badge>
              )}
            </div>

            {/* Footer */}
            <div className="pt-3 border-t border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bird className="h-4 w-4 text-primary" />
                <span className="text-[10px] text-white/40 font-medium">BirdBrain Research</span>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleDownloadPNG}
                disabled={isDownloading}
                className="h-8 text-xs text-white/60 hover:text-white"
              >
                <FileImage className="h-3.5 w-3.5 mr-1.5" />
                {isDownloading ? 'Saving...' : 'Download'}
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Lightbox */}
      {bird.bird_profile_media && bird.bird_profile_media.length > 0 && (
        <ImageLightbox
          images={bird.bird_profile_media.map(m => ({
            id: m.id,
            url: m.storage_url,
            isPrimary: m.is_primary,
          }))}
          currentIndex={0}
          open={lightboxOpen}
          onOpenChange={setLightboxOpen}
        />
      )}
    </div>
  );
}
