

## Problems

1. **Photos delete on touch without confirmation.** The photo grid overlay (star, position, delete buttons) uses `group-hover:opacity-100`. On mobile, tapping the card triggers hover, making the delete button appear under the finger, and the next tap fires delete. There is no confirmation dialog -- `handleDelete` in `BirdPhotoUpload.tsx` removes the photo immediately.

2. **Duplicate AI illustration rows.** The edge function inserts into `bird_profile_media` immediately (lines 199-213), AND `onIllustrationGenerated` appends to the local `photos` array. On EditBird save, the delete-all-then-reinsert flow handles it, but if the user generates multiple times without saving, orphan rows accumulate. Also, the edge function insert is redundant with the local-state-driven save.

## Fix

### 1. Add delete confirmation dialog to BirdPhotoUpload.tsx
- Add state for `deleteConfirmId` (the photo ID pending deletion).
- Show an `AlertDialog` when `deleteConfirmId` is set, asking "Remove this photo?"
- Only call the existing `handleDelete` logic when confirmed.
- This prevents accidental deletion on both mobile and desktop.

### 2. Fix mobile touch interaction on photo grid
- Remove the hover overlay entirely from the grid thumbnails. On mobile, hover-based overlays are fundamentally broken for touch.
- Instead, tapping a thumbnail opens the lightbox (existing behavior), and all actions (set primary, adjust position, delete) happen inside the lightbox bottom bar.
- Add a **Delete** button to the lightbox action bar (currently only has Star and Adjust).
- Pass `onDelete` prop to `ImageLightbox`.

### 3. Remove redundant AI illustration code
- **Remove the edge function's `bird_profile_media` insert** (lines 198-213 in `generate-bird-illustration/index.ts`). The local photos array + form save handles persistence.
- Keep the `farm_birds.illustration_url` update in the edge function (that's fine, it's a different field).
- Keep the `onIllustrationGenerated` callback that appends to `photos` -- this is the single source of truth for profile media.

### Files to change
- `src/components/BirdPhotoUpload.tsx` -- add AlertDialog for delete, remove hover overlay buttons from grid, pass onDelete to lightbox
- `src/components/ImageLightbox.tsx` -- add delete button with confirmation in bottom action bar
- `supabase/functions/generate-bird-illustration/index.ts` -- remove `bird_profile_media` insert (keep `farm_birds` update)

