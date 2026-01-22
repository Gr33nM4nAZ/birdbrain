import { useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Link } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EggIcon } from '@/components/EggIcon';
import { ShareProfileDialog } from '@/components/ShareProfileDialog';
import { ImageLightbox } from '@/components/ImageLightbox';
import { Pencil, Heart, Flame, Baby, Smile, Scale, Cake, Share2, ExternalLink } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useIsMobile } from '@/hooks/use-mobile';
import { differenceInMonths, differenceInYears, parseISO } from 'date-fns';

interface BirdCardProps {
  bird: {
    id: string;
    display_name?: string | null;
    leg_band_id?: string | null;
    band_color?: string | null;
    sex: string;
    species_group: string;
    current_status: string;
    health_status?: string | null;
    is_layer: boolean;
    eggs_total_lifetime?: number | null;
    current_weight_kg?: number | null;
    hatch_date?: string | null;
    share_token?: string | null;
    is_publicly_shareable?: boolean;
    is_public_indexable?: boolean;
    public_slug?: string | null;
    farm_breeds?: {
      local_name?: string | null;
      global_breeds?: {
        common_name: string;
        egg_shell_color?: string | null;
        beginner_friendly?: boolean | null;
        child_friendly?: boolean | null;
      } | null;
    } | null;
    bird_profile_media?: Array<{
      id: string;
      storage_url: string;
      is_primary: boolean;
      position_x?: number | null;
      position_y?: number | null;
      zoom?: number | null;
    }> | null;
  };
  onShareUpdate?: () => void;
}

function formatAge(hatchDate: string | null | undefined): string | null {
  if (!hatchDate) return null;
  const date = parseISO(hatchDate);
  const years = differenceInYears(new Date(), date);
  const months = differenceInMonths(new Date(), date) % 12;
  
  if (years > 0) {
    return months > 0 ? `${years}y ${months}m` : `${years}y`;
  }
  if (months > 0) return `${months}m`;
  return 'New';
}

function getHealthColor(status: string | null | undefined): string {
  switch (status?.toLowerCase()) {
    case 'healthy': return 'bg-green-500';
    case 'watch': case 'monitoring': return 'bg-yellow-500';
    case 'sick': case 'ill': return 'bg-red-500';
    case 'recovering': return 'bg-orange-500';
    default: return 'bg-green-500';
  }
}

function getSexIcon(sex: string): string {
  switch (sex?.toLowerCase()) {
    case 'male': case 'm': return '♂';
    case 'female': case 'f': return '♀';
    default: return '?';
  }
}

function getSexColor(sex: string): string {
  switch (sex?.toLowerCase()) {
    case 'male': case 'm': return 'text-blue-500';
    case 'female': case 'f': return 'text-pink-500';
    default: return 'text-muted-foreground';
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

export function BirdCard({ bird, onShareUpdate }: BirdCardProps) {
  const [shareDialogOpen, setShareDialogOpen] = useState(false);
  const [isPublic, setIsPublic] = useState(bird.is_publicly_shareable ?? false);
  const [isIndexable, setIsIndexable] = useState(bird.is_public_indexable ?? false);
  const [publicSlug, setPublicSlug] = useState(bird.public_slug ?? null);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);
  const isMobile = useIsMobile();
  
  const primaryPhoto = bird.bird_profile_media?.find((m) => m.is_primary) || bird.bird_profile_media?.[0];
  const breedName = bird.farm_breeds?.local_name || bird.farm_breeds?.global_breeds?.common_name || 'Unknown Breed';
  const eggColor = bird.farm_breeds?.global_breeds?.egg_shell_color;
  const age = formatAge(bird.hatch_date);
  const isTopProducer = (bird.eggs_total_lifetime || 0) > 200;
  const bandColorClass = bird.band_color ? BAND_COLORS[bird.band_color.toLowerCase()] || 'bg-gray-400' : null;
  const displayName = bird.display_name || bird.leg_band_id || 'Unnamed Bird';
  
  // Prepare lightbox images with id and isPrimary for action buttons
  const lightboxImages = bird.bird_profile_media?.map(m => ({ 
    url: m.storage_url, 
    alt: bird.display_name || bird.leg_band_id || 'Bird photo',
    id: m.id,
    isPrimary: m.is_primary
  })) || [];

  // Handler for setting a photo as primary from lightbox
  const handleSetPrimary = useCallback(async (photoId: string) => {
    try {
      // Update all photos to not primary
      await supabase
        .from('bird_profile_media')
        .update({ is_primary: false })
        .eq('bird_id', bird.id);
      
      // Set selected photo as primary
      const { error } = await supabase
        .from('bird_profile_media')
        .update({ is_primary: true })
        .eq('id', photoId);
      
      if (error) throw error;
      
      toast.success('Primary photo updated');
      onShareUpdate?.();
    } catch (err) {
      console.error('Error setting primary photo:', err);
      toast.error('Failed to update primary photo');
    }
  }, [bird.id, onShareUpdate]);
  
  return (
    <>
    <Card className="shadow-warm hover:shadow-warm-lg transition-all duration-300 overflow-hidden group relative hover:-translate-y-1">
      {/* Action Buttons - Always visible on mobile, hover on desktop */}
      <div className={`absolute top-2 right-2 z-20 flex gap-1 transition-opacity ${isMobile ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}>
        {/* View Public Profile - only if bird has share token and is public */}
        {bird.share_token && bird.is_publicly_shareable && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Link to={`/share/bird/${bird.share_token}`} target="_blank">
                <Button size="icon" variant="secondary" className="h-8 w-8 backdrop-blur-sm bg-background/80">
                  <ExternalLink className="h-4 w-4" />
                </Button>
              </Link>
            </TooltipTrigger>
            <TooltipContent>
              <p>View Public Profile</p>
            </TooltipContent>
          </Tooltip>
        )}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button 
              size="icon" 
              variant="secondary" 
              className="h-8 w-8 backdrop-blur-sm bg-background/80"
              onClick={(e) => {
                e.preventDefault();
                setShareDialogOpen(true);
              }}
            >
              <Share2 className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            <p>Share Settings</p>
          </TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <Link to={`/birds/${bird.id}/edit`}>
              <Button size="icon" variant="secondary" className="h-8 w-8 backdrop-blur-sm bg-background/80">
                <Pencil className="h-4 w-4" />
              </Button>
            </Link>
          </TooltipTrigger>
          <TooltipContent>
            <p>Edit Bird</p>
          </TooltipContent>
        </Tooltip>
      </div>

      {/* Band Color Ribbon */}
      {bandColorClass && (
        <div className="absolute top-0 left-0 z-10">
          <div className={`w-16 h-16 ${bandColorClass} opacity-90`} 
               style={{ clipPath: 'polygon(0 0, 100% 0, 0 100%)' }} />
        </div>
      )}

      {/* Photo Section with Gradient Overlay */}
      <div 
        className="relative aspect-square bg-muted cursor-pointer"
        onClick={() => primaryPhoto && setLightboxOpen(true)}
      >
        {primaryPhoto ? (
          <img 
            src={primaryPhoto.storage_url} 
            alt={bird.display_name || bird.leg_band_id || 'Bird'}
            className="w-full h-full object-cover"
            style={{ 
              objectPosition: `${primaryPhoto.position_x ?? 50}% ${primaryPhoto.position_y ?? 50}%`,
              transform: `scale(${(primaryPhoto.zoom ?? 100) / 100})`,
              transformOrigin: `${primaryPhoto.position_x ?? 50}% ${primaryPhoto.position_y ?? 50}%`
            }}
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
          <span className="text-6xl opacity-50">🐔</span>
        </div>
        
        {/* Gradient overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
        
        {/* Status Badge with Glow */}
        <div className="absolute bottom-2 right-2">
          <Badge 
            variant={bird.current_status === 'active' ? 'default' : 'secondary'}
            className={`${bird.current_status === 'active' ? 'bg-green-500 shadow-lg shadow-green-500/50' : ''} uppercase text-xs font-bold`}
          >
            {bird.current_status}
          </Badge>
        </div>

        {/* Name overlay on photo */}
        <div className="absolute bottom-2 left-2 text-white">
          <h3 className="font-heading font-bold text-lg drop-shadow-lg leading-tight">
            {bird.display_name || bird.leg_band_id || 'Unnamed'}
          </h3>
        </div>
      </div>

      {/* Hero Stats Bar */}
      <div className="flex items-center justify-around py-2 px-3 bg-muted/50 border-b border-border/50">
        {/* Eggs */}
        <div className="flex items-center gap-1.5 text-center">
          <EggIcon color={eggColor} size="sm" />
          <span className="font-bold text-sm">{bird.eggs_total_lifetime || 0}</span>
        </div>
        
        {/* Weight */}
        {bird.current_weight_kg && (
          <div className="flex items-center gap-1 text-center text-muted-foreground">
            <Scale className="h-3.5 w-3.5" />
            <span className="text-sm font-medium">{(bird.current_weight_kg * 2.205).toFixed(1)} lbs</span>
          </div>
        )}
        
        {/* Age */}
        {age && (
          <div className="flex items-center gap-1 text-center text-muted-foreground">
            <Cake className="h-3.5 w-3.5" />
            <span className="text-sm font-medium">{age}</span>
          </div>
        )}
      </div>

      {/* Info Section */}
      <CardContent className="pt-3 pb-3 space-y-2">
        {/* Breed with Egg Color */}
        <div className="flex items-center gap-2">
          {eggColor && <EggIcon color={eggColor} size="sm" />}
          <span className="text-sm text-muted-foreground truncate">{breedName}</span>
        </div>

        {/* Sex, Layer Status, Health */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {/* Sex Icon */}
            <span className={`text-xl font-bold ${getSexColor(bird.sex)}`}>
              {getSexIcon(bird.sex)}
            </span>
            
            {/* Layer Badge */}
            {bird.is_layer && (
              <Badge variant="outline" className="text-xs bg-amber-50 text-amber-700 border-amber-200">
                🥚 Layer
              </Badge>
            )}
          </div>
          
          {/* Health Indicator */}
          <div className="flex items-center gap-1.5">
            <div className={`w-2.5 h-2.5 rounded-full ${getHealthColor(bird.health_status)} animate-pulse`} />
            <span className="text-xs text-muted-foreground capitalize">{bird.health_status || 'Healthy'}</span>
          </div>
        </div>

        {/* Bottom Flair Row */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          {/* Band Color Chip */}
          {bird.band_color && (
            <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-muted text-xs">
              <div className={`w-3 h-3 rounded-full ${bandColorClass}`} />
              <span className="capitalize">{bird.band_color}</span>
            </div>
          )}
          
          {/* Top Producer Badge */}
          {isTopProducer && (
            <Badge className="bg-gradient-to-r from-orange-500 to-red-500 text-white text-xs gap-1">
              <Flame className="h-3 w-3" /> Top Producer
            </Badge>
          )}
          
          {/* Beginner Friendly */}
          {bird.farm_breeds?.global_breeds?.beginner_friendly && (
            <Badge variant="outline" className="text-xs bg-green-50 text-green-700 border-green-200 gap-1">
              <Smile className="h-3 w-3" /> Easy
            </Badge>
          )}
          
          {/* Child Friendly */}
          {bird.farm_breeds?.global_breeds?.child_friendly && (
            <Badge variant="outline" className="text-xs bg-blue-50 text-blue-700 border-blue-200 gap-1">
              <Baby className="h-3 w-3" /> Kid Safe
            </Badge>
          )}
        </div>
      </CardContent>
    </Card>
    
    <ShareProfileDialog
      open={shareDialogOpen}
      onOpenChange={setShareDialogOpen}
      type="bird"
      id={bird.id}
      name={displayName}
      shareToken={bird.share_token ?? null}
      isPubliclyShareable={isPublic}
      isPublicIndexable={isIndexable}
      publicSlug={publicSlug}
      onVisibilityChange={(val) => {
        setIsPublic(val);
        onShareUpdate?.();
      }}
      onIndexableChange={(val, slug) => {
        setIsIndexable(val);
        setPublicSlug(slug);
        onShareUpdate?.();
      }}
    />

    {/* Lightbox for viewing full images */}
    {lightboxImages.length > 0 && (
      <ImageLightbox
        images={lightboxImages}
        currentIndex={lightboxIndex}
        open={lightboxOpen}
        onOpenChange={(open) => {
          setLightboxOpen(open);
          if (!open) setLightboxIndex(0);
        }}
        onNavigate={setLightboxIndex}
        showActions={true}
        onSetPrimary={handleSetPrimary}
      />
    )}
    </>
  );
}
