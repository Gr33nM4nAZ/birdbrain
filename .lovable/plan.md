

# Plan: Fix Voice Command Number Parsing and Sync Carton Data

## Problems Identified

### 1. Voice Parsing Bug - Number Confusion
**Root Cause:** When you say "11 blue eggs carton 4", the local parser:
1. Splits text into segments by comma/period
2. Scans through ALL words looking for numbers
3. The `4` from "carton 4" overwrites the `11` because it's processed AFTER the color

**Current Flow (Broken):**
```
"11 blue eggs carton 4" 
  ↓
extractCarton returns "4" but carton check fails (hasColorWord is true)
  ↓ 
Falls through to egg collection parsing
  ↓
Loops through words: ["11", "blue", "carton", "4"]
  ↓
count = 11 (from "11")
color = "Blue" (from "blue")
count = 4 (from "4") ← OVERWRITES!
```

**Solution:** Process commands in a specific ORDER:
1. First, detect and extract carton references (remove "carton X" from text)
2. Then, detect and extract box references (remove "box X" from text)  
3. Finally, parse egg count and color from REMAINING text

### 2. Outdated EggCollectionDialog
**Root Cause:** The `EggCollectionDialog.tsx` component (used from nesting boxes page) was not updated when we implemented carton-based destinations.

It still has:
- `eggDestination` state (line 97)
- Manual "Egg Destination" selector UI (Sale/Hatch/Home toggle)
- Doesn't inherit destination from the active carton

**Solution:** Update `EggCollectionDialog.tsx` to:
- Remove the `eggDestination` state and UI
- Inherit destination from the active carton
- Show carton purpose badges like `EggCollectionMode.tsx` does

### 3. Voice Workflow Improvement
**Your suggestion is correct:** It's cleaner to say "Set carton 4" as a SEPARATE command first, then say "11 blue eggs".

The system already supports this via `set_carton` action, but the parsing needs to be more robust when commands are combined.

## Technical Implementation

### Fix 1: Smarter Number Extraction in Local Parser

Update `parseEggTranscript()` in `useEggVoiceCommands.tsx` to:
1. Extract and remove carton references BEFORE parsing egg counts
2. Extract and remove box references BEFORE parsing egg counts
3. Only parse numbers that appear BEFORE or immediately after a color

```typescript
// NEW: Strip carton references from text before parsing eggs
const stripCartonReference = (text: string): { cleanedText: string; carton: string | null } => {
  const cartonMatch = text.match(/(?:carton|cart|car ten|carbon)\s*(\S+)/i);
  if (cartonMatch) {
    return {
      cleanedText: text.replace(cartonMatch[0], '').trim(),
      carton: cartonMatch[1]
    };
  }
  return { cleanedText: text, carton: null };
};

// NEW: Strip box references from text before parsing eggs  
const stripBoxReference = (text: string): { cleanedText: string; box: string | null } => {
  const boxMatch = text.match(/(?:box|bucks|bach|blocks|walks|nesting box|nest box|next box|nest)\s*(\w+)/i);
  if (boxMatch) {
    return {
      cleanedText: text.replace(boxMatch[0], '').trim(),
      box: boxMatch[1]
    };
  }
  return { cleanedText: text, box: null };
};

// In parseEggTranscript:
export function parseEggTranscript(transcript: string, availableColors: string[]): EggCommand[] {
  const text = transcript.toLowerCase().trim();
  
  // === CONTROL COMMANDS (check first) ===
  // ... existing control command checks ...
  
  // === EXTRACT CONTEXT FIRST (before egg parsing) ===
  const { cleanedText: afterCarton, carton: cartonRef } = stripCartonReference(text);
  const { cleanedText: afterBox, box: boxRef } = stripBoxReference(afterCarton);
  
  // If ONLY carton was mentioned (no colors), return set_carton
  const hasColorWord = /* check for colors in remaining text */;
  if (cartonRef && !hasColorWord) {
    return [{ action: 'set_carton', count: 0, color: null, carton: cartonRef }];
  }
  
  // If ONLY box was mentioned (no colors), return set_box
  if (boxRef && !hasColorWord) {
    return [{ action: 'set_box', count: 0, color: null, nesting_box: boxRef }];
  }
  
  // === EGG COLLECTION (parse from CLEANED text) ===
  // Now parse eggs from `afterBox` (which has carton and box stripped out)
  // This means "11 blue eggs" won't see the "4" from "carton 4"
  
  // ... rest of parsing using afterBox instead of text ...
  
  // Return both the egg collection AND context commands
  const commands: EggCommand[] = [];
  
  // If carton was mentioned, set it first
  if (cartonRef) {
    commands.push({ action: 'set_carton', count: 0, color: null, carton: cartonRef });
  }
  
  // If box was mentioned, set it
  if (boxRef) {
    commands.push({ action: 'set_box', count: 0, color: null, nesting_box: boxRef });
  }
  
  // Then add egg collection commands
  // ... parse eggs from cleaned text ...
  
  return commands;
}
```

### Fix 2: Update AI Parser Prompt

Update `parse-egg-command/index.ts` to be EXPLICIT about command priority:

```
COMMAND PRIORITY - CRITICAL:
When a voice command contains BOTH egg collection AND carton/box selection:
1. First return the set_carton action
2. Then return the set_box action (if present)
3. Finally return the collect action

Example: "11 blue eggs carton 4" →
{"commands": [
  {"action": "set_carton", "carton": "4"},
  {"action": "collect", "count": 11, "color": "Blue"}
], "isQuery": false}

NEVER use the carton number as the egg count!
"carton 4" means SELECT carton 4, not "4 eggs"
```

### Fix 3: Update EggCollectionDialog.tsx

Remove the manual destination selector and inherit from carton:

```typescript
// REMOVE these:
const [eggDestination, setEggDestination] = useState<EggDestination>('sale');
const markForIncubation = eggDestination === 'incubation';

// ADD: Get destination from active carton
const cartonDestination = activeCarton?.destination || 'sale';
const markForIncubation = cartonDestination === 'incubation';

// Update StagedEgg interface - remove destination field
interface StagedEgg {
  id: string;
  shell_color: string;
  egg_size: string;
  weight_g: number | null;
  // destination removed - comes from carton
  slot_number: number;
}

// Update confirmAndSave to use carton destination
const confirmAndSave = async () => {
  const cartonDestination = activeCarton?.destination || 'sale';
  
  const eggsToInsert = stagedEggs.map((egg) => ({
    // ... other fields ...
    status: cartonDestination === 'farm_consumption' ? 'farm_consumption' : 'in_carton',
    is_for_incubation: cartonDestination === 'incubation',
  }));
  // ...
};

// REMOVE the Egg Destination toggle UI
// ADD carton purpose badges to carton selector
```

### Fix 4: Ensure Carton Destination is Fetched

The carton query in `EggCollectionDialog` needs to include the `destination` field:

```typescript
// In the cartons query or prop passing
// Ensure cartons have destination field available
const activeCarton = cartons.find(c => c.id === activeCartonId);
const cartonDestination = activeCarton?.destination || 'sale';
```

## Files to Modify

| File | Changes |
|------|---------|
| `src/hooks/useEggVoiceCommands.tsx` | Strip carton/box references before parsing egg counts; return multi-command array |
| `supabase/functions/parse-egg-command/index.ts` | Update AI prompt to enforce command priority |
| `src/components/EggCollectionDialog.tsx` | Remove eggDestination state/UI, inherit from carton, add purpose badges |

## Expected Workflow After Fix

**Voice Command:** "11 blue eggs carton 4"

**New Parsing Flow:**
1. Strip "carton 4" → cartonRef = "4", cleanedText = "11 blue eggs"
2. Parse cleanedText → count = 11, color = "Blue"
3. Return commands: `[{set_carton: "4"}, {collect: 11, "Blue"}]`

**Processing:**
1. First command sets active carton to "4" (inherits destination)
2. Second command stages 11 blue eggs

**Alternative Workflow (cleaner):**
1. Say "carton 4" → Sets carton
2. Say "11 blue eggs" → Stages eggs to carton 4

Both workflows will work correctly after this fix.

