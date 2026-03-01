

## Two Questions

### 1. Illustration is NOT saved to bird photos -- and the prompt is too thin

**Current state of the prompt (line 69 of edge function):**
The only bird-specific data sent is `breedName` and `speciesGroup`. The bird's name, sex, color description, band color, and personality notes are all available in the form state but never passed to the edge function or included in the AI prompt.

**Current state of saving:** The illustration is stored in `farm_birds.illustration_url` (a separate column), NOT added to the bird's photo gallery. It shows in the generator preview but does not appear alongside the bird's profile photos.

**Fix -- Enrich the prompt with all available profile data:**

Pass these additional fields from `BirdIllustrationGenerator` to the edge function:
- `displayName` (bird's name -- for personality/character feel)
- `sex` (male/female -- affects plumage, comb size, spurs)
- `colorDescription` (user-written color notes like "splash with blue lacing")
- `bandColor` (could add a subtle band detail)
- `notes` (personality notes that could inform expression/pose)

Update the edge function prompt to incorporate all of these:
```
"Create a charming illustrated portrait of [displayName], a [sex] [breedName] [speciesGroup],
in [styleDesc]. The bird has [colorDescription]. [If notes: "Personality: [notes]"].
Keep the distinctive breed features and coloring accurate to the reference photo..."
```

**Fix -- Auto-add illustration to bird photos:**

After the illustration is generated and saved to `illustration_url`, also insert a record into the bird's `media` table (or however photos are tracked) with an `isAiGenerated: true` flag so it appears in the photo gallery alongside real photos.

### 2. Virtual Farm view status

The Virtual Farm ("Roost View") is Phase 2 of the roadmap. Phase 1 (AI illustrations, Flock Cards, starter assets, public toggle) is still in progress. The illustration generator was Phase 1A -- just completed. Phase 1B (Flock Cards), 1C (starter farm assets), and 1D (public toggle) are next before the Virtual Farm map view.

---

## Implementation Steps

### Step 1: Expand `BirdIllustrationGeneratorProps` interface
Add optional props: `displayName`, `sex`, `colorDescription`, `notes`. Pass them from both `AddBird.tsx` and `EditBird.tsx`.

### Step 2: Send enriched data to edge function
Update `handleGenerate` in `BirdIllustrationGenerator.tsx` to include the new fields in the request body.

### Step 3: Update edge function prompt
Destructure the new fields and build a richer, more descriptive prompt that references the bird's name, sex, coloring, and personality.

### Step 4: Auto-add illustration to photos array
After a successful generation in `BirdIllustrationGenerator`, call `onIllustrationGenerated` and ALSO append the illustration to the photos state with `isAiGenerated: true` so it appears in the bird's photo gallery automatically.

### Step 5: Persist AI photo on save
Ensure the save logic in `AddBird.tsx` and `EditBird.tsx` includes AI-generated photos when inserting into the `media` table (with a flag to distinguish them from real photos).

