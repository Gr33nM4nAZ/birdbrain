

## Problem

The AI Illustration Generator component IS in the code (lines 610-625 of AddBird.tsx), but there are two issues causing it to fail or be invisible:

1. **Positioning problem**: The illustration generator sits between "Profile Photos" and "Notes" -- deep in a long form. On mobile especially, it's easy to miss. It also only appears *after* photos finish uploading, so if the user scrolled past that section before uploads completed, it would never visually appear in their viewport.

2. **`birdId="pending"` breaks the edge function**: On the AddBird page, the bird doesn't exist yet, so the edge function tries to update `farm_birds` where `id = 'pending'` which silently fails. The illustration is generated but never persisted.

3. **No illustration on the EditBird page after save**: The user said they "added a new bird" -- meaning they completed the save and navigated away. The illustration generator on EditBird works (has real bird ID), but the user may not have gone back to edit.

## Fix Plan

### 1. Move illustration generator into the Photos card
Instead of a separate card below photos, embed it directly inside the "Profile Photos" card so it's immediately visible after uploading. This makes it impossible to miss.

### 2. Handle `birdId="pending"` gracefully
- On AddBird: skip the `farm_birds` update in the edge function when `birdId` is `"pending"` -- just return the generated illustration URL
- The URL and style are already saved to state (`illustrationUrl`, `illustrationStyle`) and included in the bird insert, so the data still persists when the user hits Save

### 3. Add a visual prompt after photo upload
After photos finish uploading, auto-scroll to or highlight the illustration generator section with a subtle animation to draw attention.

### 4. Fix edge function to handle "pending" birdId
Update `generate-bird-illustration/index.ts` to skip the `farm_birds` update when `birdId === "pending"` -- it should still generate the image and return the URL.

