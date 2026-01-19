import { useEffect, useState, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { toPng } from 'html-to-image';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EggIcon } from '@/components/EggIcon';
import { Progress } from '@/components/ui/progress';
import { ImageLightbox } from '@/components/ImageLightbox';
import { toast } from 'sonner';
import { 
  Scale, Cake, Heart, Flame, Smile, Baby, Bird, 
  Crown, Shield, Sparkles, TreePine, Award, Zap,
  Volume2, VolumeX, Leaf, Snowflake, Sun, Globe, Star,
  Feather, Trophy, Target, Download, FileImage, FileText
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
  offspring_count?: number; // For male birds - count of offspring sired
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
      // New collectible traits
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

// Helper: Convert text rating to percentage (0-100)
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

// Check if bird is 1+ year old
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

// Stat bar component
function StatBar({ 
  label, 
  value, 
  icon: Icon, 
  color 
}: { 
  label: string; 
  value: number; 
  icon: typeof Zap; 
  color: string;
}) {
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

const SUPABASE_PROJECT_ID = 'lvhgdxqdnkwszphwtrvu';

// Helper to convert blob to base64
function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

export default function PublicBirdProfile() {
  const { token } = useParams<{ token: string }>();
  const [bird, setBird] = useState<PublicBird | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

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
          .eq('share_token', token)
          .eq('is_publicly_shareable', true)
          .single();

        if (fetchError || !data) {
          console.error('Error fetching bird:', fetchError);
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
  
  // Female-specific badges
  const isTopProducer = !isMale && (bird.eggs_total_lifetime || 0) > 200;
  const isCenturyClub = !isMale && (bird.eggs_total_lifetime || 0) >= 100;
  
  // Male-specific badges
  const isProlificSire = isMale && offspringCount >= 10;
  const isLineageFounder = isMale && offspringCount >= 5;
  const isVerifiedSire = isMale && offspringCount > 0;
  
  const bandColorClass = bird.band_color ? BAND_COLORS[bird.band_color.toLowerCase()] || 'bg-gray-400' : null;
  
  // Trading Card stats
  const rarityInfo = getRarityBadge(conservationStatus);
  const eggPower = getEggSizePowerLevel(eggSize);
  const hasPedigree = hasHeritage(bird.pedigree_dam_bird_id, bird.pedigree_sire_bird_id);
  const healthyVerified = isVerifiedHealthy(bird.health_status, bird.last_health_check_date);
  const healthyOneYear = healthyVerified && isOneYearOld(bird.hatch_date);

  // New collectible data
  const globalBreed = bird.farm_breeds?.global_breeds;
  const originRegion = globalBreed?.origin_region;
  const originFlag = getOriginFlag(originRegion);
  const strainType = globalBreed?.strain_type;
  const isHeritage = strainType?.toLowerCase() === 'heritage';
  const isOrnamental = strainType?.toLowerCase() === 'ornamental';
  
  // Stat ratings (0-100) - different for male vs female
  const productivityOrOffspringRating = isMale
    ? Math.min(100, offspringCount * 10) // 10 offspring = 100%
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
  
  // Climate badges
  const heatChamp = globalBreed?.heat_tolerance?.toLowerCase() === 'high' || globalBreed?.heat_tolerance?.toLowerCase() === 'extreme';
  const frostWarrior = globalBreed?.cold_tolerance?.toLowerCase() === 'high' || globalBreed?.cold_tolerance?.toLowerCase() === 'extreme';
  const isQuiet = globalBreed?.noise_level?.toLowerCase() === 'low';
  const freeSpirit = globalBreed?.flight_ability?.toLowerCase() === 'high';
  const broodyQueen = !isMale && (globalBreed?.broodiness_tendency?.toLowerCase() === 'very high' || globalBreed?.broodiness_tendency?.toLowerCase() === 'high');

  const RarityIcon = rarityInfo.icon;

  // Determine card border style based on rarity/strain
  const isLegendary = conservationStatus?.toLowerCase() === 'threatened' || conservationStatus?.toLowerCase() === 'critical';
  const cardBorderClass = isLegendary 
    ? 'border-2 border-purple-400/50 animate-pulse' 
    : isHeritage 
      ? 'border-2 border-amber-600/50' 
      : 'border-2 border-white/10';

  // Download as PNG using html-to-image for pixel-perfect capture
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
      link.download = `${fileName.replace(/[^a-zA-Z0-9]/g, '-')}-trading-card.png`;
      link.href = dataUrl;
      link.click();
      
      toast.success('Trading card downloaded!');
    } catch (error) {
      console.error('Download error:', error);
      toast.error('Failed to download card. Please try again.');
    } finally {
      setIsDownloading(false);
    }
  }

  // Download as PDF using html-to-image capture
  async function handleDownloadPDF() {
    if (!cardRef.current) return;
    setIsDownloading(true);
    
    try {
      const dataUrl = await toPng(cardRef.current, {
        cacheBust: true,
        pixelRatio: 2,
        backgroundColor: '#1e293b',
      });
      
      const birdName = bird?.display_name || bird?.leg_band_id || 'Bird';
      
      const printWindow = window.open('', '_blank');
      if (printWindow) {
        printWindow.document.write(`
          <html>
            <head>
              <title>${birdName} - Trading Card</title>
              <style>
                body { margin: 0; display: flex; justify-content: center; align-items: center; min-height: 100vh; background: #f0f0f0; }
                img { max-width: 100%; height: auto; box-shadow: 0 4px 20px rgba(0,0,0,0.2); }
                @media print { body { background: white; } img { max-width: 4in; box-shadow: none; } }
              </style>
            </head>
            <body>
              <img src="${dataUrl}" alt="${birdName} Trading Card" />
              <script>
                window.onload = function() { 
                  setTimeout(function() { window.print(); }, 500);
                };
              </script>
            </body>
          </html>
        `);
        printWindow.document.close();
      }
      
      toast.success('Print dialog opened - save as PDF!');
    } catch (error) {
      console.error('PDF error:', error);
      toast.error('Failed to generate PDF. Please try again.');
    } finally {
      setIsDownloading(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 py-6 px-4">
      <div className="max-w-md mx-auto">
        {/* Trading Card */}
        <div ref={cardRef} className="relative">
          {/* Card Glow Effect based on Rarity */}
          <div className={`absolute -inset-1 ${rarityInfo.bgColor} rounded-2xl blur-sm opacity-50 ${isLegendary ? 'animate-pulse' : ''}`} />
          
          {/* Heritage vintage texture overlay */}
          {isHeritage && (
            <div className="absolute -inset-1 bg-gradient-to-br from-amber-900/20 via-transparent to-amber-900/20 rounded-2xl pointer-events-none z-10" />
          )}
          
          <Card className={`relative shadow-2xl overflow-hidden ${cardBorderClass} bg-gradient-to-br from-slate-800 to-slate-900`}>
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

            {/* Heritage/Ornamental Badge - Below Rarity */}
            {(isHeritage || isOrnamental) && (
              <div className="absolute top-12 right-3 z-20">
                <div className={`flex items-center gap-1 px-2 py-1 rounded-full ${
                  isHeritage ? 'bg-amber-900/80 border border-amber-600/50' : 'bg-pink-900/80 border border-pink-500/50'
                }`}>
                  {isHeritage ? (
                    <Feather className="h-3 w-3 text-amber-400" />
                  ) : (
                    <Star className="h-3 w-3 text-pink-400" />
                  )}
                  <span className={`text-[10px] font-bold ${isHeritage ? 'text-amber-300' : 'text-pink-300'}`}>
                    {strainType}
                  </span>
                </div>
              </div>
            )}

            {/* Photo Section */}
            <div 
              className="relative aspect-[4/3] bg-muted cursor-pointer"
              onClick={() => primaryPhoto && setLightboxOpen(true)}
            >
              {primaryPhoto ? (
                <img 
                  src={primaryPhoto.storage_url} 
                  alt={bird.display_name || bird.leg_band_id || 'Bird'}
                  className="w-full h-full object-cover"
                  style={{ 
                    objectPosition: `${primaryPhoto.position_x ?? 50}% ${primaryPhoto.position_y ?? 50}%` 
                  }}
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
              <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-slate-900/20 to-transparent pointer-events-none" />
              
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

            {/* Stats Grid - Pokémon Style */}
            <div className="bg-gradient-to-r from-slate-800 via-slate-800/90 to-slate-800 border-y border-white/5 p-4 space-y-2">
              <div className="flex items-center gap-2 mb-3">
                <Target className="h-4 w-4 text-cyan-400" />
                <h3 className="text-sm font-bold text-white/90 uppercase tracking-wide">Stats</h3>
              </div>
              
              <div className="grid grid-cols-2 gap-x-4 gap-y-2">
                <StatBar 
                  label={isMale ? "Offspring" : "Productivity"} 
                  value={Math.round(productivityOrOffspringRating)} 
                  icon={isMale ? Baby : Zap} 
                  color={isMale ? "text-blue-400" : "text-amber-400"} 
                />
                <StatBar 
                  label="Hardiness" 
                  value={Math.round(hardinessRating)} 
                  icon={Shield} 
                  color="text-emerald-400" 
                />
                <StatBar 
                  label="Temperament" 
                  value={Math.round(temperamentRating)} 
                  icon={Heart} 
                  color="text-pink-400" 
                />
                <StatBar 
                  label="Foraging" 
                  value={Math.round(foragingRating)} 
                  icon={Leaf} 
                  color="text-green-400" 
                />
              </div>
            </div>

            {/* Egg Production / Breeding Section - Different for male vs female */}
            {isMale ? (
              /* Male: Breeding Stats */
              <div className="bg-gradient-to-r from-blue-500/10 via-cyan-500/10 to-blue-500/10 border-b border-white/5 p-4">
                <div className="flex items-center gap-2 mb-3">
                  <Baby className="h-4 w-4 text-blue-400" />
                  <h3 className="text-sm font-bold text-white/90 uppercase tracking-wide">Breeding Stats</h3>
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  {/* Offspring Count */}
                  <div className="flex items-center gap-3">
                    <div className="relative w-12 h-12 rounded-full bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center shadow-lg shadow-blue-500/30">
                      <span className="text-2xl">🧬</span>
                    </div>
                    <div>
                      <p className="text-white font-bold text-lg">{offspringCount}</p>
                      <p className="text-white/50 text-xs">Offspring Sired</p>
                    </div>
                  </div>

                  {/* Stud Rating */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs text-white/50">Stud Level</span>
                      <span className="text-xs font-bold text-blue-400">
                        {offspringCount >= 10 ? 'ELITE' : offspringCount >= 5 ? 'PROVEN' : offspringCount > 0 ? 'ACTIVE' : 'NEW'}
                      </span>
                    </div>
                    <div className="relative h-3 bg-slate-700 rounded-full overflow-hidden">
                      <div 
                        className="absolute inset-y-0 left-0 bg-gradient-to-r from-blue-500 to-cyan-500 rounded-full transition-all duration-500"
                        style={{ width: `${Math.min(100, offspringCount * 10)}%` }}
                      />
                    </div>
                    <p className="text-[10px] text-white/40 mt-1">
                      {offspringCount >= 10 ? 'Top breeder!' : offspringCount >= 5 ? 'Proven genetics' : 'Building lineage'}
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              /* Female: Egg Production */
              <div className="bg-gradient-to-r from-amber-500/10 via-orange-500/10 to-amber-500/10 border-b border-white/5 p-4">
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
                    <div className="relative h-3 bg-slate-700 rounded-full overflow-hidden">
                      <div 
                        className="absolute inset-y-0 left-0 bg-gradient-to-r from-amber-500 to-orange-500 rounded-full transition-all duration-500"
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
            )}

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

            {/* Special Badges Section */}
            <CardContent className="pt-3 pb-4 space-y-3">
              {/* Achievement Badges Row */}
              <div className="flex flex-wrap gap-2">
                {/* Male-specific badges */}
                {isProlificSire && (
                  <Badge className="bg-gradient-to-r from-blue-500 to-cyan-500 text-white gap-1 shadow-lg shadow-blue-500/30">
                    👑 Prolific Sire
                  </Badge>
                )}
                
                {isLineageFounder && !isProlificSire && (
                  <Badge className="bg-gradient-to-r from-cyan-500 to-teal-500 text-white gap-1 shadow-lg shadow-cyan-500/30">
                    🌳 Lineage Founder
                  </Badge>
                )}

                {isVerifiedSire && !isLineageFounder && (
                  <Badge className="bg-gradient-to-r from-blue-600 to-blue-700 text-white gap-1 shadow-lg shadow-blue-500/20">
                    🦚 Stud Status
                  </Badge>
                )}

                {/* Female-specific badges */}
                {isCenturyClub && (
                  <Badge className="bg-gradient-to-r from-yellow-500 to-amber-500 text-white gap-1 shadow-lg shadow-yellow-500/30">
                    <Trophy className="h-3 w-3" /> Century Club
                  </Badge>
                )}
                
                {isTopProducer && (
                  <Badge className="bg-gradient-to-r from-orange-500 to-red-500 text-white gap-1 shadow-lg shadow-orange-500/30">
                    <Flame className="h-3 w-3" /> Top Producer
                  </Badge>
                )}

                {/* 1 Year Healthy - both sexes */}
                {healthyOneYear && (
                  <Badge className="bg-gradient-to-r from-green-500 to-emerald-500 text-white gap-1 shadow-lg shadow-green-500/30">
                    <Heart className="h-3 w-3" /> 1 Year Healthy
                  </Badge>
                )}

                {/* First Egg - female only */}
                {!isMale && bird.eggs_total_lifetime && bird.eggs_total_lifetime > 0 && !isCenturyClub && (
                  <Badge className="bg-slate-700 text-white/80 gap-1 border border-slate-600">
                    🥚 First Egg
                  </Badge>
                )}
              </div>

              {/* Climate & Trait Badges */}
              <div className="flex flex-wrap gap-2">
                {/* Heat Champ */}
                {heatChamp && (
                  <Badge className="bg-gradient-to-r from-red-500/20 to-orange-500/20 text-orange-300 gap-1 border border-orange-500/30">
                    <Sun className="h-3 w-3" /> Heat Champ
                  </Badge>
                )}

                {/* Frost Warrior */}
                {frostWarrior && (
                  <Badge className="bg-gradient-to-r from-cyan-500/20 to-blue-500/20 text-cyan-300 gap-1 border border-cyan-500/30">
                    <Snowflake className="h-3 w-3" /> Frost Warrior
                  </Badge>
                )}

                {/* Quiet Neighbor */}
                {isQuiet && (
                  <Badge className="bg-slate-700/50 text-slate-300 gap-1 border border-slate-600">
                    <VolumeX className="h-3 w-3" /> Quiet Neighbor
                  </Badge>
                )}

                {/* Free Spirit */}
                {freeSpirit && (
                  <Badge className="bg-gradient-to-r from-sky-500/20 to-indigo-500/20 text-sky-300 gap-1 border border-sky-500/30">
                    <Feather className="h-3 w-3" /> Free Spirit
                  </Badge>
                )}

                {/* Broody Queen */}
                {broodyQueen && (
                  <Badge className="bg-gradient-to-r from-pink-500/20 to-purple-500/20 text-pink-300 gap-1 border border-pink-500/30">
                    🪺 Broody Queen
                  </Badge>
                )}
              </div>

              {/* Core Info Badges */}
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

                {/* Layer Badge - female only */}
                {!isMale && bird.is_layer && (
                  <Badge className="bg-amber-500/20 text-amber-300 border border-amber-500/30">
                    🥚 Active Layer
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
                    <span className="text-sm">{(bird.current_weight_kg * 2.205).toFixed(1)} lbs</span>
                  </div>
                )}
                {originRegion && (
                  <div className="flex items-center gap-2 text-white/70 col-span-2">
                    <span className="text-base">{originFlag}</span>
                    <span className="text-sm">{originRegion}</span>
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

            {/* Footer with Download Buttons */}
            <div className="bg-slate-900/80 border-t border-white/5 py-3 px-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <img src="/birdbrain-logo.png" alt="BirdBrain" className="h-5 opacity-60" />
                  <span className="text-[10px] text-white/40">BirdBrain Farm Hub</span>
                </div>
                <div className="flex items-center gap-2">
                  <Button 
                    variant="ghost" 
                    size="sm"
                    className="h-7 px-2 text-[10px] text-white/60 hover:text-white hover:bg-white/10 gap-1"
                    onClick={handleDownloadPNG}
                    disabled={isDownloading}
                  >
                    <FileImage className="h-3 w-3" />
                    {isDownloading ? '...' : 'PNG'}
                  </Button>
                  <Button 
                    variant="ghost" 
                    size="sm"
                    className="h-7 px-2 text-[10px] text-white/60 hover:text-white hover:bg-white/10 gap-1"
                    onClick={handleDownloadPDF}
                    disabled={isDownloading}
                  >
                    <FileText className="h-3 w-3" />
                    PDF
                  </Button>
                </div>
              </div>
            </div>
          </Card>
        </div>
      </div>

      {/* Lightbox for viewing full image */}
      {bird.bird_profile_media && bird.bird_profile_media.length > 0 && (
        <ImageLightbox
          images={bird.bird_profile_media.map(m => ({ 
            url: m.storage_url, 
            alt: bird.display_name || bird.leg_band_id || 'Bird photo' 
          }))}
          currentIndex={0}
          open={lightboxOpen}
          onOpenChange={setLightboxOpen}
        />
      )}
    </div>
  );
}
