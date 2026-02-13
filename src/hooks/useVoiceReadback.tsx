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

      // iOS/mobile audio unlock: create and play a silent Audio element
      // synchronously within the user gesture context. This "unlocks" audio
      // playback so the async TTS fetch + play works afterwards.
      const audio = new Audio();
      audioRef.current = audio;
      // Play silent (empty src triggers a very short silence)
      audio.src = 'data:audio/mp3;base64,SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjU4Ljc2LjEwMAAAAAAAAAAAAAAA//tQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWGluZwAAAA8AAAACAAABhgC7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7//////////////////////////////////////////////////////////////////8AAAAATGF2YzU4LjEzAAAAAAAAAAAAAAAAJAAAAAAAAAAAAYYoRwVHAAAAAAD/+1DEAAAH+ANoAAAAACIYA0gAAAATAAAMYAAADMDwyBg+D58uf/BwfB8Hz/5c//Lg+fwfB8+XB8/+D4f/lwfP/g+D/8uD58AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//tQxBgAAADSAAAAAAAAANIAAAAATEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVQ==';
      await audio.play().catch(() => {
        // Silently ignore - this is just the unlock attempt
        console.log('[VoiceReadback] iOS audio unlock attempt');
      });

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

      // Reuse the already-unlocked Audio element
      audio.src = audioUrl;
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
