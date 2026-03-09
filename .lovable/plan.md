

## Plan: Mad-Lib Story Builder + Breed Image Contributor (skip BBI)

### Feature 1: Mad-Lib Story Builder (~30 min)

**What exists**: `social_share_fragments` table with seeded data (7 event types × multiple tones × opener/detail/closer). `ShareTemplates` page is a placeholder.

**Build**:
1. **Replace `src/pages/ShareTemplates.tsx`** with a working Story Builder UI:
   - Step 1: Pick **event type** (chips/cards: First Egg, Hatch Reveal, New Bird, Bird For Sale, Bird Sick, Bird Heals)
   - Step 2: Pick **tone** (Enthusiastic, Funny, Proud, Scientific, Neutral)
   - Step 3: Pick a **bird** from their farm (dropdown querying `farm_birds` joined to `farm_breeds` → `global_breeds` for breed name, egg color, etc.)
   - Step 4: System fetches matching fragments from `social_share_fragments`, randomly picks one OPENER + DETAIL + CLOSER, replaces placeholders (`[BIRD_NAME]`, `[BREED_NAME]`, `[EGG_COLOR]`, `[FARM_NAME]`, `[HATCH_COUNT]`, etc.) with real data
   - Step 5: Show generated text in an **editable textarea**
   - Step 6: **Copy to clipboard** button + toast confirmation

2. **Create `src/hooks/useStoryBuilder.ts`** — hook that fetches fragments, selects random combo, and does placeholder replacement. Includes a "regenerate" function to re-roll fragments.

No DB changes needed — table and data already exist.

---

### Feature 2: Breed Image Contributor (~30 min)

**What exists**: `user_credits` table exists. `breed_image_submissions` table does NOT exist. `global_breeds` has `verified_image_url` and `verified_contributor_id` columns.

**Build**:

1. **Migration** — Create `breed_image_submissions` table:
   - `id`, `farm_id`, `user_id`, `global_breed_id`, `image_url`, `status` (PENDING/APPROVED/REJECTED), `submission_notes`, `admin_notes`, `created_at`
   - RLS: users see own submissions; admins see all

2. **User-facing UI** — New component `src/components/BreedImageSubmission.tsx`:
   - Accessible from the Breeds page (add a "Submit Photo" button on each breed card)
   - Upload image to `user_media` bucket, select breed, add optional notes, submit
   - Shows user's past submissions with status badges

3. **Admin Review** — Update `src/pages/admin/AdminBreeds.tsx`:
   - Add a "Pending Submissions" tab/section
   - Show submission image, breed, submitter, notes
   - Approve → copies `image_url` to `global_breeds.verified_image_url`, sets `verified_contributor_id`, awards credits via `user_credits` insert
   - Reject → updates status, optional admin notes

---

### Files to create/modify:
- `src/pages/ShareTemplates.tsx` — full rewrite
- `src/hooks/useStoryBuilder.ts` — new
- `src/components/BreedImageSubmission.tsx` — new
- `src/pages/admin/AdminBreeds.tsx` — add review section
- `src/pages/Breeds.tsx` — add submit button
- 1 migration for `breed_image_submissions` table + RLS

