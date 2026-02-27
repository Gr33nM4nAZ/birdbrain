

## Virtual Farm & AI Illustrations -- Feasibility & Phased Plan

### What's Realistic Right Now vs. Later

**Immediately buildable (Phase 1):**
- AI-generated bird illustrations from uploaded photos using Lovable AI (Gemini image model)
- Shareable illustrated profile cards (let's call them **"Flock Cards"** -- more on naming below)
- Auto-creating a starter coop, flock, and nesting box on farm creation
- Public/private toggle for farm profiles

**Medium effort (Phase 2):**
- A simplified "Virtual Farm" view showing illustrated coops/runs with birds placed in them
- Two viewing modes: **Farm View** (real data/photos) and **Roost View** (illustrated game-style)
- Time-of-day bird placement logic based on duty data

**Ambitious but doable later (Phase 3):**
- Duty notes influencing bird positions in real-time
- Animated transitions (day/night cycle, birds moving between areas)
- Public virtual farm URLs for visitors to explore

---

### Naming: Shareable Profile Cards

Options to consider:
- **Flock Cards** -- simple, on-brand, describes what they are
- **Roost Cards** -- ties into the game theme
- **Feather Cards** -- collectible feel
- **Coop Cards** -- farm-forward

Recommendation: **"Flock Cards"** -- it's intuitive, works for single birds and groups, and sounds collectible.

---

### Phase 1 Implementation Plan (What We'd Build First)

#### 1A. AI Bird Illustration Generation

**New edge function: `supabase/functions/generate-bird-illustration/index.ts`**
- Accepts a bird photo URL + breed info + optional style preference
- Calls Lovable AI (Gemini image model) with a prompt like: *"Create a charming illustrated portrait of this [breed] chicken in a [watercolor/cartoon/storybook] style. Keep the distinctive features accurate."*
- Stores the generated illustration in a new `bird-illustrations` storage bucket
- Saves the URL to a new `illustration_url` column on `farm_birds`

**Database changes:**
- `ALTER TABLE farm_birds ADD COLUMN illustration_url TEXT`
- `ALTER TABLE farm_birds ADD COLUMN illustration_style TEXT DEFAULT 'watercolor'`
- Create `bird-illustrations` storage bucket (public)

**UI changes in `src/pages/AddBird.tsx` and `src/pages/EditBird.tsx`:**
- After photo upload, show a "Generate Illustration" button
- Style picker: watercolor, cartoon, storybook, pixel art
- Preview the generated illustration before saving
- Toggle to show photo vs illustration on bird cards

#### 1B. Flock Cards (Shareable Illustrated Profiles)

**New component: `src/components/FlockCard.tsx`** (enhance existing or new)
- Combines the AI illustration + breed info + fun stats into a card
- Styled like a collectible trading card
- Share button generates an image (using existing `html-to-image`) or a public URL
- Uses the existing `social_share_fragments` / Mad-Lib engine for captions

#### 1C. Auto-Create Starter Farm Assets

**Modify farm creation flow** (in the `handle_new_farm` database function or in the frontend after farm creation):
- Auto-create: "Main Coop" (housing, type: coop)
- Auto-create: "Starter Flock" (flock)
- Auto-create: "Box A1" (nesting box linked to Main Coop)
- All editable/renameable by the user immediately

**Database function update:** Extend `handle_new_farm()` trigger to insert these default records.

#### 1D. Public/Private Virtual Farm Toggle

**Database change:**
- `ALTER TABLE farms ADD COLUMN is_publicly_viewable BOOLEAN DEFAULT FALSE`

**New public route:** `/farm/:referral_code` showing a read-only farm profile with illustrated birds (if public)

---

### Phase 2 Sketch: Virtual Farm View (Future)

This would be a new page (`/virtual-farm`) with:
- A top-down or isometric illustrated map of the farm
- Coops and runs rendered as clickable zones based on `housing` records
- Birds (using their AI illustrations) placed in their assigned housing
- Time-of-day logic: morning = birds in run/foraging, evening = birds in coop/roosting
- Data source: `farm_birds.location_id` + `housing.type` + current time in farm timezone

This is a significant UI build but technically straightforward since all the data already exists in the database.

---

### Are You Asking Too Much?

No -- but it needs to be phased. Phase 1 (illustrations + Flock Cards + starter assets + public toggle) is very doable and would immediately differentiate BirdBrain from every other farm app. The virtual farm view is the "wow" feature but it's a larger UI project that benefits from having Phase 1 done first.

### Recommended Next Step

Start with **Phase 1A** (AI illustration generation) since everything else builds on having those illustrations available. Once birds have illustrated portraits, Flock Cards and the virtual farm view become natural extensions.

