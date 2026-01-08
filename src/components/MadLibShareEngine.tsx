import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useFarm } from '@/hooks/useFarm';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { 
  Egg, Bird, Heart, ShoppingBag, Sparkles, Baby, 
  RefreshCw, HelpCircle
} from 'lucide-react';
import { cn } from '@/lib/utils';

// Event types matching database CHECK constraint
type EventType = 
  | 'NEW_BIRD_SEXED_TAGGED' 
  | 'BIRD_SICK' 
  | 'BIRD_HEALS'
  | 'BIRD_FOR_SALE' 
  | 'BIRD_FIRST_EGG' 
  | 'HATCH_REVEAL' 
  | 'OTHER';

// Tones matching database CHECK constraint
type Tone = 'ENTHUSIASTIC' | 'SCIENTIFIC' | 'FUNNY' | 'PROUD' | 'NEUTRAL';

type FragmentType = 'OPENER' | 'DETAIL' | 'CLOSER';

interface Fragment {
  id: string;
  event_type: EventType;
  tone: Tone;
  fragment_type: FragmentType;
  text_template: string;
}

interface ContextData {
  birdId?: string;
  flockId?: string;
  batchId?: string;
  eggId?: string;
}

interface MadLibShareEngineProps {
  /** Initial event type hint based on context */
  suggestedEventType?: EventType;
  /** Context data for dynamic placeholders */
  contextData: ContextData;
  /** Callback when text is ready/updated */
  onTextReady?: (text: string) => void;
  /** Compact mode for inline embedding */
  compact?: boolean;
}

const EVENT_CONFIG: Record<EventType, { label: string; icon: React.ReactNode; emoji: string }> = {
  NEW_BIRD_SEXED_TAGGED: { label: 'New Bird', icon: <Bird className="h-4 w-4" />, emoji: '🐣' },
  BIRD_FIRST_EGG: { label: 'First Egg', icon: <Egg className="h-4 w-4" />, emoji: '🥚' },
  HATCH_REVEAL: { label: 'Hatch Day', icon: <Baby className="h-4 w-4" />, emoji: '🐤' },
  BIRD_FOR_SALE: { label: 'For Sale', icon: <ShoppingBag className="h-4 w-4" />, emoji: '💰' },
  BIRD_SICK: { label: 'Health Update', icon: <Heart className="h-4 w-4" />, emoji: '💊' },
  BIRD_HEALS: { label: 'Recovery', icon: <Sparkles className="h-4 w-4" />, emoji: '✨' },
  OTHER: { label: 'Other', icon: <HelpCircle className="h-4 w-4" />, emoji: '📝' },
};

const TONE_CONFIG: Record<Tone, { label: string; emoji: string }> = {
  ENTHUSIASTIC: { label: 'Excited', emoji: '🎉' },
  PROUD: { label: 'Proud', emoji: '🏆' },
  FUNNY: { label: 'Funny', emoji: '😂' },
  SCIENTIFIC: { label: 'Factual', emoji: '🔬' },
  NEUTRAL: { label: 'Neutral', emoji: '📋' },
};

/**
 * Mad-Lib 2.0 Social Share Engine
 * Assembles shareable text from OPENER + DETAIL + CLOSER fragments
 * with dynamic data population from the database
 */
export function MadLibShareEngine({ 
  suggestedEventType, 
  contextData, 
  onTextReady,
  compact = false 
}: MadLibShareEngineProps) {
  const { currentFarm } = useFarm();
  
  const [fragments, setFragments] = useState<Fragment[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [selectedEvent, setSelectedEvent] = useState<EventType>(suggestedEventType || 'NEW_BIRD_SEXED_TAGGED');
  const [selectedTone, setSelectedTone] = useState<Tone>('ENTHUSIASTIC');
  
  const [assembledText, setAssembledText] = useState('');
  const [editedText, setEditedText] = useState('');
  
  // Dynamic data from context
  const [dynamicData, setDynamicData] = useState<Record<string, string>>({});

  // Fetch all fragments once
  useEffect(() => {
    const fetchFragments = async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from('social_share_fragments')
        .select('*');
      
      if (!error && data) {
        setFragments(data as Fragment[]);
      }
      setLoading(false);
    };
    
    fetchFragments();
  }, []);

  // Fetch dynamic data based on context
  useEffect(() => {
    if (!currentFarm) return;

    const fetchDynamicData = async () => {
      const data: Record<string, string> = {
        FARM_NAME: currentFarm.farm_name,
      };

      try {
        // Fetch bird data if birdId provided
        if (contextData.birdId) {
          const { data: bird } = await supabase
            .from('farm_birds')
            .select(`
              display_name, leg_band_id, color_description, sex, hatch_date,
              farm_breed:farm_breeds (
                local_name,
                egg_shell_color,
                global_breed:global_breeds (common_name, egg_shell_color)
              )
            `)
            .eq('id', contextData.birdId)
            .single();

          if (bird) {
            data.BIRD_NAME = bird.display_name || bird.leg_band_id || 'Our bird';
            data.COLOR_DESCRIPTION = bird.color_description || 'beautiful';
            
            // Set sex-based terms and pronouns
            if (bird.sex === 'male') {
              data.SEX = 'rooster';
              data.HE_SHE = 'he';
              data.HIM_HER = 'him';
              data.HIS_HER = 'his';
              data.BOY_GIRL = 'boy';
              data.GUY_GAL = 'guy';
            } else if (bird.sex === 'female') {
              data.SEX = 'hen';
              data.HE_SHE = 'she';
              data.HIM_HER = 'her';
              data.HIS_HER = 'her';
              data.BOY_GIRL = 'girl';
              data.GUY_GAL = 'gal';
            } else {
              data.SEX = 'bird';
              data.HE_SHE = 'they';
              data.HIM_HER = 'them';
              data.HIS_HER = 'their';
              data.BOY_GIRL = 'friend';
              data.GUY_GAL = 'pal';
            }
            
            const farmBreed = bird.farm_breed as any;
            data.BREED_NAME = farmBreed?.local_name || 
                             farmBreed?.global_breed?.common_name || 
                             'heritage breed';
            data.EGG_COLOR = farmBreed?.egg_shell_color || 
                            farmBreed?.global_breed?.egg_shell_color || 
                            'beautiful';
            
            // Calculate age if hatch_date exists
            if (bird.hatch_date) {
              const hatchDate = new Date(bird.hatch_date);
              const now = new Date();
              const weeks = Math.floor((now.getTime() - hatchDate.getTime()) / (7 * 24 * 60 * 60 * 1000));
              if (weeks < 52) {
                data.AGE = `${weeks} weeks`;
              } else {
                const years = Math.floor(weeks / 52);
                data.AGE = `${years} year${years > 1 ? 's' : ''}`;
              }
            }
          }
        }

        // Fetch flock data if flockId provided
        if (contextData.flockId) {
          const { data: flock } = await supabase
            .from('flocks')
            .select('name, primary_species_group')
            .eq('id', contextData.flockId)
            .single();

          if (flock) {
            data.FLOCK_NAME = flock.name;
            data.SPECIES_GROUP = flock.primary_species_group || 'poultry';
          }
        }

        // Fetch batch data if batchId provided
        if (contextData.batchId) {
          const { data: batch } = await supabase
            .from('incubation_batches')
            .select('batch_name, total_eggs_set, total_hatched')
            .eq('id', contextData.batchId)
            .single();

          if (batch) {
            data.BATCH_NAME = batch.batch_name || 'our latest batch';
            data.HATCH_COUNT = String(batch.total_hatched || 0);
            data.EGGS_SET = String(batch.total_eggs_set || 0);
            if (batch.total_eggs_set && batch.total_hatched) {
              data.HATCH_RATE = `${Math.round((batch.total_hatched / batch.total_eggs_set) * 100)}%`;
            }
          }
        }

        // Fetch egg data if eggId provided
        if (contextData.eggId) {
          const { data: egg } = await supabase
            .from('eggs')
            .select('shell_color')
            .eq('id', contextData.eggId)
            .single();

          if (egg) {
            data.EGG_COLOR = egg.shell_color;
          }
        }
      } catch (error) {
        console.error('Error fetching dynamic data:', error);
      }

      setDynamicData(data);
    };

    fetchDynamicData();
  }, [currentFarm, contextData]);

  // Get available tones for selected event
  const availableTones = [...new Set(
    fragments
      .filter(f => f.event_type === selectedEvent)
      .map(f => f.tone)
  )];

  // Auto-select first available tone when event changes
  useEffect(() => {
    if (availableTones.length > 0 && !availableTones.includes(selectedTone)) {
      setSelectedTone(availableTones[0]);
    }
  }, [selectedEvent, availableTones, selectedTone]);

  // Random selection helper
  const pickRandom = <T,>(arr: T[]): T | null => {
    if (arr.length === 0) return null;
    return arr[Math.floor(Math.random() * arr.length)];
  };

  // Assemble text from fragments
  const assembleText = useCallback(() => {
    const eventFragments = fragments.filter(
      f => f.event_type === selectedEvent && f.tone === selectedTone
    );

    const opener = pickRandom(eventFragments.filter(f => f.fragment_type === 'OPENER'));
    const detail = pickRandom(eventFragments.filter(f => f.fragment_type === 'DETAIL'));
    const closer = pickRandom(eventFragments.filter(f => f.fragment_type === 'CLOSER'));

    const parts = [opener?.text_template, detail?.text_template, closer?.text_template]
      .filter(Boolean);

    let text = parts.join(' ');

    // Replace placeholders with dynamic data
    for (const [key, value] of Object.entries(dynamicData)) {
      text = text.replace(new RegExp(`\\[${key}\\]`, 'gi'), value);
    }

    // Clean up any remaining placeholders
    text = text.replace(/\[[\w_]+\]/g, '');

    return text.trim();
  }, [fragments, selectedEvent, selectedTone, dynamicData]);

  // Assemble text when selections change
  useEffect(() => {
    if (fragments.length === 0 || Object.keys(dynamicData).length === 0) return;
    
    const text = assembleText();
    setAssembledText(text);
    setEditedText(text);
    onTextReady?.(text);
  }, [fragments, selectedEvent, selectedTone, dynamicData, assembleText, onTextReady]);

  // Shuffle/regenerate text
  const handleShuffle = () => {
    const text = assembleText();
    setAssembledText(text);
    setEditedText(text);
    onTextReady?.(text);
  };

  // Handle text edit
  const handleTextChange = (value: string) => {
    setEditedText(value);
    onTextReady?.(value);
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-8 w-3/4" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }

  // Get available events (only show events that have fragments)
  const availableEvents = [...new Set(fragments.map(f => f.event_type))] as EventType[];

  return (
    <div className={cn("space-y-4", compact && "space-y-3")}>
      {/* Event Type Selector */}
      <div className="space-y-2">
        <Label className="text-sm font-medium">What are you sharing?</Label>
        <div className="flex flex-wrap gap-2">
          {availableEvents.map(event => {
            const config = EVENT_CONFIG[event];
            const isSelected = selectedEvent === event;
            return (
              <Badge
                key={event}
                variant={isSelected ? "default" : "outline"}
                className={cn(
                  "cursor-pointer transition-all gap-1.5 py-1.5 px-3",
                  isSelected && "ring-2 ring-primary/20"
                )}
                onClick={() => setSelectedEvent(event)}
              >
                <span>{config.emoji}</span>
                <span>{config.label}</span>
              </Badge>
            );
          })}
        </div>
      </div>

      {/* Tone Selector */}
      <div className="space-y-2">
        <Label className="text-sm font-medium">Pick your vibe</Label>
        <div className="flex flex-wrap gap-2">
          {availableTones.map(tone => {
            const config = TONE_CONFIG[tone];
            const isSelected = selectedTone === tone;
            return (
              <Badge
                key={tone}
                variant={isSelected ? "default" : "outline"}
                className={cn(
                  "cursor-pointer transition-all gap-1.5",
                  isSelected && "ring-2 ring-primary/20"
                )}
                onClick={() => setSelectedTone(tone)}
              >
                <span>{config.emoji}</span>
                <span>{config.label}</span>
              </Badge>
            );
          })}
        </div>
      </div>

      {/* Generated Text with Shuffle */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label className="text-sm font-medium">Your story</Label>
          <Button 
            variant="ghost" 
            size="sm" 
            onClick={handleShuffle}
            className="h-7 text-xs gap-1"
          >
            <RefreshCw className="h-3 w-3" />
            Shuffle
          </Button>
        </div>
        <Textarea
          value={editedText}
          onChange={(e) => handleTextChange(e.target.value)}
          rows={compact ? 3 : 4}
          className="text-sm resize-none"
          placeholder="Your share text will appear here..."
        />
        {editedText !== assembledText && (
          <p className="text-xs text-muted-foreground">
            Edited from original • <button 
              type="button"
              className="text-primary hover:underline" 
              onClick={() => {
                setEditedText(assembledText);
                onTextReady?.(assembledText);
              }}
            >
              Reset
            </button>
          </p>
        )}
      </div>
    </div>
  );
}