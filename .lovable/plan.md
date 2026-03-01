

## Problem

The AI illustration is saved to `bird_gallery_media` (in the edge function), but the entire app reads bird photos from `bird_profile_media`. These are **two different tables**. The illustration never shows up because it's written to the wrong place.

Additionally, the `onIllustrationGenerated` callback in EditBird only sets state (`illustrationUrl`, `illustrationStyle`) -- it does NOT append the illustration to the `photos` array, so even when the user hits Save, the illustration isn't included in the `bird_profile_media` re-insert.

## Fix

### 1. Edge function: save to `bird_profile_media` instead of `bird_gallery_media`
Change the auto-save in `generate-bird-illustration/index.ts` to insert into `bird_profile_media` with `is_primary: false`, `media_type: 'photo'`, and `source_context: 'ai_illustration'` (if that column exists, otherwise skip it).

### 2. EditBird: append illustration to photos array on generation
Update the `onIllustrationGenerated` callback to also append the new illustration URL to the `photos` state with `isAiGenerated: true`, `isPrimary: false`. This ensures it persists through the delete-and-reinsert save flow.

### 3. AddBird: same fix for the post-save gallery insert
Change the AddBird post-save code (line ~282) to insert into `bird_profile_media` instead of `bird_gallery_media`.

### Flock Cards clarification noted
Flock Cards = shareable versions of existing bird profiles, exportable as images/PDFs. Not a new page -- an export/share feature on bird profiles. Will implement after this fix. No public mention of future decentralization or influencer features.

