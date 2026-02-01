import { useCallback, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { EggDestination, EggCommand } from './useEggVoiceCommands';

interface PerplexityCommand {
  action: 'collect' | 'query' | 'unknown';
  count?: number;
  color?: string;
  destination?: 'sale' | 'incubation' | 'farm_consumption';
  query?: string;
}

interface ParseResponse {
  commands: PerplexityCommand[];
  isQuery: boolean;
  queryResponse?: string;
}

interface UsePerplexityParserOptions {
  onError?: (error: string) => void;
}

/**
 * Hook for parsing egg commands using Perplexity AI
 * Provides smarter natural language understanding than pattern matching
 */
export function usePerplexityParser(options?: UsePerplexityParserOptions) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parseWithAI = useCallback(async (
    transcript: string,
    availableColors: string[]
  ): Promise<EggCommand[]> => {
    setIsLoading(true);
    setError(null);

    try {
      console.log('[PerplexityParser] Sending to AI:', transcript);

      const { data, error: fnError } = await supabase.functions.invoke('parse-egg-command', {
        body: { transcript, availableColors }
      });

      if (fnError) {
        throw new Error(fnError.message || 'Failed to parse command');
      }

      if (data.error) {
        throw new Error(data.error);
      }

      const response = data as ParseResponse;
      console.log('[PerplexityParser] AI response:', response);

      // Convert Perplexity commands to EggCommand format
      const commands: EggCommand[] = response.commands
        .filter(cmd => cmd.action === 'collect' && cmd.color)
        .map(cmd => ({
          action: 'collect' as const,
          count: cmd.count || 1,
          color: cmd.color!,
          destination: cmd.destination as EggDestination | undefined,
        }));

      return commands;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'AI parsing failed';
      console.error('[PerplexityParser] Error:', errorMessage);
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
