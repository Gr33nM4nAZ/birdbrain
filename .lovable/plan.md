

# Voice Confirmation Readback + Hatching Voice Mode

## Overview

Two major additions:
1. **TTS Readback for Egg Collection** -- After eggs are staged, ElevenLabs speaks a summary aloud and asks the user to confirm. The user can interrupt with "save"/"done" to skip the readback.
2. **Hatching Duty Voice Mode** -- A new `HatchCheckMode` component (similar to `EggCollectionMode`) for "Incubation: Hatch Check" duties, allowing voice-driven chick count staging into brooders.

---

## Part 1: TTS Readback Before Save

### New Edge Function: `elevenlabs-tts`

**File:** `supabase/functions/elevenlabs-tts/index.ts`

A simple edge function that calls the ElevenLabs TTS API and returns audio bytes. Uses the existing `ELEVENLABS_API_KEY` secret.

- Accepts `{ text, voiceId? }` in the POST body
- Calls `https://api.elevenlabs.io/v1/text-to-speech/{voiceId}` with `eleven_turbo_v2_5` model (low latency)
- Returns raw audio/mpeg binary
- Default voice: "Sarah" (`EXAVITQu4vr4xnSDxMaL`) -- clear, friendly female voice suitable for farm confirmations

### New Hook: `useVoiceReadback`

**File:** `src/hooks/useVoiceReadback.tsx`

A hook that:
- Exposes `speakConfirmation(text: string): Promise<void>` -- fetches TTS audio from the edge function and plays it
- Exposes `stopSpeaking()` -- stops any current playback immediately (for user interruptions)
- Exposes `isSpeaking: boolean` state
- Uses `fetch()` with `.blob()` (not `supabase.functions.invoke`) per best practices for binary audio
- Manages an `Audio` object ref for playback control

### Changes to `EggCollectionMode.tsx`

When `confirm` voice command is detected (and staged eggs exist):

1. **Before saving**, build a readback string from the staged egg state:
   - Count eggs by color: "3 blue eggs, 2 brown eggs"
   - Include nesting box if set: "from nesting box A2"
   - Include active carton: "going into CRT-001"
   - Include carton destination: "which is set for sale" / "which is set for incubation"
   - Full example: *"We got 3 blue eggs and 2 brown eggs from nesting box A2 going into CRT-001 which is set for sale. Would you like me to save?"*

2. **Speak the readback** via `useVoiceReadback`

3. **Wait for second confirmation** -- set a `pendingConfirmation` state flag. The next `confirm` voice command (or "yes") triggers the actual `confirmAndSaveEggs()`. A `cancel` command clears the pending state and keeps eggs staged.

4. **Interrupt support** -- If the user says "save"/"done" while the TTS is still playing, `stopSpeaking()` is called and save proceeds immediately. This is handled by checking `pendingConfirmation` in the voice handler -- if already pending, any confirm triggers immediate save.

### New Audio Feedback Type

Add `'readback'` to the `FeedbackType` union in `useAudioFeedback.tsx` -- a short ascending tone that plays right before TTS speaks, signaling "I'm about to talk."

### Updated Voice Command Flow

```text
User: "3 blue eggs box A2 carton 3"
System: [stages 3 blue eggs, sets box A2, sets carton CRT-003]
         Toast: "3 blue eggs staged"

User: "done" / "save"
System: [readback chime plays]
         TTS: "We got 3 blue eggs from nesting box A2 going into CRT-003 
               which is set for sale. Would you like me to save?"
         [pendingConfirmation = true]

User: "yes" / "save" / "done"  (can interrupt TTS)
System: [stops TTS if still playing]
         [saves eggs to database]
         [success chime plays]
```

---

## Part 2: Hatching Voice Mode (Chick Staging into Brooders)

### New Component: `HatchCheckMode`

**File:** `src/components/duties/HatchCheckMode.tsx`

A specialized duty UI (like `EggCollectionMode` but for hatch checks) that:

- Loads the incubation batch linked to the duty (via `related_asset_type: 'incubator'`)
- Shows batch info: batch name, eggs set, expected hatch date
- Loads available brooders for the farm
- Provides a **chick count staging** interface:
  - Breed selector (from the batch's linked breeds)
  - Number input or voice count
  - Active brooder selector
  - Sex toggle (unknown/male/female) for early sexing
- **Voice commands** reuse `useElevenLabsVoice` with a new parser:
  - "5 chicks brooder A" -> stage 5 chicks into Brooder A
  - "3 female, 2 male" -> stage with sex assignments
  - "done"/"save" -> triggers TTS readback then saves
- **TTS Readback**: *"We got 5 chicks going into Brooder Box A with 25 capacity. Would you like me to save?"*
- On save:
  - Creates/updates `brooder_batches` record (total_chicks_in)
  - Creates `brooder_chicks` records for each chick
  - Updates `incubation_batches.total_hatched`
  - Updates `brooders.is_occupied = true`

### New Hook: `useChickVoiceCommands`

**File:** `src/hooks/useChickVoiceCommands.tsx`

Similar to `useEggVoiceCommands` but for chick staging:
- Actions: `stage_chicks`, `set_brooder`, `set_sex`, `confirm`, `cancel`, `mic_on`, `mic_off`
- Parses: "5 chicks", "brooder A", "3 female 2 male"
- Reuses existing phonetic patterns for confirm/cancel/mic control

### Changes to `DutyDetail.tsx`

Add detection for "Hatch Check" duties (similar to how egg collection is detected):

```text
const isHatchCheckDuty = 
  templateName.includes('hatch') && templateName.includes('check') ||
  assetType === 'incubator';
```

Render `<HatchCheckMode>` for these duties instead of the default checklist UI.

---

## Files to Create

| File | Purpose |
|------|---------|
| `supabase/functions/elevenlabs-tts/index.ts` | TTS edge function |
| `src/hooks/useVoiceReadback.tsx` | TTS playback hook |
| `src/hooks/useChickVoiceCommands.tsx` | Voice parser for chick staging |
| `src/components/duties/HatchCheckMode.tsx` | Hatching duty voice UI |

## Files to Modify

| File | Change |
|------|--------|
| `src/components/duties/EggCollectionMode.tsx` | Add TTS readback before save, pendingConfirmation state |
| `src/hooks/useAudioFeedback.tsx` | Add 'readback' feedback type |
| `src/pages/DutyDetail.tsx` | Detect hatch check duties, render HatchCheckMode |
| `supabase/config.toml` | Add `[functions.elevenlabs-tts]` with `verify_jwt = false` |

