

## Problem

The Flock Card Portrait / AI Illustration Generator UI is not visible on the EditBird page, even though photos exist. The conditional render on line 745 (`photos.filter(p => !p.isUploading).length > 0 && id`) should evaluate to true but appears to be failing at runtime.

## Fix

### 1. Remove the conditional wrapper (EditBird.tsx, line 745)
Always render the `BirdIllustrationGenerator` section when `id` exists. The component already handles the "no photo" case internally with a disabled button and helper text. Remove the `photos.filter(...)` guard.

### 2. Same fix in AddBird.tsx
Check if `AddBird.tsx` has the same conditional guard and simplify it similarly -- just show the generator once a photo has been uploaded (the component handles the empty state).

### 3. Verify the previously generated illustration displays
The screenshot shows "3 / 6 photos" but no AI illustration visible in the thumbnails. Confirm that the edge function's insert into `bird_profile_media` is actually working by checking if the illustration record exists in the database for this bird. If not, the `sort_order: 99` or missing columns could be causing a silent insert failure.

