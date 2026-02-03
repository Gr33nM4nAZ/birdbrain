import { useState, useCallback, useRef, useEffect } from 'react';
import { useScribe, CommitStrategy } from '@elevenlabs/react';
import { supabase } from '@/integrations/supabase/client';

interface UseElevenLabsVoiceOptions {
  onTranscript?: (text: string) => void;
  onError?: (error: string) => void;
}

// Filter out garbled non-Latin transcripts (noise artifacts from background noise)
function filterGarbledText(text: string): string | null {
  if (!text || text.trim().length === 0) return null;
  
  // Check if mostly ASCII Latin characters (Cyrillic, Georgian, etc. are noise)
  const latinChars = text.match(/[a-zA-Z0-9\s,.!?'"-]/g) || [];
  const ratio = latinChars.length / text.length;
  
  // If less than 50% Latin, it's probably garbage from background noise
  if (ratio < 0.5) {
    console.log('[ElevenLabs] Filtered garbled text:', text);
    return null;
  }
  
  return text.trim();
}

export function useElevenLabsVoice(options?: UseElevenLabsVoiceOptions) {
  const [isConnecting, setIsConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const tokenRef = useRef<string | null>(null);

  // Use refs to avoid stale closure in useScribe callbacks
  const onTranscriptRef = useRef(options?.onTranscript);
  const onErrorRef = useRef(options?.onError);

  // Keep refs updated with latest callbacks
  useEffect(() => {
    onTranscriptRef.current = options?.onTranscript;
  }, [options?.onTranscript]);

  useEffect(() => {
    onErrorRef.current = options?.onError;
  }, [options?.onError]);

  const scribe = useScribe({
    modelId: 'scribe_v2_realtime',
    commitStrategy: CommitStrategy.VAD,
    // Note: language filtering done in filterGarbledText since SDK doesn't support language option
    onCommittedTranscript: (data) => {
      console.log('[ElevenLabs] Raw transcript:', data.text);
      // Filter garbled/non-ASCII text before passing up
      const cleanText = filterGarbledText(data.text);
      if (cleanText) {
        console.log('[ElevenLabs] Committed transcript:', cleanText);
        onTranscriptRef.current?.(cleanText);
      }
    },
    onPartialTranscript: (data) => {
      // Also filter partials to avoid showing garbage
      const cleanText = filterGarbledText(data.text);
      if (cleanText) {
        console.log('[ElevenLabs] Partial:', cleanText);
      }
    },
  });

  const startListening = useCallback(async () => {
    setIsConnecting(true);
    setError(null);

    try {
      // Request microphone permission first
      await navigator.mediaDevices.getUserMedia({ audio: true });

      // Get token from edge function
      const { data, error: fnError } = await supabase.functions.invoke('elevenlabs-scribe-token');

      if (fnError || !data?.token) {
        throw new Error(fnError?.message || 'Failed to get transcription token');
      }

      tokenRef.current = data.token;

      // Connect to ElevenLabs realtime transcription
      await scribe.connect({
        token: data.token,
        microphone: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      console.log('[ElevenLabs] Connected to realtime transcription');
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to start voice input';
      console.error('[ElevenLabs] Error:', errorMessage);
      setError(errorMessage);
      onErrorRef.current?.(errorMessage);
    } finally {
      setIsConnecting(false);
    }
  }, [scribe]);

  const stopListening = useCallback(() => {
    console.log('[ElevenLabs] Disconnecting');
    scribe.disconnect();
    tokenRef.current = null;
  }, [scribe]);

  // Refresh mic connection (disconnect then reconnect)
  const refreshMic = useCallback(async () => {
    console.log('[ElevenLabs] Refreshing mic connection');
    scribe.disconnect();
    tokenRef.current = null;
    // Small delay then reconnect
    await new Promise(resolve => setTimeout(resolve, 300));
    await startListening();
  }, [scribe, startListening]);

  return {
    isListening: scribe.isConnected,
    isConnecting,
    error,
    startListening,
    stopListening,
    refreshMic,
    partialTranscript: scribe.partialTranscript,
  };
}
