
## Plan: Fix Voice-to-Text Duplication Bug

### Problem Analysis
The voice notes are producing garbled/duplicated text like "I II noticed II noticedI noticed..." due to a combination of issues:

1. **Dual Accumulation**: Both the hook and the component are accumulating text, leading to doubles
2. **Index Not Reset on New Session**: `lastProcessedIndexRef` is only reset via `resetTranscript()`, not when starting a new listening session
3. **Rapid State Updates**: The Web Speech API fires `onresult` very frequently, and React's batched state updates can cause the same transcript to be processed multiple times before `resetTranscript()` takes effect

---

### Solution

Refactor to use a **callback-based approach** instead of accumulating in state, and fix the session reset logic.

---

### Part 1: Fix useVoiceInput Hook

**File: `src/hooks/useVoiceInput.tsx`**

| Change | Reason |
|--------|--------|
| Add `onTranscript` callback option | Emit each final phrase immediately without accumulating |
| Reset `lastProcessedIndexRef` in `startListening` | Clear stale index when starting fresh |
| Remove internal accumulation | Let the consumer control accumulation |
| Add debounce protection | Prevent rapid duplicate emissions |

**New Implementation:**

```typescript
interface UseVoiceInputOptions {
  onTranscript?: (text: string) => void;
}

export function useVoiceInput(options?: UseVoiceInputOptions): UseVoiceInputReturn {
  // ... existing state

  const processedTextsRef = useRef<Set<string>>(new Set());

  recognition.onresult = (event: SpeechRecognitionEvent) => {
    // Clear silence timeout
    if (silenceTimeoutRef.current) {
      clearTimeout(silenceTimeoutRef.current);
    }

    // Process only NEW final results
    for (let i = lastProcessedIndexRef.current; i < event.results.length; i++) {
      const result = event.results[i];
      if (result.isFinal) {
        const text = result[0].transcript.trim();
        
        // Dedupe: Skip if we already emitted this exact text recently
        if (text && !processedTextsRef.current.has(text)) {
          processedTextsRef.current.add(text);
          
          // Callback-based: emit immediately
          if (options?.onTranscript) {
            options.onTranscript(text);
          } else {
            // Legacy: accumulate in state
            setTranscript(prev => prev ? prev + ' ' + text : text);
          }
        }
        
        lastProcessedIndexRef.current = i + 1;
      }
    }

    // Silence timeout
    silenceTimeoutRef.current = setTimeout(() => {
      recognitionRef.current?.stop();
    }, 3000);
  };

  const startListening = useCallback(() => {
    if (!recognitionRef.current || isListening) return;
    
    // CRITICAL: Reset tracking on new session
    lastProcessedIndexRef.current = 0;
    processedTextsRef.current.clear();
    setError(null);
    
    try {
      recognitionRef.current.start();
    } catch (err) {
      console.error('Failed to start recognition:', err);
    }
  }, [isListening]);

  // ...
}
```

---

### Part 2: Update QuickCompleteCard

**File: `src/components/qr/QuickCompleteCard.tsx`**

| Change | Reason |
|--------|--------|
| Use callback-based approach | Receive each phrase once, append directly |
| Remove useEffect watcher | No longer needed with callback |
| Use `useCallback` for stable handler | Prevent re-creating speech recognition on every render |

**New Implementation:**

```typescript
// Use callback to append directly - no double accumulation
const handleVoiceTranscript = useCallback((text: string) => {
  setNotes(prev => {
    const separator = prev && !prev.endsWith(' ') ? ' ' : '';
    return prev + separator + text;
  });
}, []);

const {
  isListening,
  isSupported,
  error: voiceError,
  startListening,
  stopListening,
} = useVoiceInput({ onTranscript: handleVoiceTranscript });

// Remove the useEffect that was watching transcript
```

---

### Files Summary

| File | Change |
|------|--------|
| `src/hooks/useVoiceInput.tsx` | Add callback option, reset refs on new session, add deduplication |
| `src/components/qr/QuickCompleteCard.tsx` | Switch to callback-based consumption, remove useEffect |

---

### Why This Fixes the Issue

1. **Single point of accumulation**: Only the component accumulates text (in `notes`), the hook no longer builds up an internal transcript state
2. **Clean session starts**: Resetting `lastProcessedIndexRef` to 0 when starting ensures fresh tracking each time the mic is tapped
3. **Deduplication set**: Prevents the same exact phrase from being emitted twice within a session
4. **No race conditions**: Direct callback means no async useEffect timing issues

---

### Testing Checklist

- Tap mic, say "I noticed something", verify text appears once
- Tap mic again, say a different phrase, verify no duplication
- Long continuous speech should appear as coherent text
- Stopping and restarting should work cleanly
