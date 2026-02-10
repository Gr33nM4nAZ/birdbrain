
# Move Voice Hint to Voice Controls Area

## The Problem
The voice usage hint ("Say 'three brown, two white for home'...") is sitting at the bottom of the "Tap to Stage" egg color picker card, where it looks out of place. It belongs near the microphone button and voice mode toggle in the header area.

## The Fix

**File:** `src/components/duties/EggCollectionMode.tsx`

1. **Remove** the voice hint block (lines ~1547-1554) from inside the "Tap to Stage" card
2. **Add** it just below the voice controls row in the header section (after the mic button area, around line ~1230), so it appears as a small subtitle under the Quick/Smart toggle and mic button
3. Keep the same conditional logic (`!isListening`) and mode-aware text (`parseMode === 'ai'` vs quick mode)
4. Also move the AI parsing spinner (`isAIParsing`) block alongside it

This is a straightforward cut-and-paste of about 12 lines within the same file. No logic changes, no new files.
