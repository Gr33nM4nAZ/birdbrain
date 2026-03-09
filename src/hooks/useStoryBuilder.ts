import { useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useFarm } from '@/hooks/useFarm';

export const EVENT_TYPES = [
  { value: 'BIRD_FIRST_EGG', label: 'First Egg', emoji: '🥚' },
  { value: 'HATCH_REVEAL', label: 'Hatch Reveal', emoji: '🐣' },
  { value: 'NEW_BIRD_SEXED_TAGGED', label: 'New Bird', emoji: '🐔' },
  { value: 'BIRD_FOR_SALE', label: 'Bird For Sale', emoji: '💰' },
  { value: 'BIRD_SICK', label: 'Bird Sick', emoji: '🤒' },
  { value: 'BIRD_HEALS', label: 'Bird Heals', emoji: '💚' },
] as const;

export const TONES = [
  { value: 'ENTHUSIASTIC', label: 'Enthusiastic', emoji: '🎉' },
  { value: 'FUNNY', label: 'Funny', emoji: '😂' },
  { value: 'PROUD', label: 'Proud', emoji: '🏆' },
  { value: 'SCIENTIFIC', label: 'Scientific', emoji: '🔬' },
  { value: 'NEUTRAL', label: 'Neutral', emoji: '📝' },
] as const;

interface BirdOption {
  id: string;
  display_name: string | null;
  breed_name: string | null;
  egg_color: string | null;
  species_group: string;
}

function pickRandom<T>(arr: T[]): T | undefined {
  if (arr.length === 0) return undefined;
  return arr[Math.floor(Math.random() * arr.length)];
}

function replacePlaceholders(template: string, data: Record<string, string>): string {
  let result = template;
  for (const [key, value] of Object.entries(data)) {
    result = result.split(`[${key}]`).join(value);
  }
  return result;
}

export function useStoryBuilder() {
  const { currentFarm } = useFarm();
  const [eventType, setEventType] = useState<string>('');
  const [tone, setTone] = useState<string>('');
  const [selectedBird, setSelectedBird] = useState<BirdOption | null>(null);
  const [birds, setBirds] = useState<BirdOption[]>([]);
  const [generatedText, setGeneratedText] = useState('');
  const [loading, setLoading] = useState(false);
  const [birdsLoading, setBirdsLoading] = useState(false);

  const fetchBirds = useCallback(async () => {
    if (!currentFarm) return;
    setBirdsLoading(true);
    const { data } = await supabase
      .from('farm_birds')
      .select('id, display_name, species_group, farm_breeds(local_name, global_breeds(common_name, egg_shell_color))')
      .eq('farm_id', currentFarm.id)
      .eq('current_status', 'active')
      .limit(200);

    const mapped: BirdOption[] = (data || []).map((b: any) => ({
      id: b.id,
      display_name: b.display_name,
      breed_name: b.farm_breeds?.local_name || b.farm_breeds?.global_breeds?.common_name || 'Unknown',
      egg_color: b.farm_breeds?.global_breeds?.egg_shell_color || null,
      species_group: b.species_group,
    }));
    setBirds(mapped);
    setBirdsLoading(false);
  }, [currentFarm]);

  const generate = useCallback(async () => {
    if (!eventType || !tone) return;
    setLoading(true);

    const { data: fragments } = await supabase
      .from('social_share_fragments')
      .select('text_template, fragment_type')
      .eq('event_type', eventType)
      .eq('tone', tone);

    if (!fragments || fragments.length === 0) {
      setGeneratedText('No templates found for this combination. Try a different event or tone!');
      setLoading(false);
      return;
    }

    const openers = fragments.filter(f => f.fragment_type === 'OPENER');
    const details = fragments.filter(f => f.fragment_type === 'DETAIL');
    const closers = fragments.filter(f => f.fragment_type === 'CLOSER');

    const opener = pickRandom(openers)?.text_template || '';
    const detail = pickRandom(details)?.text_template || '';
    const closer = pickRandom(closers)?.text_template || '';

    const raw = [opener, detail, closer].filter(Boolean).join(' ');

    const placeholderData: Record<string, string> = {
      BIRD_NAME: selectedBird?.display_name || 'our bird',
      BREED_NAME: selectedBird?.breed_name || 'our breed',
      EGG_COLOR: selectedBird?.egg_color || 'beautiful',
      FARM_NAME: currentFarm?.farm_name || 'our farm',
      SPECIES: selectedBird?.species_group || 'chicken',
    };

    setGeneratedText(replacePlaceholders(raw, placeholderData));
    setLoading(false);
  }, [eventType, tone, selectedBird, currentFarm]);

  const regenerate = useCallback(() => {
    generate();
  }, [generate]);

  return {
    eventType, setEventType,
    tone, setTone,
    selectedBird, setSelectedBird,
    birds, fetchBirds, birdsLoading,
    generatedText, setGeneratedText,
    generate, regenerate, loading,
  };
}
