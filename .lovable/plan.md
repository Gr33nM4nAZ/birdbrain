
## Plan: Enhanced Voice-First Egg Collection with Lovable AI

### Problem Summary

The current voice experience is **half-baked**:
1. Can't select nesting boxes via voice ("box 1", "nest 3")
2. Can't auto-confirm and save eggs ("done", "save them")
3. One-way input only - no conversational feedback or voice responses
4. Perplexity API is unreliable for structured JSON parsing

### Solution Overview

Switch to **Lovable AI** (Gemini) for parsing and extend the command schema to support:
- **Nesting box selection** via voice ("from box 1")
- **Confirmation/save commands** via voice ("confirm", "save", "done")
- **Cancellation** via voice ("cancel", "clear")
- Optional future: **Voice responses** via ElevenLabs TTS for truly hands-free

---

### Phase 1: Replace Perplexity with Lovable AI

**File: `supabase/functions/parse-egg-command/index.ts`**

Change from Perplexity API to Lovable AI Gateway:

```typescript
// FROM:
const response = await fetch("https://api.perplexity.ai/chat/completions", {
  headers: { "Authorization": `Bearer ${PERPLEXITY_API_KEY}` },
  // ...
});

// TO:
const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
  headers: { "Authorization": `Bearer ${LOVABLE_API_KEY}` },
  body: JSON.stringify({
    model: "google/gemini-3-flash-preview",
    messages: [...],
    temperature: 0.1,
  }),
});
```

Benefits:
- Uses pre-configured `LOVABLE_API_KEY` (already available)
- Gemini is excellent at structured JSON extraction
- No additional API keys needed

---

### Phase 2: Extended Command Schema

**New `EggCommand` interface:**

```typescript
interface EggCommand {
  action: "collect" | "set_box" | "confirm" | "cancel" | "query" | "unknown";
  count?: number;
  color?: string;
  destination?: "sale" | "incubation" | "farm_consumption";
  nesting_box?: string; // "1", "2", "A1", etc.
  query?: string;
}
```

**Voice examples and expected actions:**

| Voice Input | Parsed Action |
|------------|---------------|
| "3 white eggs for hatching from box 1" | `collect` with color, count, destination, nesting_box |
| "switch to box 2" | `set_box` with nesting_box: "2" |
| "nesting box A1" | `set_box` with nesting_box: "A1" |
| "confirm" / "save" / "done" | `confirm` action |
| "cancel" / "clear" | `cancel` action |
| "how many eggs today?" | `query` action |

---

### Phase 3: Update Frontend to Handle Extended Commands

**File: `src/components/duties/EggCollectionMode.tsx`**

Update `processCommands` to handle new action types:

```typescript
const processCommands = useCallback((commands: EggCommand[]) => {
  for (const cmd of commands) {
    switch (cmd.action) {
      case 'collect':
        // Existing logic: stage eggs with color, count, destination
        // NEW: Also set nesting_box_id if cmd.nesting_box is provided
        if (cmd.nesting_box) {
          const box = nestingBoxes.find(b => 
            b.name_or_number === cmd.nesting_box || 
            b.name_or_number.toLowerCase().includes(cmd.nesting_box.toLowerCase())
          );
          if (box) setSelectedBox(box);
        }
        for (let i = 0; i < cmd.count; i++) {
          stageEgg(cmd.color, cmd.destination);
        }
        break;
        
      case 'set_box':
        // Find and select the nesting box
        const box = nestingBoxes.find(b => 
          b.name_or_number === cmd.nesting_box ||
          b.name_or_number.includes(cmd.nesting_box)
        );
        if (box) {
          setSelectedBox(box);
          toast({ title: `Selected ${box.name_or_number}` });
        }
        break;
        
      case 'confirm':
        // Auto-trigger save
        confirmAndSaveEggs();
        toast({ title: 'Saving eggs...' });
        break;
        
      case 'cancel':
        // Clear staged eggs
        clearStagedEggs();
        toast({ title: 'Cleared staged eggs' });
        break;
    }
  }
}, [nestingBoxes, stageEgg, confirmAndSaveEggs, clearStagedEggs]);
```

---

### Phase 4: Enhanced AI Prompt for Multi-Action Commands

**Updated system prompt in edge function:**

```typescript
const SYSTEM_PROMPT = `You are BirdBrain's egg collection voice assistant. Parse voice commands into structured JSON actions.

Return ONLY valid JSON, no markdown.

Actions:
- "collect": Log eggs. Requires color, optional count (default 1), destination, nesting_box
- "set_box": Switch nesting box. Requires nesting_box
- "confirm": Save/confirm staged eggs. No additional fields.
- "cancel": Clear staged eggs. No additional fields.
- "query": Questions about data. Include query field.

Example outputs:
"3 white eggs for hatching from box 1" →
{
  "commands": [{"action": "collect", "count": 3, "color": "White", "destination": "incubation", "nesting_box": "1"}],
  "isQuery": false
}

"switch to box 2" →
{
  "commands": [{"action": "set_box", "nesting_box": "2"}],
  "isQuery": false
}

"save them" / "confirm" / "done" →
{
  "commands": [{"action": "confirm"}],
  "isQuery": false
}

"cancel" / "clear" / "never mind" →
{
  "commands": [{"action": "cancel"}],
  "isQuery": false
}

Available colors: White, Cream, Brown, Light Brown, Dark Brown, Blue, Blue-Green, Green, Olive, Pink-Tinted, Speckled
Destinations: sale (default), incubation (hatching), farm_consumption (home/personal)
`;
```

---

### Phase 5 (Future): Voice Responses via TTS

For true hands-free, add ElevenLabs TTS output:

```typescript
// When eggs are staged:
speakResponse(`Staged ${count} ${color} eggs for ${destination}`);

// When confirmed:
speakResponse(`Saved ${total} eggs to carton ${cartonNumber}`);
```

This would use the existing ElevenLabs integration for spoken feedback.

---

### Summary of Changes

| File | Change |
|------|--------|
| `supabase/functions/parse-egg-command/index.ts` | Replace Perplexity with Lovable AI, expand prompt |
| `src/hooks/useEggVoiceCommands.tsx` | Expand `EggCommand` interface with `nesting_box`, `set_box`, `confirm`, `cancel` actions |
| `src/hooks/usePerplexityParser.tsx` | Rename to `useAIParser`, update to handle new actions |
| `src/components/duties/EggCollectionMode.tsx` | Update `processCommands` to handle box selection, confirm, cancel |

---

### Expected Hands-Free Workflow After Implementation

```
User: "3 brown eggs for sale from box 1"
→ System stages 3 brown eggs, selects box 1, destination=sale

User: "2 blue for hatching"  
→ System stages 2 blue eggs (still on box 1), destination=incubation

User: "switch to box 2"
→ System selects nesting box 2

User: "1 white"
→ System stages 1 white egg on box 2

User: "done" / "save"
→ System confirms and saves all 6 eggs to carton
```

---

### Technical Details

**Lovable AI Request:**
```typescript
await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
  method: "POST",
  headers: {
    "Authorization": `Bearer ${Deno.env.get("LOVABLE_API_KEY")}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    model: "google/gemini-3-flash-preview",
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: `Parse: "${transcript}"\nAvailable nesting boxes: ${boxes.join(", ")}\nAvailable colors: ${colors.join(", ")}` }
    ],
    temperature: 0.1,
  }),
});
```

**Why Lovable AI over Perplexity:**
- Pre-configured API key (no setup)
- Gemini 3 Flash is fast and excellent at structured extraction
- No web search needed (Perplexity's strength, but unnecessary here)
- More reliable for JSON-only responses
