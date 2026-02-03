import { useCallback, useMemo } from 'react';

// Egg destination types - exported for use in collection components
export type EggDestination = 'sale' | 'incubation' | 'farm_consumption';

// Voice action types for the enhanced hands-free experience
export type VoiceAction = 'collect' | 'set_box' | 'confirm' | 'cancel' | 'query' | 'remove' | 'mic_on' | 'mic_off' | 'mic_refresh' | 'unknown';

export interface EggCommand {
  action: VoiceAction;
  count: number;
  color: string | null;
  destination?: EggDestination;
  nesting_box?: string;
  query?: string;
}

// Word to number mapping
const WORD_TO_NUM: Record<string, number> = {
  'one': 1, 'a': 1, 'an': 1,
  'two': 2, 'to': 2, 'too': 2,
  'three': 3,
  'four': 4, 'for': 4,
  'five': 5,
  'six': 6,
  'seven': 7,
  'eight': 8,
  'nine': 9,
  'ten': 10,
  'eleven': 11,
  'twelve': 12,
};

// Color synonyms for voice recognition
const COLOR_SYNONYMS: Record<string, string> = {
  'brown': 'Brown',
  'white': 'White',
  'cream': 'Cream',
  'blue': 'Blue',
  'green': 'Green',
  'olive': 'Olive',
  'pink': 'Pink-Tinted',
  'pink tinted': 'Pink-Tinted',
  'light brown': 'Light Brown',
  'dark brown': 'Dark Brown',
  'blue green': 'Blue-Green',
  'bluegreen': 'Blue-Green',
  'speckled': 'Speckled',
  'tan': 'Brown',
  'beige': 'Cream',
  'chocolate': 'Dark Brown',
  'terracotta': 'Dark Brown',
  'teal': 'Blue-Green',
  'mint': 'Green',
};
// Destination patterns for voice commands
const DESTINATION_PATTERNS: Record<string, EggDestination> = {
  'for home': 'farm_consumption',
  'for us': 'farm_consumption',
  'for the house': 'farm_consumption',
  'personal': 'farm_consumption',
  'keep': 'farm_consumption',
  'farm use': 'farm_consumption',
  'home use': 'farm_consumption',
  'for hatching': 'incubation',
  'for incubation': 'incubation',
  'to hatch': 'incubation',
  'incubate': 'incubation',
  'for sale': 'sale',
  'to sell': 'sale',
  'selling': 'sale',
};

// All known colors for matching
const ALL_COLORS = [
  'White', 'Cream', 'Brown', 'Light Brown', 'Dark Brown',
  'Blue', 'Blue-Green', 'Green', 'Olive', 'Pink-Tinted', 'Speckled'
];

/**
 * Cleans destination phrases from a segment for color/count parsing
 */
function cleanDestinationPhrases(segment: string): string {
  let cleaned = segment;
  for (const pattern of Object.keys(DESTINATION_PATTERNS)) {
    cleaned = cleaned.replace(new RegExp(pattern, 'gi'), '');
  }
  return cleaned.trim();
}

/**
 * Detects destination from a segment
 */
function detectSegmentDestination(segment: string): EggDestination | undefined {
  const segmentLower = segment.toLowerCase();
  for (const [pattern, dest] of Object.entries(DESTINATION_PATTERNS)) {
    if (segmentLower.includes(pattern)) {
      return dest;
    }
  }
  return undefined;
}

/**
 * Parses a voice transcript into egg collection commands
 * Handles phrases like:
 * - "three brown eggs"
 * - "two white, one blue"
 * - "brown egg"
 * - "5 olive"
 * - "three brown for home"
 * - "two white for hatching"
 * - "three brown for sale, one blue for hatching" (per-segment destinations!)
 */
export function parseEggTranscript(transcript: string, availableColors: string[]): EggCommand[] {
  const commands: EggCommand[] = [];
  const text = transcript.toLowerCase().trim();
  
  // Remove filler words but preserve segment structure
  const cleanedText = text
    .replace(/eggs?/gi, '')
    .replace(/collected?/gi, '')
    .replace(/got/gi, '')
    .replace(/found/gi, '')
    .replace(/please/gi, '')
    .replace(/and/gi, ',')
    .trim();

  // Split by comma or periods for multiple commands
  const segments = cleanedText.split(/[,.]/).filter(s => s.trim());

  for (const segment of segments) {
    // Detect destination FOR THIS SEGMENT (not globally)
    const segmentDestination = detectSegmentDestination(segment);
    
    // Clean destination phrases from segment for color/count parsing
    const cleanSegment = cleanDestinationPhrases(segment);
    const words = cleanSegment.split(/\s+/).filter(w => w.trim());
    
    let count = 1;
    let color: string | null = null;
    
    // Look for numbers (digit or word)
    for (const word of words) {
      // Check for digit
      const digit = parseInt(word, 10);
      if (!isNaN(digit) && digit > 0 && digit <= 20) {
        count = digit;
        continue;
      }
      
      // Check for word number
      if (WORD_TO_NUM[word]) {
        count = WORD_TO_NUM[word];
        continue;
      }
      
      // Check for color
      const lowerWord = word.toLowerCase();
      if (COLOR_SYNONYMS[lowerWord]) {
        color = COLOR_SYNONYMS[lowerWord];
        continue;
      }
      
      // Check if word directly matches available colors
      const matchedColor = availableColors.find(
        c => c.toLowerCase() === lowerWord || c.toLowerCase().startsWith(lowerWord)
      );
      if (matchedColor) {
        color = matchedColor;
      }
    }
    
    // Also check for multi-word colors like "light brown"
    const segmentLower = cleanSegment.toLowerCase();
    for (const [synonym, normalized] of Object.entries(COLOR_SYNONYMS)) {
      if (segmentLower.includes(synonym)) {
        color = normalized;
        break;
      }
    }

    if (color) {
      commands.push({
        action: 'collect',
        count,
        color,
        destination: segmentDestination, // Per-segment destination
      });
    }
  }

  return commands;
}

/**
 * Hook for parsing egg collection voice commands
 */
export function useEggVoiceCommands(availableColors: string[]) {
  const parseTranscript = useCallback((transcript: string): EggCommand[] => {
    return parseEggTranscript(transcript, availableColors);
  }, [availableColors]);

  const colorOptions = useMemo(() => {
    return [...new Set([...availableColors, ...ALL_COLORS])];
  }, [availableColors]);

  return {
    parseTranscript,
    colorOptions,
  };
}
