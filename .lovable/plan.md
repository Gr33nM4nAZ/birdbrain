
## Plan: Hands-Free Voice Experience with Audio Feedback

### Problem Summary
Currently the user must:
1. Manually tap to start the microphone
2. Manually tap again to stop it
3. No audio confirmation when actions succeed

This breaks the hands-free experience when using devices like Meta Ray-Ban glasses or when hands are dirty from farm work.

### Solution Overview

Add three key improvements:
1. **Auto-start mic** when EggCollectionMode opens (optional, with user consent prompt)
2. **Voice commands** to control mic: "mic on", "mic off", "stop listening"
3. **Audio feedback tones** using Web Audio API for:
   - Mic successfully turned on (ascending chime)
   - Mic turned off (descending chime)
   - Eggs successfully saved to carton (success melody)

---

### Phase 1: Create Audio Feedback Hook

Create a new hook `useAudioFeedback` that generates tones using the Web Audio API (no external audio files needed).

**New file: `src/hooks/useAudioFeedback.tsx`**

```typescript
type FeedbackType = 'mic_on' | 'mic_off' | 'save_success' | 'error';

export function useAudioFeedback() {
  const play = useCallback((type: FeedbackType) => {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = ctx.createOscillator();
    const gainNode = ctx.createGain();
    
    oscillator.connect(gainNode);
    gainNode.connect(ctx.destination);
    
    switch (type) {
      case 'mic_on':
        // Ascending two-tone chime (C5 → E5)
        oscillator.frequency.setValueAtTime(523, ctx.currentTime);
        oscillator.frequency.setValueAtTime(659, ctx.currentTime + 0.1);
        gainNode.gain.setValueAtTime(0.3, ctx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.25);
        oscillator.start(ctx.currentTime);
        oscillator.stop(ctx.currentTime + 0.25);
        break;
        
      case 'mic_off':
        // Descending two-tone (E5 → C5)
        oscillator.frequency.setValueAtTime(659, ctx.currentTime);
        oscillator.frequency.setValueAtTime(523, ctx.currentTime + 0.1);
        // ...
        break;
        
      case 'save_success':
        // Cheerful three-tone melody (C5 → E5 → G5)
        // Multiple oscillators for chord effect
        break;
        
      case 'error':
        // Low buzz tone
        break;
    }
  }, []);
  
  return { play };
}
```

---

### Phase 2: Add Mic Control Voice Commands to AI Parser

Update the edge function to recognize mic control commands.

**File: `supabase/functions/parse-egg-command/index.ts`**

Add new action type:

```typescript
interface EggCommand {
  action: "collect" | "set_box" | "confirm" | "cancel" | "query" 
        | "mic_on" | "mic_off" | "unknown";  // NEW
  // ...
}
```

Update system prompt to handle:
- "mic on" / "start listening" / "turn on microphone" → `mic_on`
- "mic off" / "stop listening" / "turn off mic" / "pause" → `mic_off`

---

### Phase 3: Integrate Audio Feedback into EggCollectionMode

**File: `src/components/duties/EggCollectionMode.tsx`**

#### 3a. Import and use the audio hook

```typescript
import { useAudioFeedback } from '@/hooks/useAudioFeedback';

// Inside component
const { play: playAudio } = useAudioFeedback();
```

#### 3b. Play sounds on mic state changes

```typescript
// When mic starts
const handleStartListening = async () => {
  await startListening();
  playAudio('mic_on');
};

// When mic stops
const handleStopListening = () => {
  stopListening();
  playAudio('mic_off');
};
```

#### 3c. Play sound on successful save

```typescript
// In confirmAndSaveEggs success path
if (!error) {
  playAudio('save_success');
  toast({ title: `${newEggs.length} eggs added!` });
}
```

#### 3d. Handle mic control via voice

```typescript
// In processAICommands
case 'mic_on':
  if (!isListening) {
    startListening();
    playAudio('mic_on');
  }
  break;
  
case 'mic_off':
  if (isListening) {
    stopListening();
    playAudio('mic_off');
  }
  break;
```

---

### Phase 4: Auto-Start Mic on Duty Open (with consent)

Add a setting or just auto-start for returning users:

```typescript
// Option A: Always auto-start in Smart Mode
useEffect(() => {
  if (parseMode === 'ai' && canUseAI && hasCreditsForAI) {
    // Small delay to let component mount
    const timer = setTimeout(() => {
      startListening();
      playAudio('mic_on');
    }, 500);
    return () => clearTimeout(timer);
  }
}, []);

// Option B: Remember user preference in localStorage
const [autoStartMic, setAutoStartMic] = useLocalStorage('eggCollection.autoStartMic', false);
```

For now, we'll implement **Option A with Smart Mode** - if user has explicitly chosen Smart Mode, we auto-start the mic since they clearly want a hands-free experience.

---

### Summary of Changes

| File | Change |
|------|--------|
| `src/hooks/useAudioFeedback.tsx` | **NEW** - Web Audio API hook for feedback tones |
| `supabase/functions/parse-egg-command/index.ts` | Add `mic_on` and `mic_off` action types |
| `src/hooks/useAIParser.tsx` | Add mic action types to interface |
| `src/hooks/useEggVoiceCommands.tsx` | Add mic action types to export |
| `src/components/duties/EggCollectionMode.tsx` | Integrate audio feedback, handle mic commands, auto-start option |

---

### Expected Hands-Free Workflow

```text
[User opens Egg Collection duty in Smart Mode]
→ 🔔 Ascending chime plays
→ 🎤 Mic auto-starts

"3 brown eggs for sale"
→ System stages 3 brown eggs

"done"  
→ 🎵 Success melody plays
→ Eggs saved to carton

"mic off"
→ 🔔 Descending chime plays  
→ Mic stops listening

[Later, hands are dirty again]
"mic on"
→ 🔔 Ascending chime plays
→ Mic resumes
```

---

### Technical Details

**Web Audio API Tone Generation (no external files):**

```typescript
// Simple beep tone generator
function playTone(frequency: number, duration: number, volume = 0.3) {
  const ctx = new AudioContext();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  
  osc.connect(gain);
  gain.connect(ctx.destination);
  
  osc.type = 'sine';
  osc.frequency.value = frequency;
  gain.gain.setValueAtTime(volume, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + duration);
  
  osc.start();
  osc.stop(ctx.currentTime + duration);
}
```

**Frequency reference for pleasant tones:**
- C5: 523 Hz
- E5: 659 Hz
- G5: 784 Hz
- A5: 880 Hz

---

### Future Enhancements

- **Speech synthesis responses** via ElevenLabs TTS ("Saved 5 eggs")
- **User preference toggle** for audio feedback on/off
- **Distinct tones** for different egg colors or destinations
