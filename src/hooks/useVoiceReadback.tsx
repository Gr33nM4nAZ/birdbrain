import { useState, useCallback, useRef } from 'react';

/**
 * Hook for ElevenLabs TTS readback.
 * Fetches audio from the elevenlabs-tts edge function and plays it.
 * Supports interruption via stopSpeaking().
 */
export function useVoiceReadback() {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);

  const cleanup = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.removeAttribute('src');
      audioRef.current = null;
    }
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    setIsSpeaking(false);
  }, []);

  const stopSpeaking = useCallback(() => {
    cleanup();
  }, [cleanup]);

  const speakConfirmation = useCallback(async (text: string): Promise<void> => {
    // Stop any current playback first
    cleanup();

    try {
      const url = import.meta.env.VITE_SUPABASE_URL;
      const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

      const response = await fetch(`${url}/functions/v1/elevenlabs-tts`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: key,
          Authorization: `Bearer ${key}`,
        },
        body: JSON.stringify({ text }),
      });

      if (!response.ok) {
        console.warn('[VoiceReadback] TTS request failed:', response.status);
        return;
      }

      const blob = await response.blob();
      const audioUrl = URL.createObjectURL(blob);
      objectUrlRef.current = audioUrl;

      const audio = new Audio(audioUrl);
      audioRef.current = audio;
      setIsSpeaking(true);

      audio.onended = () => {
        cleanup();
      };

      audio.onerror = () => {
        console.warn('[VoiceReadback] Audio playback error');
        cleanup();
      };

      await audio.play();
    } catch (err) {
      console.warn('[VoiceReadback] Error:', err);
      cleanup();
    }
  }, [cleanup]);

  return { speakConfirmation, stopSpeaking, isSpeaking };
}
