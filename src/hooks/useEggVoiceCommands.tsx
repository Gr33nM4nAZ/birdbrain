import { useCallback, useMemo } from 'react';

// Egg destination types - exported for use in collection components
export type EggDestination = 'sale' | 'incubation' | 'farm_consumption';

// Voice action types for the enhanced hands-free experience
export type VoiceAction = 'collect' | 'set_box' | 'set_carton' | 'confirm' | 'cancel' | 'query' | 'remove' | 'mic_on' | 'mic_off' | 'mic_refresh' | 'unknown';

export interface EggCommand {
  action: VoiceAction;
  count: number;
  color: string | null;
  destination?: EggDestination;
  nesting_box?: string;
  carton?: string;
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

// Control command patterns - expanded for phonetic resilience
const CONFIRM_PATTERNS = [
  'done', 'john', 'don', 'dawn', 'dun', 'gun',
  'save', 'say', 'safe', 'saved', 'sake', 'saves', 'sav',
  'confirm', 'confirmed', 'firm', 'affirm',
  'finished', 'complete', 'submit', 'yes', 'okay', 'ok', 'yep', 'yeah',
  "that's all", 'thats all'
];

const CANCEL_PATTERNS = [
  'cancel', 'cancelled', 'can sell', 'counsel',
  'clear', 'cleared', 'claire', 'clare',
  'never mind', 'nevermind', 'forget it', 'start over', 'redo',
  'abort', 'stop that', 'no', 'nope', 'undo', 'delete', 'remove all'
];

const MIC_OFF_PATTERNS = [
  'mic off', 'mike off', 'bike off', 'my cough', 'might off',
  'stop listening', 'turn off mic', 'pause', 'mute', 'quiet',
  'stop', 'enough', 'shut up', 'be quiet', 'paul'
];

const MIC_ON_PATTERNS = [
  'mic on', 'mike on', 'bike on', 'my con', 'might on',
  'start listening', 'turn on microphone', 'resume listening',
  'listen', 'unmute', 'start mic', 'begin listening'
];

const MIC_REFRESH_PATTERNS = [
  'refresh mic', 'refresh mike', 'refresh bike', 'refresh my',
  'restart mic', 'restart mike', 'restart bike',
  'fresh mic', 'fresh mike', 'reset mic', 'reset mike',
  'fix mic', 'fix mike', 'new mic', 'clear mic',
  'reconnect', 'mic reset', 'mike reset'
];

// All known colors for matching
const ALL_COLORS = [
  'White', 'Cream', 'Brown', 'Light Brown', 'Dark Brown',
  'Blue', 'Blue-Green', 'Green', 'Olive', 'Pink-Tinted', 'Speckled'
];

/**
 * Check if text matches any pattern from a list
 */
function matchesPattern(text: string, patterns: string[]): boolean {
  const lower = text.toLowerCase();
  return patterns.some(pattern => lower.includes(pattern));
}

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
 * Extract nesting box reference from text
 */
function extractNestingBox(text: string): string | null {
  // Match patterns like "box 1", "nesting box A", "nest 3", "bucks 2"
  const boxMatch = text.match(/(?:box|bucks|bach|blocks|walks|nesting box|nest box|next box|nest)\s*(\w+)/i);
  if (boxMatch) {
    return boxMatch[1];
  }
  return null;
}

/**
 * Extract carton reference from text
 */
function extractCarton(text: string): string | null {
  // Match patterns like "carton 1", "CRT-001", "carton one"
  const cartonMatch = text.match(/(?:carton|cart|car ten|carbon)\s*(\S+)/i);
  if (cartonMatch) {
    return cartonMatch[1];
  }
  return null;
}

/**
 * Parses a voice transcript into egg collection commands
 * Now handles all command types: collect, confirm, cancel, set_box, set_carton, mic control
 */
export function parseEggTranscript(transcript: string, availableColors: string[]): EggCommand[] {
  const text = transcript.toLowerCase().trim();
  
  // === CONTROL COMMANDS (check first, before any cleaning) ===
  
  // Check for mic refresh (most specific first)
  if (matchesPattern(text, MIC_REFRESH_PATTERNS)) {
    return [{ action: 'mic_refresh', count: 0, color: null }];
  }
  
  // Check for mic off
  if (matchesPattern(text, MIC_OFF_PATTERNS)) {
    return [{ action: 'mic_off', count: 0, color: null }];
  }
  
  // Check for mic on
  if (matchesPattern(text, MIC_ON_PATTERNS)) {
    return [{ action: 'mic_on', count: 0, color: null }];
  }
  
  // Check for confirm/save commands
  if (matchesPattern(text, CONFIRM_PATTERNS)) {
    return [{ action: 'confirm', count: 0, color: null }];
  }
  
  // Check for cancel/clear commands
  if (matchesPattern(text, CANCEL_PATTERNS)) {
    return [{ action: 'cancel', count: 0, color: null }];
  }
  
  // Check for nesting box selection (standalone)
  const boxRef = extractNestingBox(text);
  // Only return set_box if no color words are present
  const hasColorWord = Object.keys(COLOR_SYNONYMS).some(c => text.includes(c)) ||
    availableColors.some(c => text.toLowerCase().includes(c.toLowerCase()));
  
  if (boxRef && !hasColorWord) {
    return [{ action: 'set_box', count: 0, color: null, nesting_box: boxRef }];
  }
  
  // Check for carton selection (standalone)
  const cartonRef = extractCarton(text);
  if (cartonRef && !hasColorWord) {
    return [{ action: 'set_carton', count: 0, color: null, carton: cartonRef }];
  }
  
  // === EGG COLLECTION COMMANDS ===
  const commands: EggCommand[] = [];
  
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
        nesting_box: boxRef || undefined, // Include box if mentioned in same command
      });
    }
  }

  return commands;
}

/**
 * Hook for parsing egg collection voice commands
 * Now supports full command set including confirm, cancel, set_box, set_carton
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
