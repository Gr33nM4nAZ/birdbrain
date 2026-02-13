import { useCallback, useMemo } from 'react';

export type ChickVoiceAction = 'stage_chicks' | 'set_brooder' | 'set_sex' | 'confirm' | 'cancel' | 'mic_on' | 'mic_off' | 'mic_refresh' | 'unknown';

export interface ChickCommand {
  action: ChickVoiceAction;
  count: number;
  brooder?: string;
  sex?: 'male' | 'female' | 'unknown';
}

const WORD_TO_NUM: Record<string, number> = {
  'one': 1, 'a': 1, 'an': 1,
  'two': 2, 'to': 2, 'too': 2,
  'three': 3, 'four': 4, 'for': 4,
  'five': 5, 'six': 6, 'seven': 7,
  'eight': 8, 'nine': 9, 'ten': 10,
  'eleven': 11, 'twelve': 12,
  'fifteen': 15, 'twenty': 20,
};

const CONFIRM_PATTERNS = [
  'done', 'john', 'don', 'dawn', 'save', 'say', 'safe',
  'confirm', 'finished', 'complete', 'submit', 'yes', 'okay', 'ok', 'yep', 'yeah',
  "that's all", 'thats all',
];

const CANCEL_PATTERNS = [
  'cancel', 'clear', 'never mind', 'start over', 'redo', 'abort', 'undo', 'remove all',
];

const MIC_OFF_PATTERNS = ['mic off', 'mike off', 'stop listening', 'mute', 'pause', 'stop'];
const MIC_ON_PATTERNS = ['mic on', 'mike on', 'start listening', 'unmute', 'listen'];
const MIC_REFRESH_PATTERNS = ['refresh mic', 'restart mic', 'reset mic', 'fix mic', 'reconnect'];

function matchesPattern(text: string, patterns: string[]): boolean {
  const lower = text.toLowerCase();
  return patterns.some(p => lower.includes(p));
}

export function parseChickTranscript(transcript: string, brooderNames: string[]): ChickCommand[] {
  const text = transcript.toLowerCase().trim();

  // Control commands first
  if (matchesPattern(text, MIC_REFRESH_PATTERNS)) return [{ action: 'mic_refresh', count: 0 }];
  if (matchesPattern(text, MIC_OFF_PATTERNS)) return [{ action: 'mic_off', count: 0 }];
  if (matchesPattern(text, MIC_ON_PATTERNS)) return [{ action: 'mic_on', count: 0 }];
  if (matchesPattern(text, CONFIRM_PATTERNS)) return [{ action: 'confirm', count: 0 }];
  if (matchesPattern(text, CANCEL_PATTERNS)) return [{ action: 'cancel', count: 0 }];

  const commands: ChickCommand[] = [];

  // Check for brooder reference: "brooder A", "brooder box 1"
  const brooderMatch = text.match(/(?:brooder|broader|bruder|brewer)\s*(?:box\s*)?(\w+)/i);
  if (brooderMatch) {
    const brooderRef = brooderMatch[1];
    const matched = brooderNames.find(
      b => b.toLowerCase().includes(brooderRef) || brooderRef.includes(b.toLowerCase())
    );
    if (matched) {
      commands.push({ action: 'set_brooder', count: 0, brooder: matched });
    }
  }

  // Check for sex assignments: "3 female", "2 male", "3 female 2 male"
  const femaleMatch = text.match(/(\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty)\s*(?:female|hen|girl)/i);
  const maleMatch = text.match(/(\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty)\s*(?:male|rooster|boy|cockerel)/i);

  if (femaleMatch) {
    const count = parseInt(femaleMatch[1]) || WORD_TO_NUM[femaleMatch[1].toLowerCase()] || 1;
    commands.push({ action: 'stage_chicks', count, sex: 'female' });
  }
  if (maleMatch) {
    const count = parseInt(maleMatch[1]) || WORD_TO_NUM[maleMatch[1].toLowerCase()] || 1;
    commands.push({ action: 'stage_chicks', count, sex: 'male' });
  }

  // If no sex-specific match, look for general chick count
  if (!femaleMatch && !maleMatch) {
    const chickMatch = text.match(/(\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty)\s*(?:chick|chicks|hatched|hatch)/i);
    if (chickMatch) {
      const count = parseInt(chickMatch[1]) || WORD_TO_NUM[chickMatch[1].toLowerCase()] || 1;
      commands.push({ action: 'stage_chicks', count, sex: 'unknown' });
    } else {
      // Try bare number if chick context is implied
      const bareNum = text.match(/^(\d+)$/);
      if (bareNum) {
        commands.push({ action: 'stage_chicks', count: parseInt(bareNum[1]), sex: 'unknown' });
      }
    }
  }

  return commands;
}

export function useChickVoiceCommands(brooderNames: string[]) {
  const parseTranscript = useCallback(
    (transcript: string): ChickCommand[] => parseChickTranscript(transcript, brooderNames),
    [brooderNames]
  );

  return { parseTranscript };
}
