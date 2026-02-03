import { useCallback, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { EggDestination } from './useEggVoiceCommands';

// Extended command types for voice-first experience
export type VoiceAction = 'collect' | 'set_box' | 'confirm' | 'cancel' | 'query' | 'mic_on' | 'mic_off' | 'mic_refresh' | 'unknown';

export interface AIEggCommand {
  action: VoiceAction;
  count?: number;
  color?: string;
  destination?: EggDestination;
  nesting_box?: string;
  query?: string;
}

interface ParseResponse {
  commands: AIEggCommand[];
  isQuery: boolean;
  queryResponse?: string;
}

interface UseAIParserOptions {
  onError?: (error: string) => void;
}

/**
 * Hook for parsing egg commands using Lovable AI (Gemini)
 * Provides advanced natural language understanding with support for:
 * - Egg collection with color, count, destination, nesting box
 * - Nesting box selection via voice
 * - Confirm/save commands
 * - Cancel/clear commands
 */
export function useAIParser(options?: UseAIParserOptions) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parseWithAI = useCallback(async (
    transcript: string,
    availableColors: string[],
    availableBoxes?: string[]
  ): Promise<AIEggCommand[]> => {
    setIsLoading(true);
    setError(null);

    try {
      console.log('[AIParser] Sending to Lovable AI:', transcript);

      const { data, error: fnError } = await supabase.functions.invoke('parse-egg-command', {
        body: { 
          transcript, 
          availableColors,
          availableBoxes: availableBoxes || []
        }
      });

      if (fnError) {
        throw new Error(fnError.message || 'Failed to parse command');
      }

      if (data.error) {
        throw new Error(data.error);
      }

      const response = data as ParseResponse;
      console.log('[AIParser] AI response:', response);

      return response.commands || [];
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'AI parsing failed';
      console.error('[AIParser] Error:', errorMessage);
      setError(errorMessage);
      options?.onError?.(errorMessage);
      return [];
    } finally {
      setIsLoading(false);
    }
  }, [options]);

  return {
    parseWithAI,
    isLoading,
    error,
  };
}
