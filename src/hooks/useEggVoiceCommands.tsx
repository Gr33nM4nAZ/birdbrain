import { useCallback, useMemo } from 'react';

// Egg destination types - exported for use in collection components
export type EggDestination = 'sale' | 'incubation' | 'farm_consumption';

export interface EggCommand {
  action: 'collect' | 'remove' | 'unknown';
  count: number;
  color: string | null;
  destination?: EggDestination;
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
 * Parses a voice transcript into egg collection commands
 * Handles phrases like:
 * - "three brown eggs"
 * - "two white, one blue"
 * - "brown egg"
 * - "5 olive"
 * - "three brown for home"
 * - "two white for hatching"
 */
export function parseEggTranscript(transcript: string, availableColors: string[]): EggCommand[] {
  const commands: EggCommand[] = [];
  const text = transcript.toLowerCase().trim();
  
  // Check for destination pattern in the whole transcript
  let defaultDestination: EggDestination | undefined;
  for (const [pattern, dest] of Object.entries(DESTINATION_PATTERNS)) {
    if (text.includes(pattern)) {
      defaultDestination = dest;
      break;
    }
  }
  
  // Remove filler words
  const cleanedText = text
    .replace(/eggs?/gi, '')
    .replace(/collected?/gi, '')
    .replace(/got/gi, '')
    .replace(/found/gi, '')
    .replace(/please/gi, '')
    .replace(/and/gi, ',')
    // Remove destination phrases after extracting them
    .replace(/for home/gi, '')
    .replace(/for us/gi, '')
    .replace(/for the house/gi, '')
    .replace(/personal/gi, '')
    .replace(/keep/gi, '')
    .replace(/farm use/gi, '')
    .replace(/home use/gi, '')
    .replace(/for hatching/gi, '')
    .replace(/for incubation/gi, '')
    .replace(/to hatch/gi, '')
    .replace(/incubate/gi, '')
    .replace(/for sale/gi, '')
    .replace(/to sell/gi, '')
    .replace(/selling/gi, '')
    .trim();

  // Split by comma or periods for multiple commands
  const segments = cleanedText.split(/[,.]/).filter(s => s.trim());

  for (const segment of segments) {
    const words = segment.trim().split(/\s+/);
    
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
    const segmentLower = segment.toLowerCase().trim();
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
        destination: defaultDestination,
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
