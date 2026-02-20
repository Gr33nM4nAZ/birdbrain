import { useCallback, useMemo } from 'react';

// Egg destination types - kept for backwards compatibility but now determined by carton
export type EggDestination = 'sale' | 'incubation' | 'farm_consumption';

// Voice action types for the enhanced hands-free experience
export type VoiceAction = 'collect' | 'set_box' | 'set_carton' | 'confirm' | 'cancel' | 'query' | 'remove' | 'mic_on' | 'mic_off' | 'mic_refresh' | 'unknown';

export interface EggCommand {
  action: VoiceAction;
  count: number;
  color: string | null;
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

// Control command patterns - expanded for phonetic resilience
const CONFIRM_PATTERNS = [
  'done', 'john', 'don', 'dawn', 'dun', 'gun',
  'save', 'say', 'safe', 'saved', 'sake', 'saves', 'sav',
  'confirm', 'confirmed', 'firm', 'affirm',
  'finished', 'complete', 'submit', 'yes', 'okay', 'ok', 'yep', 'yeah',
  "that's all", 'thats all',
  'next', 'nex', 'necks', 'nets',
  'copy', 'copies', 'copied', 'coffee', 'capi'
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
 * Strip carton references from text BEFORE parsing egg counts
 * This prevents "carton 4" from being interpreted as "4 eggs"
 */
function stripCartonReference(text: string): { cleanedText: string; carton: string | null } {
  // Match patterns like "going into carton 3", "in carton 4", "to carton 1", "carton 2", "car ten 1", "carbon 2"
  const cartonMatch = text.match(/(?:(?:going\s+)?(?:in|into|to|for)\s+)?(?:carton|cart|car ten|carbon|cart in|car in)\s*(\S+)/i);
  if (cartonMatch) {
    return {
      cleanedText: text.replace(cartonMatch[0], '').trim(),
      carton: cartonMatch[1]
    };
  }
  return { cleanedText: text, carton: null };
}

/**
 * Strip nesting box references from text BEFORE parsing egg counts
 * This prevents "box 4" from being interpreted as "4 eggs"
 */
function stripBoxReference(text: string): { cleanedText: string; box: string | null } {
  // Match patterns like "from nesting box A2", "in box 1", "at box 3", "box 1", "bucks 2"
  const boxMatch = text.match(/(?:(?:from|in|at)\s+)?(?:nesting\s+box|nest\s+box|next\s+box|box|bucks|bach|blocks|walks|nest)\s*(\w+)/i);
  if (boxMatch) {
    return {
      cleanedText: text.replace(boxMatch[0], '').trim(),
      box: boxMatch[1]
    };
  }
  return { cleanedText: text, box: null };
}

/**
 * Check if text contains any color words
 */
function hasColorInText(text: string, availableColors: string[]): boolean {
  const lower = text.toLowerCase();
  
  // Check color synonyms
  if (Object.keys(COLOR_SYNONYMS).some(c => lower.includes(c))) {
    return true;
  }
  
  // Check available colors directly
  if (availableColors.some(c => lower.includes(c.toLowerCase()))) {
    return true;
  }
  
  return false;
}

/**
 * Parses a voice transcript into egg collection commands
 * CRITICAL: Strips carton/box references BEFORE parsing numbers to prevent
 * "11 blue eggs carton 4" from being parsed as "4 blue eggs"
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
  
  // === EXTRACT CONTEXT FIRST (before egg parsing) ===
  // This is CRITICAL to prevent "carton 4" from overwriting egg counts
  const { cleanedText: afterCarton, carton: cartonRef } = stripCartonReference(text);
  const { cleanedText: afterBox, box: boxRef } = stripBoxReference(afterCarton);
  
  // Check if there are any color words in the CLEANED text
  const hasColorWord = hasColorInText(afterBox, availableColors);
  
  // If ONLY carton was mentioned (no colors), return set_carton
  if (cartonRef && !hasColorWord && !boxRef) {
    return [{ action: 'set_carton', count: 0, color: null, carton: cartonRef }];
  }
  
  // If ONLY box was mentioned (no colors), return set_box
  if (boxRef && !hasColorWord && !cartonRef) {
    return [{ action: 'set_box', count: 0, color: null, nesting_box: boxRef }];
  }
  
  // === EGG COLLECTION COMMANDS ===
  // Parse from CLEANED text (carton/box references removed)
  const commands: EggCommand[] = [];
  
  // If carton was mentioned WITH colors, add set_carton FIRST
  if (cartonRef) {
    commands.push({ action: 'set_carton', count: 0, color: null, carton: cartonRef });
  }
  
  // If box was mentioned WITH colors, add set_box SECOND
  if (boxRef) {
    commands.push({ action: 'set_box', count: 0, color: null, nesting_box: boxRef });
  }
  
  // Now parse egg collection from the cleaned text (no carton/box numbers)
  const cleanedText = afterBox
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
    const words = segment.split(/\s+/).filter(w => w.trim());
    
    // Track numbers and colors with their positions
    const numbers: { value: number; index: number }[] = [];
    let colorInfo: { color: string; index: number } | null = null;
    
    for (let i = 0; i < words.length; i++) {
      const word = words[i];
      
      // Check for digit
      const digit = parseInt(word, 10);
      if (!isNaN(digit) && digit > 0 && digit <= 144) {
        numbers.push({ value: digit, index: i });
        continue;
      }
      
      // Check for word number
      if (WORD_TO_NUM[word]) {
        numbers.push({ value: WORD_TO_NUM[word], index: i });
        continue;
      }
      
      // Check for color (only track first color found)
      if (!colorInfo) {
        const lowerWord = word.toLowerCase();
        if (COLOR_SYNONYMS[lowerWord]) {
          colorInfo = { color: COLOR_SYNONYMS[lowerWord], index: i };
          continue;
        }
        const matchedColor = availableColors.find(
          c => c.toLowerCase() === lowerWord || c.toLowerCase().startsWith(lowerWord)
        );
        if (matchedColor) {
          colorInfo = { color: matchedColor, index: i };
        }
      }
    }
    
    // Also check for multi-word colors like "light brown"
    const segmentLower = segment.toLowerCase();
    if (!colorInfo) {
      for (const [synonym, normalized] of Object.entries(COLOR_SYNONYMS)) {
        if (segmentLower.includes(synonym)) {
          colorInfo = { color: normalized, index: 0 };
          break;
        }
      }
    }

    // Pick the number closest-before the color word
    let count = 1;
    if (colorInfo && numbers.length > 0) {
      const beforeColor = numbers.filter(n => n.index < colorInfo!.index);
      if (beforeColor.length > 0) {
        count = beforeColor[beforeColor.length - 1].value;
      } else {
        count = numbers[0].value;
      }
    } else if (numbers.length > 0) {
      count = numbers[0].value;
    }

    const color = colorInfo?.color ?? null;

    if (color) {
      commands.push({
        action: 'collect',
        count,
        color,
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
