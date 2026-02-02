import { useState, useCallback, useRef, useEffect } from 'react';
import { useScribe, CommitStrategy } from '@elevenlabs/react';
import { supabase } from '@/integrations/supabase/client';

interface UseElevenLabsVoiceOptions {
  onTranscript?: (text: string) => void;
  onError?: (error: string) => void;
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
    onCommittedTranscript: (data) => {
      console.log('[ElevenLabs] Committed transcript:', data.text);
      onTranscriptRef.current?.(data.text);
    },
    onPartialTranscript: (data) => {
      console.log('[ElevenLabs] Partial:', data.text);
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
  }, [scribe, options]);

  const stopListening = useCallback(() => {
    console.log('[ElevenLabs] Disconnecting');
    scribe.disconnect();
    tokenRef.current = null;
  }, [scribe]);

  return {
    isListening: scribe.isConnected,
    isConnecting,
    error,
    startListening,
    stopListening,
    partialTranscript: scribe.partialTranscript,
  };
}
