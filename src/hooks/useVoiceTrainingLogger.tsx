import { useRef, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useFarm } from '@/hooks/useFarm';
import { useAuth } from '@/hooks/useAuth';

interface LogEntry {
  logId: string;
  transcript: string;
  parsedCommands: any[];
}

export function useVoiceTrainingLogger() {
  const { currentFarm } = useFarm();
  const { user } = useAuth();
  const sessionIdRef = useRef<string>(crypto.randomUUID());
  const pendingLogsRef = useRef<Map<string, LogEntry>>(new Map());

  // Generate a new session ID (call when duty page loads)
  const resetSession = useCallback(() => {
    sessionIdRef.current = crypto.randomUUID();
    pendingLogsRef.current.clear();
  }, []);

  // Log a parsed command immediately after parsing
  const logParsedCommand = useCallback(async (
    rawTranscript: string,
    parsedCommands: any[],
    parseMode: 'quick' | 'smart',
    context: {
      availableColors?: string[];
      availableBoxes?: string[];
      availableCartons?: string[];
      confidenceScore?: number;
      durationMs?: number;
    } = {}
  ): Promise<string | null> => {
    if (!currentFarm?.id || !user?.id) return null;

    const logId = crypto.randomUUID();

    try {
      const { error } = await supabase
        .from('voice_training_logs' as any)
        .insert({
          id: logId,
          farm_id: currentFarm.id,
          user_id: user.id,
          raw_transcript: rawTranscript,
          parse_mode: parseMode,
          parsed_commands: parsedCommands,
          available_colors: context.availableColors || [],
          available_boxes: context.availableBoxes || [],
          available_cartons: context.availableCartons || [],
          confidence_score: context.confidenceScore ?? (parseMode === 'quick' ? 1.0 : 0.8),
          session_id: sessionIdRef.current,
          duration_ms: context.durationMs || 0,
          was_corrected: false,
        } as any);

      if (error) {
        console.error('[VoiceTrainingLogger] Insert error:', error);
        return null;
      }

      // Track pending log for later confirmation update
      pendingLogsRef.current.set(logId, {
        logId,
        transcript: rawTranscript,
        parsedCommands,
      });

      return logId;
    } catch (err) {
      console.error('[VoiceTrainingLogger] Error logging command:', err);
      return null;
    }
  }, [currentFarm?.id, user?.id]);

  // Log confirmation - update all pending logs with final commands
  const logConfirmation = useCallback(async (finalCommands: any[]) => {
    if (pendingLogsRef.current.size === 0) return;

    const logIds = Array.from(pendingLogsRef.current.keys());

    try {
      for (const logId of logIds) {
        const entry = pendingLogsRef.current.get(logId);
        if (!entry) continue;

        const wasCorrected = JSON.stringify(entry.parsedCommands) !== JSON.stringify(finalCommands);
        const correctionType = wasCorrected
          ? detectCorrectionType(entry.parsedCommands, finalCommands)
          : null;

        await supabase
          .from('voice_training_logs' as any)
          .update({
            final_commands: finalCommands,
            was_corrected: wasCorrected,
            correction_type: correctionType,
          } as any)
          .eq('id', logId);
      }

      pendingLogsRef.current.clear();
    } catch (err) {
      console.error('[VoiceTrainingLogger] Error logging confirmation:', err);
    }
  }, []);

  // Log cancellation - mark all pending logs as cancelled
  const logCancellation = useCallback(async () => {
    if (pendingLogsRef.current.size === 0) return;

    const logIds = Array.from(pendingLogsRef.current.keys());

    try {
      for (const logId of logIds) {
        await supabase
          .from('voice_training_logs' as any)
          .update({
            final_commands: [],
            was_corrected: true,
            correction_type: 'cancelled',
          } as any)
          .eq('id', logId);
      }

      pendingLogsRef.current.clear();
    } catch (err) {
      console.error('[VoiceTrainingLogger] Error logging cancellation:', err);
    }
  }, []);

  return {
    sessionId: sessionIdRef.current,
    resetSession,
    logParsedCommand,
    logConfirmation,
    logCancellation,
  };
}

// Detect what type of correction was made
function detectCorrectionType(
  parsed: any[],
  final: any[]
): string {
  if (!final || final.length === 0) return 'cancelled';

  // Compare color distributions
  const parsedColors = getColorCounts(parsed);
  const finalColors = getColorCounts(final);

  const colorsMatch = JSON.stringify(parsedColors) === JSON.stringify(finalColors);
  const countsMatch = getTotalCount(parsed) === getTotalCount(final);

  if (!colorsMatch && !countsMatch) return 'other';
  if (!colorsMatch) return 'color';
  if (!countsMatch) return 'count';
  return 'other';
}

function getColorCounts(commands: any[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const cmd of commands) {
    if (cmd.color || cmd.shell_color) {
      const color = cmd.color || cmd.shell_color;
      counts[color] = (counts[color] || 0) + (cmd.count || 1);
    }
  }
  return counts;
}

function getTotalCount(commands: any[]): number {
  return commands.reduce((sum, cmd) => sum + (cmd.count || 1), 0);
}
