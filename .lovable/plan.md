

# Fix: TTS Readback Not Triggering on Button Tap

## Root Cause

The "Confirm & Add" button (`onClick={confirmAndSaveEggs}`) saves eggs directly to the database, completely bypassing the TTS readback confirmation flow. The readback is only wired into voice commands (when the user says "done" or "save"). Tapping the button skips the `triggerReadbackConfirmation` step entirely.

## The Fix

Modify the "Confirm & Add" button's `onClick` handler to go through the readback flow instead of saving immediately:

1. First tap of "Confirm & Add" calls `triggerReadbackConfirmation()` instead of `confirmAndSaveEggs()`
2. This speaks the summary ("We got 11 white eggs from nesting box A2 going into CRT-002...")
3. Sets `pendingConfirmation = true`
4. The button text changes to "Save Now" (or similar) while pending
5. Second tap (or voice "yes"/"save") calls `confirmAndSaveEggs()` to commit

This mirrors exactly how the voice flow works, but triggered by a button tap instead of a voice command.

## File to Modify

**`src/components/duties/EggCollectionMode.tsx`** -- Single change in one location:

- Update the "Confirm & Add" button's `onClick` to route through `triggerReadbackConfirmation` when not already pending
- When `pendingConfirmation` is true, the button calls `confirmAndSaveEggs` directly (the "second confirmation")
- Update button label to indicate state: "Confirm & Add" vs "Save Now"
- Apply the iOS audio unlock pattern from the stack overflow solution: create the `Audio` element synchronously in the click handler before the async TTS fetch, so mobile browsers allow playback

## Technical Detail

The button handler becomes:

```
onClick -> {
  if (pendingConfirmation) {
    // Second tap = save
    stopSpeaking();
    setPendingConfirmation(false);
    confirmAndSaveEggs();
  } else {
    // First tap = readback
    triggerReadbackConfirmation();
  }
}
```

The `useVoiceReadback` hook also needs the iOS audio unlock fix (create `Audio` element and call `.play().catch(() => {})` synchronously before the async fetch), since on mobile the async fetch breaks the user gesture context and prevents audio playback.

## Files to Modify

| File | Change |
|------|--------|
| `src/components/duties/EggCollectionMode.tsx` | Wire "Confirm & Add" button through readback flow; update button label based on `pendingConfirmation` state |
| `src/hooks/useVoiceReadback.tsx` | Apply iOS/mobile audio unlock pattern -- create Audio element synchronously before async TTS fetch |

