import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';

interface BreedColorInfo {
  breedId: string;
  breedName: string;
  color: string;
  eggsPerYear: number;
  birds: {
    id: string;
    displayName: string | null;
  }[];
}

interface ColorBreedMap {
  [color: string]: BreedColorInfo[];
}

interface LocationColorsResult {
  colorBreedMap: ColorBreedMap;
  dynamicColors: string[];
  loading: boolean;
  refetch: () => Promise<void>;
}

/**
 * Hook to fetch egg colors dynamically based on birds in a specific housing/flock location.
 * Implements the "Guessed Source" logic from Module 11.
 */
export function useLocationBreedColors(
  farmId: string | undefined,
  housingId?: string | null,
  flockId?: string | null
): LocationColorsResult {
  const [colorBreedMap, setColorBreedMap] = useState<ColorBreedMap>({});
  const [dynamicColors, setDynamicColors] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchColors = useCallback(async () => {
    if (!farmId) {
      setLoading(false);
      return;
    }

    setLoading(true);

    // Build query for female layer birds
    let query = supabase
      .from('farm_birds')
      .select(`
        id, display_name, leg_band_id, flock_id, location_id,
        farm_breed:farm_breeds (
          id, local_name, egg_shell_color, eggs_per_year_estimate,
          global_breed:global_breeds (common_name, egg_shell_color, eggs_per_year_estimate)
        )
      `)
      .eq('farm_id', farmId)
      .eq('sex', 'female')
      .eq('current_status', 'active');

    // Filter by location if provided
    if (housingId) {
      query = query.eq('location_id', housingId);
    } else if (flockId) {
      query = query.eq('flock_id', flockId);
    }

    const { data, error } = await query;

    if (error) {
      console.error('Error fetching location breed colors:', error);
      setLoading(false);
      return;
    }

    // Build color-to-breed map
    const newColorBreedMap: ColorBreedMap = {};
    
    (data || []).forEach((bird: any) => {
      const farmBreed = bird.farm_breed;
      if (!farmBreed) return;

      // Get egg color from farm breed or global breed
      const color = farmBreed.egg_shell_color || 
                    farmBreed.global_breed?.egg_shell_color;
      
      if (!color) return;

      // Normalize color name
      const normalizedColor = color.charAt(0).toUpperCase() + color.slice(1).toLowerCase();

      // Get breed info
      const breedName = farmBreed.local_name || 
                       farmBreed.global_breed?.common_name || 
                       'Unknown Breed';
      const eggsPerYear = farmBreed.eggs_per_year_estimate || 
                         farmBreed.global_breed?.eggs_per_year_estimate || 
                         0;

      // Initialize color entry if needed
      if (!newColorBreedMap[normalizedColor]) {
        newColorBreedMap[normalizedColor] = [];
      }

      // Find or create breed entry for this color
      let breedEntry = newColorBreedMap[normalizedColor].find(
        b => b.breedId === farmBreed.id
      );

      if (!breedEntry) {
        breedEntry = {
          breedId: farmBreed.id,
          breedName,
          color: normalizedColor,
          eggsPerYear,
          birds: [],
        };
        newColorBreedMap[normalizedColor].push(breedEntry);
      }

      // Add bird to breed entry
      breedEntry.birds.push({
        id: bird.id,
        displayName: bird.display_name || bird.leg_band_id,
      });
    });

    // Sort breeds within each color by eggs per year (descending) for guessing priority
    Object.values(newColorBreedMap).forEach(breeds => {
      breeds.sort((a, b) => b.eggsPerYear - a.eggsPerYear);
    });

    setColorBreedMap(newColorBreedMap);
    setDynamicColors(Object.keys(newColorBreedMap));
    setLoading(false);
  }, [farmId, housingId, flockId]);

  useEffect(() => {
    fetchColors();
  }, [fetchColors]);

  return {
    colorBreedMap,
    dynamicColors,
    loading,
    refetch: fetchColors,
  };
}

/**
 * Get the guessed breed and bird IDs for a collected egg based on color and location.
 * Implements the "Guessed Source Logic" from Module 11.
 */
export function getGuessedSource(
  colorBreedMap: ColorBreedMap,
  shellColor: string
): { guessedFarmBreedId: string | null; guessedBirdId: string | null } {
  const normalizedColor = shellColor.charAt(0).toUpperCase() + shellColor.slice(1).toLowerCase();
  const matchingBreeds = colorBreedMap[normalizedColor];

  if (!matchingBreeds || matchingBreeds.length === 0) {
    return { guessedFarmBreedId: null, guessedBirdId: null };
  }

  // Get all birds that lay this color
  const allBirds = matchingBreeds.flatMap(b => b.birds.map(bird => ({
    birdId: bird.id,
    breedId: b.breedId,
    eggsPerYear: b.eggsPerYear,
  })));

  if (allBirds.length === 1) {
    // Only one bird lays this color - high confidence
    return {
      guessedFarmBreedId: allBirds[0].breedId,
      guessedBirdId: allBirds[0].birdId,
    };
  }

  if (allBirds.length > 1) {
    // Multiple birds - pick breed with highest egg production
    // (already sorted by eggsPerYear descending)
    return {
      guessedFarmBreedId: matchingBreeds[0].breedId,
      guessedBirdId: null, // Can't determine which specific bird
    };
  }

  return { guessedFarmBreedId: null, guessedBirdId: null };
}
