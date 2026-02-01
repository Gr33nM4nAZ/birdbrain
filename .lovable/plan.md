

## Plan: Enable Per-Color Destinations in Voice Commands + Perplexity Integration

### Current Situation

Your forms **already support** different destinations per egg! The `StagedEgg` interface has:

```typescript
interface StagedEgg {
  destination: EggDestination; // Each staged egg has its own destination
  // ...
}
```

The issue is that the **voice parser applies ONE destination to the entire transcript**. When you say "three brown for sale, one blue for hatching", all four eggs get the same destination.

---

### Option 1: Fix Pattern-Based Parser (Quick Win)

Change the parser to detect destinations **per segment** instead of globally:

| Input | Current Output | Fixed Output |
|-------|---------------|--------------|
| "3 brown for sale, 1 blue for hatching" | 4 eggs, all "sale" | 3 brown (sale), 1 blue (incubation) |
| "two white for home, three olive for sale" | 5 eggs, all "farm_consumption" | 2 white (home), 3 olive (sale) |

**Changes required in `useEggVoiceCommands.tsx`:**

```typescript
// Move destination detection INSIDE the segment loop
for (const segment of segments) {
  let segmentDestination: EggDestination | undefined;
  
  // Check THIS segment for destination
  const segmentLower = segment.toLowerCase();
  for (const [pattern, dest] of Object.entries(DESTINATION_PATTERNS)) {
    if (segmentLower.includes(pattern)) {
      segmentDestination = dest;
      break;
    }
  }
  
  // ... parse count and color ...
  
  commands.push({
    action: 'collect',
    count,
    color,
    destination: segmentDestination, // Per-segment destination
  });
}
```

---

### Option 2: Add Perplexity as AI Brain (More Powerful)

Perplexity would understand complex natural language:

| Voice Input | Perplexity Understands |
|-------------|----------------------|
| "Got three browns and a blue one, put the blue in the incubator" | 3 brown (sale), 1 blue (incubation) |
| "All the whites are for us, sell the rest" | Whites → home, others → sale |
| "How many eggs did we collect yesterday?" | Query, not collection |

**Architecture:**

```text
Voice → ElevenLabs STT → Perplexity Intent Parser → BirdBrain Actions
```

**Edge function to parse with Perplexity:**

```typescript
// supabase/functions/parse-egg-command/index.ts
const systemPrompt = `You are BirdBrain's egg collection assistant.
Parse voice commands into structured egg actions.

Return JSON array:
[{
  "action": "collect",
  "count": 3,
  "color": "Brown",
  "destination": "sale" | "incubation" | "farm_consumption"
}]

Available colors: White, Cream, Brown, Blue, Green, Olive, etc.
Destinations: "sale" (default), "incubation" (hatching), "farm_consumption" (home use)`;

const response = await fetch("https://api.perplexity.ai/chat/completions", {
  method: "POST",
  headers: {
    "Authorization": `Bearer ${PERPLEXITY_API_KEY}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    model: "sonar",
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: transcript }
    ],
  }),
});
```

---

### Recommendation: Both!

1. **Quick fix now**: Update the parser for per-segment destinations (works offline, fast)
2. **Add Perplexity later**: For complex commands and farm queries

---

### Implementation Summary

| Task | File | Effort |
|------|------|--------|
| Fix per-segment destination parsing | `useEggVoiceCommands.tsx` | Low |
| Connect Perplexity API | New edge function + connector | Medium |
| Add toggle for AI-powered parsing | `EggCollectionMode.tsx` | Low |

---

### Technical Details

**Updated `parseEggTranscript` function:**

```typescript
export function parseEggTranscript(transcript: string, availableColors: string[]): EggCommand[] {
  const commands: EggCommand[] = [];
  const text = transcript.toLowerCase().trim();
  
  // Clean text but preserve segment structure
  const cleanedText = text
    .replace(/eggs?/gi, '')
    .replace(/and/gi, ',')
    .trim();

  const segments = cleanedText.split(/[,.]/).filter(s => s.trim());

  for (const segment of segments) {
    const segmentLower = segment.toLowerCase().trim();
    
    // Check destination FOR THIS SEGMENT
    let segmentDestination: EggDestination | undefined;
    for (const [pattern, dest] of Object.entries(DESTINATION_PATTERNS)) {
      if (segmentLower.includes(pattern)) {
        segmentDestination = dest;
        break;
      }
    }
    
    // Clean destination phrases from segment for color/count parsing
    let cleanSegment = segmentLower;
    for (const pattern of Object.keys(DESTINATION_PATTERNS)) {
      cleanSegment = cleanSegment.replace(pattern, '');
    }
    
    const words = cleanSegment.trim().split(/\s+/);
    
    let count = 1;
    let color: string | null = null;
    
    // ... existing number and color parsing ...
    
    if (color) {
      commands.push({
        action: 'collect',
        count,
        color,
        destination: segmentDestination, // ← Per-segment, not global
      });
    }
  }

  return commands;
}
```

This fix means "three brown for sale, one blue for hatching" correctly produces:
- 3 brown eggs with `destination: 'sale'`
- 1 blue egg with `destination: 'incubation'`

