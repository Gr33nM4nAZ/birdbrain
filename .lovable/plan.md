

## Fix: Stale Closure in Voice Callback

### Root Cause

The `useElevenLabsVoice` hook passes `options?.onTranscript` directly to `useScribe`'s `onCommittedTranscript` callback. This creates a **stale closure** problem:

1. User stages eggs → `stagedEggs.length` becomes 3
2. `handleVoiceTranscript` is recreated with the new `stagedEggs.length`
3. BUT `useScribe` was initialized with the OLD callback reference
4. When user says "save", the old callback runs with `stagedEggs.length === 0`
5. The check `if (confirmedSave && stagedEggs.length > 0)` fails silently

When the mic is toggled off/on, `useScribe` reconnects and picks up the new callback.

### Solution

Use a `useRef` pattern to ensure the callback always references the latest function:

```text
// File: src/hooks/useElevenLabsVoice.tsx

┌──────────────────────────────────────────────────────────────┐
│ BEFORE (stale closure)                                        │
├──────────────────────────────────────────────────────────────┤
│ onCommittedTranscript: (data) => {                           │
│   options?.onTranscript?.(data.text);  // Captured once!     │
│ }                                                             │
├──────────────────────────────────────────────────────────────┤
│ AFTER (always-fresh reference)                                │
├──────────────────────────────────────────────────────────────┤
│ const onTranscriptRef = useRef(options?.onTranscript);       │
│                                                               │
│ useEffect(() => {                                             │
│   onTranscriptRef.current = options?.onTranscript;           │
│ }, [options?.onTranscript]);                                  │
│                                                               │
│ onCommittedTranscript: (data) => {                           │
│   onTranscriptRef.current?.(data.text);  // Always current!  │
│ }                                                             │
└──────────────────────────────────────────────────────────────┘
```

### Changes

**File: `src/hooks/useElevenLabsVoice.tsx`**

1. Add a `useRef` to store the latest `onTranscript` callback
2. Add a `useEffect` to update the ref whenever the callback changes
3. Update the `onCommittedTranscript` handler to call the ref
4. Same pattern for `onError` callback

### Updated Code

```typescript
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
      onTranscriptRef.current?.(data.text);  // Always calls latest
    },
    onPartialTranscript: (data) => {
      console.log('[ElevenLabs] Partial:', data.text);
    },
  });

  const startListening = useCallback(async () => {
    setIsConnecting(true);
    setError(null);

    try {
      await navigator.mediaDevices.getUserMedia({ audio: true });

      const { data, error: fnError } = await supabase.functions.invoke('elevenlabs-scribe-token');

      if (fnError || !data?.token) {
        throw new Error(fnError?.message || 'Failed to get transcription token');
      }

      tokenRef.current = data.token;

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
      onErrorRef.current?.(errorMessage);  // Use ref here too
    } finally {
      setIsConnecting(false);
    }
  }, [scribe]);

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
```

### Why This Works

- The `useScribe` callbacks are created once when the component mounts
- Instead of capturing `options.onTranscript` directly (which would be stale), they now read from `onTranscriptRef.current`
- The `useEffect` keeps `onTranscriptRef.current` always pointing to the latest callback
- When user says "save", the callback correctly sees `stagedEggs.length === 3`

### Summary

| File | Change |
|------|--------|
| `src/hooks/useElevenLabsVoice.tsx` | Add refs for callbacks + useEffects to keep them fresh |

### Expected Result

- User stages 3 eggs via voice
- User says "save" or "done"
- System correctly sees `stagedEggs.length === 3` and saves eggs
- No need to toggle mic off/on

