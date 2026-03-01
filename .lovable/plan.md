

## Problem

The AI prompt produces generic logo-style bust portraits because:

1. **Line 80** explicitly says "clean portrait on a simple background" and "collectible trading card illustration" — this forces a circular headshot/logo look.
2. No instruction to show the **full body** with legs, feet, wings, tail — just "portrait."
3. The bird's **name and personality** aren't strongly reflected. "Robot Chicken" should produce something with robotic/mechanical character, but the prompt just says "reflect this in expression and pose" which is too subtle.
4. These characters need to work as **full-body game sprites** for the Virtual Farm, not card portraits.

## Fix: Rewrite the prompt in the edge function

### Updated prompt structure (line 74-80 replacement):

```
Create a FULL-BODY character illustration of [birdName], a [sex] [breed] [species], 
in [styleDesc]. Show the COMPLETE bird from head to feet — include head, comb/crest, 
beak, full body, both wings, tail feathers, legs, and feet. The bird should be standing 
in a natural pose on a transparent or simple flat ground, facing slightly to the side 
so the full body shape is visible.

[If colorDescription]: The bird has [colorDescription].
[If personality/notes]: This bird's personality is: [notes]. 
Make the bird's expression, posture, and body language strongly reflect this personality. 
For example if the name suggests a theme (like "Robot Chicken"), incorporate that theme 
into the illustration creatively.

[If birdName]: The bird's name is "[birdName]" — use the name as creative inspiration 
for the character's look and attitude.

Keep the breed's distinctive features accurate to the reference photo. 
The character should look like a game character or animated mascot — 
full body, expressive, with personality. 
These characters will interact with each other on a virtual farm. 
Do NOT include any text, labels, or circular frames. 
Do NOT crop to just the head — show the ENTIRE bird body.
```

### Key changes:
- "FULL-BODY character" instead of "portrait"
- Explicit instruction: head, wings, tail, legs, feet
- Name-driven theming ("Robot Chicken" → robotic/mechanical elements)
- Personality strongly reflected in body language, not just expression
- "Game character / animated mascot" framing for Virtual Farm compatibility
- Explicit "do NOT crop to head" and "no circular frames"
- Standing pose on flat ground for sprite-readiness

### Implementation
One file change: `supabase/functions/generate-bird-illustration/index.ts` lines 74-80. Redeploy the edge function.

