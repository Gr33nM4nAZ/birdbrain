

# Fix: Auto-Trigger TTS Readback After Voice Staging

## The Real User Flow

1. User taps mic button to start voice input
2. User speaks: "3 white eggs from box A2"
3. Eggs get staged in the UI
4. **TTS immediately reads back**: "We got 3 white eggs from nesting box A2 going to CRT-002. Would you like me to save?"
5. User says "save" (commits) or "start over" (clears)

## What's Wrong Now

The TTS readback only triggers when the user says "done" or "save" -- it requires a **separate voice command** after staging. The user has to:
1. Speak egg info (stages eggs)
2. Then say "done" (triggers readback)
3. Then say "save" again (commits)

That's 3 steps instead of 2, and defeats the hands-free purpose.

## The Fix

After voice input stages eggs (`totalCollected > 0`), automatically call `triggerReadbackConfirmation()`. This happens in two places (Smart Mode and Quick Mode voice handlers).

### Changes in `EggCollectionMode.tsx`

**Smart Mode handler (around line 532):** Replace the toast-only feedback with an auto-readback trigger:

```
// BEFORE:
if (totalCollected > 0) {
  toast({ title: `Smart: ${totalCollected} eggs staged` });
}

// AFTER:
if (totalCollected > 0 && !confirmedSave) {
  // Auto-trigger TTS readback after staging
  triggerReadbackConfirmationRef.current?.();
}
```

**Quick Mode handler (around line 591):** Same change:

```
// BEFORE:
if (totalCollected > 0) {
  toast({ title: `Voice: ${totalCollected} eggs staged` });
}

// AFTER:
if (totalCollected > 0 && !confirmedSave) {
  triggerReadbackConfirmationRef.current?.();
}
```

The `!confirmedSave` guard prevents double-triggering if the user says "3 white eggs, save" in a single utterance (in that case, the confirm flow already handles it).

### Revert the button change

The "Confirm & Add" button should go back to saving directly (`confirmAndSaveEggs`), since the two-tap flow is not the intended UX. The hands-free readback is voice-driven, and the button is a manual fallback for when voice isn't being used.

## Files to Modify

| File | Change |
|------|--------|
| `src/components/duties/EggCollectionMode.tsx` | Auto-trigger readback after `totalCollected > 0` in both Smart and Quick mode handlers; revert button to direct save |

## What Stays the Same

- The `triggerReadbackConfirmation` function (already works correctly)
- The voice "save"/"done" confirmation flow (still needed as the second step)
- The iOS audio unlock in `useVoiceReadback.tsx` (still needed for mobile playback)
- The "start over" / cancel voice command (already clears staged eggs)
