import { useState, useCallback, useRef } from 'react';

export type VoiceMode = 'browser' | 'elevenlabs';

/**
 * Hybrid TTS hook: free browser speechSynthesis (default) + premium ElevenLabs.
 * Same API surface regardless of mode — zero breaking changes for consumers.
 */
export function useVoiceReadback() {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [voiceMode, setVoiceMode] = useState<VoiceMode>('browser');
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  // ── Cleanup helpers ──

  const cleanupElevenLabs = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.removeAttribute('src');
      audioRef.current = null;
    }
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  }, []);

  const cleanupBrowser = useCallback(() => {
    if (typeof speechSynthesis !== 'undefined') {
      speechSynthesis.cancel();
    }
    utteranceRef.current = null;
  }, []);

  const cleanup = useCallback(() => {
    cleanupElevenLabs();
    cleanupBrowser();
    setIsSpeaking(false);
  }, [cleanupElevenLabs, cleanupBrowser]);

  const stopSpeaking = useCallback(() => {
    cleanup();
  }, [cleanup]);

  // ── Browser speechSynthesis engine (free, unlimited) ──

  const speakBrowser = useCallback((text: string): Promise<void> => {
    return new Promise((resolve) => {
      cleanup();

      if (typeof speechSynthesis === 'undefined') {
        console.warn('[VoiceReadback] speechSynthesis not supported');
        resolve();
        return;
      }

      const utterance = new SpeechSynthesisUtterance(text);
      utteranceRef.current = utterance;
      utterance.rate = 1.05;
      utterance.pitch = 1.0;

      // Pick a natural-sounding English voice
      const voices = speechSynthesis.getVoices();
      const preferred =
        voices.find((v) => v.name.includes('Samantha')) ||
        voices.find((v) => v.name.includes('Google US English')) ||
        voices.find((v) => v.lang.startsWith('en') && v.localService) ||
        voices.find((v) => v.lang.startsWith('en'));
      if (preferred) utterance.voice = preferred;

      utterance.onend = () => {
        setIsSpeaking(false);
        resolve();
      };
      utterance.onerror = () => {
        console.warn('[VoiceReadback] Browser TTS error');
        setIsSpeaking(false);
        resolve();
      };

      setIsSpeaking(true);
      speechSynthesis.speak(utterance);
    });
  }, [cleanup]);

  // ── ElevenLabs engine (premium, API-based) ──

  const speakElevenLabs = useCallback(async (text: string): Promise<void> => {
    cleanup();

    try {
      const url = import.meta.env.VITE_SUPABASE_URL;
      const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

      // iOS audio unlock: play silent audio synchronously within user gesture
      const audio = new Audio();
      audioRef.current = audio;
      audio.src =
        'data:audio/mp3;base64,SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjU4Ljc2LjEwMAAAAAAAAAAAAAAA//tQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWGluZwAAAA8AAAACAAABhgC7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7//////////////////////////////////////////////////////////////////8AAAAATGF2YzU4LjEzAAAAAAAAAAAAAAAAJAAAAAAAAAAAAYYoRwVHAAAAAAD/+1DEAAAH+ANoAAAAACIYA0gAAAATAAAMYAAADMDwyBg+D58uf/BwfB8Hz/5c//Lg+fwfB8+XB8/+D4f/lwfP/g+D/8uD58AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//tQxBgAAADSAAAAAAAAANIAAAAATEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVQ==';
      await audio.play().catch(() => {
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

      audio.src = audioUrl;
      setIsSpeaking(true);

      audio.onended = () => cleanup();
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

  // ── Public API (mode-aware) ──

  const speakConfirmation = useCallback(
    async (text: string): Promise<void> => {
      if (voiceMode === 'elevenlabs') {
        return speakElevenLabs(text);
      }
      return speakBrowser(text);
    },
    [voiceMode, speakBrowser, speakElevenLabs]
  );

  return {
    speakConfirmation,
    stopSpeaking,
    isSpeaking,
    voiceMode,
    setVoiceMode,
  };
}
