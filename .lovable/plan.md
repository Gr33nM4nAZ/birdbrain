

## Problem

The AI illustration generator ignores key physical traits from the reference photo — most notably **eye color**. The model invented blue eyes when the actual bird has red eyes. The prompt says "keep breed features accurate to the reference photo" but that's too vague. The model needs explicit instructions to preserve distinguishing physical traits.

## Root Cause

The prompt (line 82) has a single generic line: *"Keep the breed's distinctive features accurate to the reference photo."* This isn't specific enough — the model doesn't know which traits matter. Eye color, comb type, leg color, feathering patterns, and egg color are all identity-defining traits that need to carry over.

## Fix: Strengthen the prompt's trait-preservation instructions

### 1. Update the prompt in `generate-bird-illustration/index.ts` (line 82)

Replace the generic "keep features accurate" line with an explicit trait-preservation block:

```
CRITICAL — Accurately reproduce these physical traits from the reference photo:
- EYE COLOR: Match the exact eye color visible in the photo (red, yellow, orange, etc.). Do NOT change or invent eye colors.
- COMB/WATTLE: Match the shape, size, and color of the comb and wattles.
- FEATHER PATTERN & COLORING: Preserve the exact plumage pattern, markings, and color distribution.
- LEG/FEET COLOR: Match the leg and foot color from the photo.
- BEAK COLOR & SHAPE: Preserve beak color and proportions.
- BODY PROPORTIONS: Maintain the bird's actual build (stocky vs. lean, large vs. bantam).

The illustration must look like a stylized version of THIS SPECIFIC bird, not a generic breed representative. 
Every distinguishing feature visible in the reference photo must carry over into the illustration.
```

### 2. Pass egg shell color data to enrich the prompt

Currently `egg_shell_color` from `global_breeds` isn't passed to the generator. Add it as an optional prop to `BirdIllustrationGenerator` and include it in the edge function request. Then add to the prompt:

```
This bird lays [EGG_COLOR] eggs — this is part of its identity.
```

This doesn't affect the visual illustration directly but reinforces breed accuracy context for the model.

### Changes

- **`supabase/functions/generate-bird-illustration/index.ts`** — Replace line 82's generic instruction with the explicit trait-preservation block; accept `eggShellColor` in the request body and add it to prompt context.
- **`src/components/BirdIllustrationGenerator.tsx`** — Add optional `eggShellColor` prop, pass it in the function invoke body.
- **`src/pages/EditBird.tsx`** — Pass `eggShellColor` from the breed data to the generator.
- **`src/pages/AddBird.tsx`** — Same as above.
- Redeploy the edge function.

