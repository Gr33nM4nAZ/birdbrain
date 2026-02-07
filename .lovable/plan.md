
# Plan: Fix Voice Commands and Implement Purpose-Based Cartons

## Issues Identified

### Issue 1: "Save" and "Done" Commands Not Working
**Root Cause:** The `stagedEggs.length` check happens with a stale closure value. When you say "done", the code checks if there are staged eggs, but it's using the count from when the handler was created, not the current state.

**Location:** `EggCollectionMode.tsx` lines 388-393

**Current broken code:**
```typescript
// This uses a STALE value of stagedEggs from when the callback was created
if (confirmedSave && stagedEggs.length > 0) {
  confirmAndSaveEggsRef.current?.();
}
```

### Issue 2: Quick Mode Doesn't Support Confirm/Cancel
**Root Cause:** The local parser (`processLocalCommands`) only handles `collect` actions - it ignores `confirm`, `cancel`, `set_box`, etc.

**Impact:** Users in Quick Mode (non-AI) can only collect eggs but cannot save them by voice.

### Issue 3: Commands Must Accumulate (Debounce Confusion)
**Current behavior:** All voice input is buffered for 1.5 seconds before processing. Users may think nothing is happening.

## Your Carton Workflow Idea - Analysis

| Benefit | Explanation |
|---------|-------------|
| Fewer commands | No need to say "for sale" or "for incubation" |
| Less confusion | Just say carton name, destination is automatic |
| Already supported | Cartons have `is_for_incubation` and `is_for_sale` flags |
| Cleaner workflow | "3 brown, carton 1" instead of "3 brown for sale in carton 1" |

**Proposed Enhancement:** Add a `destination` column to cartons that can be `sale`, `incubation`, or `farm_consumption`. When eggs go into a carton, they automatically inherit the carton's destination.

## Implementation Plan

### 1. Database: Add Carton Destination Column

Add a single `destination` column to replace the boolean flags:

```sql
ALTER TABLE cartons 
ADD COLUMN destination VARCHAR(20) DEFAULT 'sale' 
CHECK (destination IN ('sale', 'incubation', 'farm_consumption'));
```

This simplifies the existing `is_for_incubation` and `is_for_sale` booleans into a single field.

### 2. Fix Stale Closure Issue for Confirm Command

Use a ref for staged eggs count instead of relying on the closure:

```typescript
// Create ref for current staged eggs
const stagedEggsRef = useRef<StagedEgg[]>([]);

// Keep ref synced with state
useEffect(() => {
  stagedEggsRef.current = stagedEggs;
}, [stagedEggs]);

// In processAICommands or voice handler, use ref:
if (confirmedSave && stagedEggsRef.current.length > 0) {
  confirmAndSaveEggsRef.current?.();
}
```

### 3. Enhance Local Parser to Support All Commands

Update `useEggVoiceCommands.tsx` to parse confirm, cancel, and set_box commands:

```typescript
// Add detection for control commands
const CONFIRM_WORDS = ['done', 'save', 'confirm', 'finished', 'yes', 'okay'];
const CANCEL_WORDS = ['cancel', 'clear', 'nevermind', 'undo', 'start over'];
const BOX_PATTERNS = ['box', 'nesting box', 'nest'];

export function parseEggTranscript(transcript: string, availableColors: string[]): EggCommand[] {
  const text = transcript.toLowerCase().trim();
  
  // Check for confirm commands first
  if (CONFIRM_WORDS.some(word => text.includes(word))) {
    return [{ action: 'confirm', count: 0, color: null }];
  }
  
  // Check for cancel commands
  if (CANCEL_WORDS.some(word => text.includes(word))) {
    return [{ action: 'cancel', count: 0, color: null }];
  }
  
  // Check for box selection commands
  const boxMatch = text.match(/(?:box|nesting box|nest)\s*(\w+)/i);
  if (boxMatch) {
    return [{ action: 'set_box', count: 0, color: null, nesting_box: boxMatch[1] }];
  }
  
  // Existing color/count parsing...
  // (existing egg collection logic)
}
```

### 4. Add Support for Carton Selection by Voice

Update AI parser prompt to recognize carton names:

```typescript
// Add carton names to the context sent to AI
const cartonNames = cartons.map(c => c.carton_number);

// In edge function, add to user message:
${cartonNames.length > 0 ? `Available cartons: ${cartonNames.join(", ")}` : ""}

// Add new action type for carton selection:
- "set_carton": Switch active carton. Requires carton_number.
```

### 5. UI Enhancement: Show Carton Purpose in Selection

Update carton display to clearly show purpose:

```tsx
{cartons.map(carton => (
  <SelectItem key={carton.id} value={carton.id}>
    {carton.carton_number}
    <Badge variant="outline" className="ml-2">
      {carton.destination === 'sale' && '💰 Sale'}
      {carton.destination === 'incubation' && '🥚 Hatch'}
      {carton.destination === 'farm_consumption' && '🏠 Home'}
    </Badge>
    ({cartonEggCount}/{carton.capacity_eggs})
  </SelectItem>
))}
```

### 6. Auto-Set Egg Destination from Carton

When adding eggs to a carton, automatically set their destination based on carton purpose:

```typescript
// In confirmAndSaveEggs
const eggsToInsert = stagedEggs.map((staged, idx) => ({
  // ... existing fields
  // Override destination with carton's purpose
  status: activeCarton.destination === 'farm_consumption' ? 'farm_consumption' : 'in_carton',
  is_for_incubation: activeCarton.destination === 'incubation',
}));
```

## Updated Voice Command Reference

After implementation, the supported commands will be:

| Command | Examples | Notes |
|---------|----------|-------|
| Collect eggs | "3 brown", "two white eggs" | Color + count |
| Select box | "box 1", "nesting box A" | Track lineage |
| Select carton | "carton 1", "CRT-002" | Sets destination automatically |
| Confirm/Save | "done", "save", "finished" | Saves staged eggs |
| Cancel/Clear | "cancel", "clear", "start over" | Clears staged eggs |
| Mic control | "mic off", "stop listening" | Hands-free control |

## Files to Modify

| File | Changes |
|------|---------|
| Database migration | Add `destination` column to cartons |
| `src/components/duties/EggCollectionMode.tsx` | Fix stale closure bug, add stagedEggsRef, add carton voice selection |
| `src/hooks/useEggVoiceCommands.tsx` | Add confirm/cancel/set_box parsing for Quick Mode |
| `supabase/functions/parse-egg-command/index.ts` | Add carton selection support to AI prompt |
| `src/pages/Cartons.tsx` | Add destination selector when creating cartons |

## Result After Implementation

1. **"Done" and "Save" work reliably** - Fixed stale closure issue
2. **Quick Mode supports all commands** - No need for AI credits for basic control
3. **Carton-based workflow** - Say "carton 1" and eggs automatically go to sale
4. **Fewer voice commands needed** - Destination is implied by carton choice
5. **Clear UI indicators** - Cartons show their purpose (Sale/Hatch/Home)
