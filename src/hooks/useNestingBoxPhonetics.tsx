import { useMemo } from 'react';

interface NestingBox {
  id: string;
  name_or_number: string;
  housing_id?: string;
}

export interface PhoneticMapping {
  id: string;
  original: string;
  aliases: string[];
}

// Number words to digits and vice versa
const NUMBER_MAP: Record<string, string[]> = {
  '1': ['one', 'won', '1', 'first', 'I'],
  '2': ['two', 'to', 'too', '2', 'second', 'II'],
  '3': ['three', 'tree', 'free', '3', 'third'],
  '4': ['four', 'for', 'fore', '4', 'fourth'],
  '5': ['five', 'fife', '5', 'fifth'],
  '6': ['six', 'sex', 'sicks', '6', 'sixth'],
  '7': ['seven', '7', 'seventh'],
  '8': ['eight', 'ate', '8', 'eighth'],
  '9': ['nine', 'nein', '9', 'ninth'],
  '10': ['ten', '10', 'tenth'],
  '11': ['eleven', '11'],
  '12': ['twelve', '12', 'twelfth'],
};

// Reverse lookup: word -> digit
const WORD_TO_DIGIT: Record<string, string> = {};
Object.entries(NUMBER_MAP).forEach(([digit, words]) => {
  words.forEach(word => {
    WORD_TO_DIGIT[word.toLowerCase()] = digit;
  });
});

// Letter phonetics (NATO-ish and common mishearings)
const LETTER_MAP: Record<string, string[]> = {
  'a': ['a', 'ay', 'eh', 'alpha', 'able'],
  'b': ['b', 'be', 'bee', 'bravo', 'baker'],
  'c': ['c', 'see', 'sea', 'charlie'],
  'd': ['d', 'dee', 'delta'],
  'e': ['e', 'ee', 'echo'],
  'f': ['f', 'ef', 'foxtrot'],
  'g': ['g', 'gee', 'golf'],
  'h': ['h', 'aitch', 'hotel'],
  'i': ['i', 'eye', 'india'],
  'j': ['j', 'jay', 'juliet'],
  'k': ['k', 'kay', 'kilo'],
  'l': ['l', 'el', 'ell', 'lima'],
  'm': ['m', 'em', 'mike'],
  'n': ['n', 'en', 'november'],
  'o': ['o', 'oh', 'oscar'],
  'p': ['p', 'pee', 'papa'],
  'q': ['q', 'cue', 'queue', 'quebec'],
  'r': ['r', 'are', 'romeo'],
  's': ['s', 'es', 'sierra'],
  't': ['t', 'tee', 'tea', 'tango'],
  'u': ['u', 'you', 'uniform'],
  'v': ['v', 'vee', 'victor'],
  'w': ['w', 'double u', 'whiskey'],
  'x': ['x', 'ex', 'x-ray'],
  'y': ['y', 'why', 'yankee'],
  'z': ['z', 'zee', 'zed', 'zulu'],
};

// Common word mishearings for box-related terms
const WORD_VARIATIONS: Record<string, string[]> = {
  'box': ['box', 'bucks', 'Bach', 'blocks', 'walks', 'rocks', 'docks'],
  'nest': ['nest', 'next', 'best', 'rest', 'test', 'west'],
  'coop': ['coop', 'coup', 'cope', 'cup', 'coupe'],
  'earth': ['earth', 'birth', 'worth', 'Perth'],
  'blossom': ['blossom', 'blossoms', 'awesome', 'possum', 'Boston'],
};

/**
 * Generate phonetic aliases for a nesting box name
 * Handles numbers, letters, and common mishearings
 */
function generatePhoneticAliases(boxName: string): string[] {
  const original = boxName.toLowerCase().trim();
  const aliases = new Set<string>([original, boxName]);
  
  // Check if it's a pure number
  if (NUMBER_MAP[original]) {
    NUMBER_MAP[original].forEach(alias => aliases.add(alias));
    return [...aliases];
  }
  
  // Check if it's a single letter
  if (original.length === 1 && LETTER_MAP[original]) {
    LETTER_MAP[original].forEach(alias => aliases.add(alias));
    return [...aliases];
  }
  
  // Handle patterns like "A1", "B2", "Box 1", etc.
  const letterNumberMatch = original.match(/^([a-z])\s*(\d+)$/i);
  if (letterNumberMatch) {
    const [, letter, number] = letterNumberMatch;
    const letterAliases = LETTER_MAP[letter.toLowerCase()] || [letter];
    const numberAliases = NUMBER_MAP[number] || [number];
    
    // Generate all combinations
    letterAliases.forEach(l => {
      numberAliases.forEach(n => {
        aliases.add(`${l}${n}`);
        aliases.add(`${l} ${n}`);
        aliases.add(`${l}-${n}`);
      });
    });
  }
  
  // Handle "Box N" pattern
  const boxNumberMatch = original.match(/^(box|nest|nesting)\s*(\d+)$/i);
  if (boxNumberMatch) {
    const [, prefix, number] = boxNumberMatch;
    const prefixAliases = WORD_VARIATIONS[prefix.toLowerCase()] || [prefix];
    const numberAliases = NUMBER_MAP[number] || [number];
    
    prefixAliases.forEach(p => {
      numberAliases.forEach(n => {
        aliases.add(`${p}${n}`);
        aliases.add(`${p} ${n}`);
      });
    });
    
    // Also add just the number
    numberAliases.forEach(n => aliases.add(n));
  }
  
  // Handle compound names like "Earth Blossom 1"
  const words = original.split(/\s+/);
  if (words.length > 1) {
    const lastWord = words[words.length - 1];
    
    // If last word is a number, generate variations
    if (NUMBER_MAP[lastWord]) {
      NUMBER_MAP[lastWord].forEach(numAlias => {
        // Replace last word with alias
        const newWords = [...words.slice(0, -1), numAlias];
        aliases.add(newWords.join(' '));
        aliases.add(newWords.join('')); // No spaces
      });
    }
    
    // Generate variations with word mishearings
    words.forEach((word, idx) => {
      const variations = WORD_VARIATIONS[word.toLowerCase()];
      if (variations) {
        variations.forEach(v => {
          const newWords = [...words];
          newWords[idx] = v;
          aliases.add(newWords.join(' '));
        });
      }
    });
  }
  
  // Also add numeric-only version if there's a number at the end
  const trailingNumber = original.match(/(\d+)$/);
  if (trailingNumber) {
    NUMBER_MAP[trailingNumber[1]]?.forEach(alias => aliases.add(alias));
  }
  
  return [...aliases].filter(Boolean);
}

/**
 * Format aliases for AI prompt context
 */
export function formatBoxesWithPhonetics(boxes: Array<{ name_or_number: string }>): string {
  return boxes.map(box => {
    const aliases = generatePhoneticAliases(box.name_or_number);
    // Limit to top 5 most relevant aliases
    const topAliases = aliases.slice(0, 5).filter(a => a !== box.name_or_number.toLowerCase());
    return `- "${box.name_or_number}" (also: ${topAliases.join(', ')})`;
  }).join('\n');
}

/**
 * Hook to generate phonetic aliases for nesting boxes
 * Returns mappings from original names to all possible aliases
 */
export function useNestingBoxPhonetics(boxes: NestingBox[]): PhoneticMapping[] {
  return useMemo(() => {
    return boxes.map(box => ({
      id: box.id,
      original: box.name_or_number,
      aliases: generatePhoneticAliases(box.name_or_number),
    }));
  }, [boxes]);
}

/**
 * Find a box by matching against phonetic aliases
 */
export function findBoxByPhonetic(
  boxes: Array<{ id: string; name_or_number: string; housing_id?: string }>,
  phoneticMappings: PhoneticMapping[],
  spokenName: string
): { id: string; name_or_number: string; housing_id?: string } | null {
  const normalizedSpoken = spokenName.toLowerCase().trim();
  
  // First, try exact match
  const exactMatch = boxes.find(b => 
    b.name_or_number.toLowerCase() === normalizedSpoken
  );
  if (exactMatch) return exactMatch;
  
  // Then try alias match
  for (const mapping of phoneticMappings) {
    if (mapping.aliases.some(alias => 
      alias.toLowerCase() === normalizedSpoken ||
      normalizedSpoken.includes(alias.toLowerCase()) ||
      alias.toLowerCase().includes(normalizedSpoken)
    )) {
      return boxes.find(b => b.id === mapping.id) || null;
    }
  }
  
  return null;
}
