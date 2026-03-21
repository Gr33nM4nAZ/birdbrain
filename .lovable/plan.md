

## Plan: Fix Hatch Save UUID Error and Disable Voice Readback

### Problem 1: UUID Error on Save
In `HatchCheckMode.tsx` line 248, `farm_breed_id: batchInfo?.farm_breed_id || ''` passes an empty string when `farm_breed_id` is null. The `brooder_chicks` table expects a UUID, causing "invalid input syntax for type uuid".

**Fix**: Use `null` instead of empty string: `farm_breed_id: batchInfo?.farm_breed_id || null`

Also fix line 207 (offline path): `farmBreedId: batchInfo?.farm_breed_id || null`

### Problem 2: Voice Readback Without Voice Input
The "Save Chicks" button calls `triggerReadback()` which speaks a summary and waits for confirmation. But voice input isn't available/working, so the user hears audio but can't respond by voice. 

**Fix**: Remove the readback step entirely. The "Save Chicks" button should call `confirmAndSave` directly instead of `triggerReadback`. Remove the `pendingConfirmation` state toggle — just save on click. Remove the voice mic button and all voice-related imports/hooks (ElevenLabs, voice readback, audio feedback chimes) since voice is being turned off.

### Files Changed
- **`src/components/duties/HatchCheckMode.tsx`**:
  - Change `farm_breed_id` fallback from `''` to `null` (lines 207, 248)
  - Replace `triggerReadback` with direct `confirmAndSave` on the save button
  - Remove the floating mic button at the bottom
  - Remove voice-related hook calls (useElevenLabsVoice, useVoiceReadback, useChickVoiceCommands, useAudioFeedback) and all associated state/refs
  - Simplify button to just "Save Chicks" → `confirmAndSave`

