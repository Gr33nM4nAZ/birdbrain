

# Plan: Fix Voice Command Recognition, ElevenLabs Badge Placement, and Mic Refresh

## Issues Identified

| Issue | Root Cause | Solution |
|-------|------------|----------|
| "done"/"save" misheard as "John"/"Don"/"say" | AI prompt doesn't handle phonetic confusion | Add explicit phonetic examples and aliases |
| Garbled text (Cyrillic/Georgian chars) | ElevenLabs transcribes background noise as random characters | Filter non-ASCII garbage before displaying |
| ElevenLabs badge in wrong place | Badge is at line 1330 in color picker, far from mic at line 954 | Move badge next to mic button in header card |
| No "refresh mic" command | Not implemented | Add to AI prompt and implement handler |
| Language confusion | No explicit language setting in ElevenLabs config | Set `language: 'en'` in scribe options |

---

## Technical Changes

### 1. Fix ElevenLabs Hook - Set English Language & Add Refresh Method

**File: `src/hooks/useElevenLabsVoice.tsx`**

Add explicit English language setting and expose a refresh method:

```typescript
const scribe = useScribe({
  modelId: 'scribe_v2_realtime',
  commitStrategy: CommitStrategy.VAD,
  language: 'en',  // Force English only
  onCommittedTranscript: (data) => {
    // Filter garbled/non-ASCII text before passing up
    const cleanText = filterGarbledText(data.text);
    if (cleanText) {
      onTranscriptRef.current?.(cleanText);
    }
  },
  // ...
});

// Add refresh function
const refreshMic = useCallback(async () => {
  console.log('[ElevenLabs] Refreshing mic connection');
  scribe.disconnect();
  tokenRef.current = null;
  // Small delay then reconnect
  setTimeout(async () => {
    await startListening();
  }, 300);
}, [scribe, startListening]);

return {
  // ... existing returns
  refreshMic,  // New export
};
```

Add helper to filter garbage:
```typescript
// Filter out garbled non-Latin transcripts (noise artifacts)
function filterGarbledText(text: string): string | null {
  if (!text) return null;
  
  // Check if mostly non-ASCII Latin characters (Cyrillic, Georgian, etc.)
  const latinChars = text.match(/[a-zA-Z0-9\s,.!?'-]/g) || [];
  const ratio = latinChars.length / text.length;
  
  // If less than 50% Latin, it's probably garbage from background noise
  if (ratio < 0.5) {
    console.log('[ElevenLabs] Filtered garbled text:', text);
    return null;
  }
  
  return text.trim();
}
```

### 2. Improve AI Prompt for Phonetic Confusion

**File: `supabase/functions/parse-egg-command/index.ts`**

Update the system prompt to handle common mishearings:

```typescript
const SYSTEM_PROMPT = `You are BirdBrain's egg collection voice assistant...

// Add phonetic confusion handling section:
CRITICAL - Common misheard words (ALWAYS treat these as their intended commands):
- "John", "Don", "dawn", "Dun", "Juan" → treat as "done" (confirm action)
- "say", "safe", "saved", "sake" → treat as "save" (confirm action)  
- "confirm", "confirmed", "firm" → confirm action
- "fresh mic", "refresh", "refresh mike", "restart mic" → mic_refresh action
- "clear mic", "reset mic", "new mic" → mic_refresh action

Actions:
- "collect": Log eggs...
- "confirm": Save/confirm staged eggs...
- "cancel": Clear staged eggs...
- "mic_refresh": Restart the microphone connection. No additional fields needed.
// ... rest of prompt

"refresh mic" / "restart mic" / "fresh mic" / "reset" →
{"commands": [{"action": "mic_refresh"}], "isQuery": false}

"done" / "John" / "Don" / "dawn" / "save" / "safe" / "say" / "confirm" →
{"commands": [{"action": "confirm"}], "isQuery": false}
`;
```

### 3. Add mic_refresh Action Type

**File: `supabase/functions/parse-egg-command/index.ts`**

Update the action type:
```typescript
interface EggCommand {
  action: "collect" | "set_box" | "confirm" | "cancel" | "query" | "mic_on" | "mic_off" | "mic_refresh" | "unknown";
  // ...
}
```

**File: `src/hooks/useEggVoiceCommands.tsx`**

Update VoiceAction type:
```typescript
export type VoiceAction = 'collect' | 'set_box' | 'confirm' | 'cancel' | 'query' | 'remove' | 'mic_on' | 'mic_off' | 'mic_refresh' | 'unknown';
```

### 4. Handle mic_refresh in EggCollectionMode

**File: `src/components/duties/EggCollectionMode.tsx`**

Add refresh ref and handler:
```typescript
// Line ~206: Add ref
const refreshMicRef = useRef<(() => Promise<void>) | null>(null);

// Line ~410: Keep ref updated
useEffect(() => {
  refreshMicRef.current = refreshMic;
}, [refreshMic]);

// Line ~233: Handle mic_refresh in processAICommands
case 'mic_refresh':
  micRefresh = true;
  break;

// Line ~345: Handle the action
if (micRefresh) {
  refreshMicRef.current?.();
  playAudioRef.current('mic_on');
  toast({ title: '🔄 Microphone refreshed' });
}
```

### 5. Move ElevenLabs Badge Next to Mic Button

**File: `src/components/duties/EggCollectionMode.tsx`**

Remove from line 1330:
```typescript
// DELETE this line from the color picker card
<ElevenLabsBadge />
```

Add after mic button (line ~974):
```typescript
{/* Mic Button */}
<Button ...>
  {/* ... mic button content ... */}
</Button>

{/* ElevenLabs attribution - RIGHT next to mic */}
<ElevenLabsBadge className="hidden sm:flex" />
</div>

{/* Mobile: Show badge below voice controls */}
<div className="sm:hidden mt-2 flex justify-end">
  <ElevenLabsBadge />
</div>
```

---

## Files Modified

| File | Changes |
|------|---------|
| `src/hooks/useElevenLabsVoice.tsx` | Add `language: 'en'`, filter garbled text, add `refreshMic` method |
| `supabase/functions/parse-egg-command/index.ts` | Add phonetic aliases for "done"/"save", add `mic_refresh` action |
| `src/hooks/useEggVoiceCommands.tsx` | Add `mic_refresh` to VoiceAction type |
| `src/components/duties/EggCollectionMode.tsx` | Move ElevenLabsBadge to mic button area, handle `mic_refresh` command |

---

## How This Fixes Each Issue

1. **"done" → "John"**: AI now knows to interpret "John", "Don", "dawn" as "done"
2. **"save" → "say"**: AI treats "say", "safe", "sake" as "save" 
3. **Garbled text**: Non-Latin characters filtered out before display
4. **Wrong language**: ElevenLabs explicitly set to English
5. **Refresh mic**: New voice command + API method to restart connection
6. **Badge placement**: Moved right next to the mic button where it belongs

---

## Testing Checklist

- [ ] Say "done" in noisy environment - should confirm
- [ ] Say "save" in noisy environment - should confirm  
- [ ] Say "refresh mic" - should restart connection
- [ ] Background noise should not show garbage characters
- [ ] ElevenLabs badge visible near mic button

