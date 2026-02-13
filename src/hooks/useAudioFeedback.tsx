import { useCallback, useRef } from 'react';

export type FeedbackType = 'mic_on' | 'mic_off' | 'save_success' | 'error' | 'egg_staged' | 'readback';

/**
 * Hook for playing audio feedback tones using Web Audio API
 * No external audio files needed - generates tones programmatically
 */
export function useAudioFeedback() {
  const audioContextRef = useRef<AudioContext | null>(null);

  const getAudioContext = useCallback(() => {
    if (!audioContextRef.current || audioContextRef.current.state === 'closed') {
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    // Resume if suspended (browser autoplay policy)
    if (audioContextRef.current.state === 'suspended') {
      audioContextRef.current.resume();
    }
    return audioContextRef.current;
  }, []);

  const playTone = useCallback((
    frequencies: number[],
    durations: number[],
    volume: number = 0.3,
    type: OscillatorType = 'sine'
  ) => {
    try {
      const ctx = getAudioContext();
      
      let startTime = ctx.currentTime;
      
      frequencies.forEach((freq, i) => {
        const oscillator = ctx.createOscillator();
        const gainNode = ctx.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(ctx.destination);
        
        oscillator.type = type;
        oscillator.frequency.setValueAtTime(freq, startTime);
        
        const duration = durations[i] || durations[0];
        
        gainNode.gain.setValueAtTime(volume, startTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, startTime + duration);
        
        oscillator.start(startTime);
        oscillator.stop(startTime + duration);
        
        startTime += duration * 0.8; // Slight overlap for smoother transitions
      });
    } catch (err) {
      console.warn('[AudioFeedback] Failed to play tone:', err);
    }
  }, [getAudioContext]);

  const play = useCallback((type: FeedbackType) => {
    switch (type) {
      case 'mic_on':
        // Ascending two-tone chime (C5 → E5) - cheerful "hello"
        playTone([523, 659], [0.12, 0.15], 0.25);
        break;
        
      case 'mic_off':
        // Descending two-tone (E5 → C5) - gentle "goodbye"
        playTone([659, 523], [0.12, 0.15], 0.25);
        break;
        
      case 'save_success':
        // Cheerful three-tone melody (C5 → E5 → G5) - success fanfare
        playTone([523, 659, 784], [0.1, 0.1, 0.2], 0.3);
        break;
        
      case 'egg_staged':
        // Quick soft blip (G4) - subtle confirmation
        playTone([392], [0.08], 0.15);
        break;
        
      case 'error':
        // Low buzz tone (A3) - indicates problem
        playTone([220, 196], [0.15, 0.2], 0.25, 'square');
        break;

      case 'readback':
        // Short ascending chime (C5 → G5) - "I'm about to speak"
        playTone([523, 784], [0.08, 0.12], 0.2);
        break;
        
      default:
        break;
    }
  }, [playTone]);

  return { play };
}
