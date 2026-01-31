

## Plan: Fix Voice Input Issues and Add Confirmation Before Saving Eggs

### Problems Identified

Based on code analysis and user feedback:

1. **Voice data not being input correctly**: The `collectEgg` function is called via `collectEggRef.current?.(cmd.color)` but eggs are immediately saved to the database on each call. The voice parsing is working (transcript is captured), but the data flow is immediate-insert rather than staged.

2. **Getting cut off while talking**: The ElevenLabs `CommitStrategy.VAD` (Voice Activity Detection) auto-commits transcripts when it detects silence. This is designed behavior, but it can feel like being "cut off" during natural pauses. Each silence triggers `onCommittedTranscript`, which immediately processes and inserts eggs.

3. **No confirmation before eggs are added**: Currently, tapping a color button or speaking immediately inserts eggs into the database. There's no review step.

4. **Data saved before "Complete Duty" is clicked**: Eggs are inserted into the `eggs` table immediately upon collection. The "Complete Duty" button only updates the `duty_instances` status - it doesn't control when egg data is persisted.

---

### Solution Architecture: Staged Collection with Preview

Implement a **two-phase collection flow**:

| Phase | Current Behavior | New Behavior |
|-------|------------------|--------------|
| **1. Staging** | Egg immediately saved to DB | Egg added to local preview list |
| **2. Confirmation** | N/A | User reviews and confirms before DB save |
| **3. Complete** | Only duty status updated | Eggs bulk-inserted, then duty completed |

---

### Technical Implementation

#### 1. Add Staged Eggs State

Replace immediate database inserts with local staging:

```typescript
// New state for staged eggs (not yet saved to DB)
interface StagedEgg {
  id: string; // temporary UUID
  shell_color: string;
  egg_size: string;
  weight_g: number | null;
  destination: EggDestination;
  nesting_box_id: string | null;
  bird_id: string | null;
  guessed_farm_breed_id: string | null;
  guessed_bird_id: string | null;
}

const [stagedEggs, setStagedEggs] = useState<StagedEgg[]>([]);
```

#### 2. Modify `collectEgg` Function

Instead of inserting to database, add to staged list:

```typescript
const collectEgg = async (color: string) => {
  // ... validation and guessed source logic ...
  
  // CREATE STAGED EGG (NOT saved to DB yet)
  const stagedEgg: StagedEgg = {
    id: crypto.randomUUID(), // temporary ID
    shell_color: color,
    egg_size: eggSize,
    weight_g: weightG ? parseFloat(weightG) : null,
    destination: eggDestination,
    nesting_box_id: selectedBox?.id || null,
    bird_id: finalBirdId,
    guessed_farm_breed_id: guessedFarmBreedId,
    guessed_bird_id: guessedBirdId,
  };
  
  setStagedEggs(prev => [...prev, stagedEgg]);
  
  // Animation and streak logic stay the same
};
```

#### 3. Add Confirmation Step Before Save

Add a preview section showing staged eggs with a "Confirm & Add to Carton" button:

```typescript
{/* Staged Eggs Preview */}
{stagedEggs.length > 0 && (
  <Card className="shadow-warm border-2 border-amber-400 bg-amber-50 dark:bg-amber-900/20">
    <CardHeader className="pb-2">
      <CardTitle className="font-heading text-lg flex items-center justify-between">
        <span>📋 Ready to Add ({stagedEggs.length})</span>
        <Button 
          variant="ghost" 
          size="sm"
          onClick={() => setStagedEggs([])}
        >
          Clear All
        </Button>
      </CardTitle>
    </CardHeader>
    <CardContent>
      <div className="flex flex-wrap gap-2 mb-4">
        {stagedEggs.map((egg, idx) => (
          <Badge 
            key={egg.id}
            variant="secondary"
            className="cursor-pointer hover:bg-destructive/20"
            onClick={() => setStagedEggs(prev => prev.filter(e => e.id !== egg.id))}
          >
            <EggIcon color={egg.shell_color} size="sm" />
            <span className="ml-1">{egg.shell_color}</span>
            <X className="h-3 w-3 ml-1" />
          </Badge>
        ))}
      </div>
      <Button 
        onClick={confirmAndSaveEggs}
        className="w-full bg-amber-500 hover:bg-amber-600 text-white"
      >
        <CheckCircle2 className="h-4 w-4 mr-2" />
        Confirm & Add to Carton
      </Button>
    </CardContent>
  </Card>
)}
```

#### 4. Implement `confirmAndSaveEggs` Function

Bulk insert staged eggs to database:

```typescript
const confirmAndSaveEggs = async () => {
  if (!currentFarm || !user || !activeCarton || stagedEggs.length === 0) return;
  
  const today = new Date().toISOString().split('T')[0];
  let currentSlot = eggs.filter(e => e.carton_id === activeCarton.id).length + 1;
  
  // Prepare all eggs for bulk insert
  const eggsToInsert = stagedEggs.map((staged, idx) => ({
    farm_id: currentFarm.id,
    nesting_box_id: staged.nesting_box_id,
    carton_id: activeCarton.id,
    shell_color: staged.shell_color,
    egg_size: staged.egg_size,
    weight_g: staged.weight_g,
    laid_date: today,
    status: staged.destination === 'farm_consumption' ? 'farm_consumption' : 'in_carton',
    bird_id: staged.bird_id,
    is_for_incubation: staged.destination === 'incubation',
    guessed_farm_breed_id: staged.guessed_farm_breed_id,
    guessed_bird_id: staged.guessed_bird_id,
    carton_slot_number: currentSlot + idx,
  }));
  
  const { data: newEggs, error } = await supabase
    .from('eggs')
    .insert(eggsToInsert)
    .select();
  
  if (error) {
    toast({ variant: 'destructive', title: 'Error saving eggs', description: error.message });
    return;
  }
  
  // Update local state
  setEggs(prev => [...prev, ...newEggs]);
  setSessionEggs(prev => [...prev, ...newEggs]);
  setStagedEggs([]); // Clear staging area
  
  toast({ 
    title: `${newEggs.length} eggs added!`, 
    description: `Added to ${activeCarton.carton_number}` 
  });
  
  // Check if carton is full
  const newCartonCount = eggs.filter(e => e.carton_id === activeCarton.id).length + newEggs.length;
  if (newCartonCount >= activeCarton.capacity_eggs) {
    // ... handle full carton ...
  }
};
```

#### 5. Fix Voice "Cut Off" Issue

The VAD strategy works well for quick commands but can interrupt longer sentences. Solutions:

**Option A: Accumulate transcripts before processing** (Recommended)

Instead of processing each committed transcript immediately, accumulate them with a debounce:

```typescript
const transcriptBufferRef = useRef<string[]>([]);
const processTimeoutRef = useRef<NodeJS.Timeout | null>(null);

const handleVoiceTranscript = useCallback((text: string) => {
  // Add to buffer
  transcriptBufferRef.current.push(text);
  
  // Clear existing timeout
  if (processTimeoutRef.current) {
    clearTimeout(processTimeoutRef.current);
  }
  
  // Process after 1.5 seconds of silence
  processTimeoutRef.current = setTimeout(() => {
    const fullTranscript = transcriptBufferRef.current.join(' ');
    transcriptBufferRef.current = [];
    
    const commands = parseTranscript(fullTranscript);
    if (commands.length > 0) {
      for (const cmd of commands) {
        if (cmd.action === 'collect' && cmd.color) {
          for (let i = 0; i < cmd.count; i++) {
            collectEggRef.current?.(cmd.color);
          }
        }
      }
      toast({
        title: `Voice: ${commands.reduce((sum, c) => sum + c.count, 0)} egg(s) staged`,
        description: 'Tap "Confirm" to add to carton',
      });
    }
  }, 1500);
}, [parseTranscript, toast]);
```

**Option B: Add "Process" voice command**

Allow user to say "done" or "that's all" to trigger processing:

```typescript
// In parseTranscript, check for trigger phrases
if (text.toLowerCase().includes('done') || 
    text.toLowerCase().includes("that's all") ||
    text.toLowerCase().includes('confirm')) {
  // Process accumulated transcript
}
```

---

### Files to Modify

| File | Changes |
|------|---------|
| `EggCollectionMode.tsx` | Add staged eggs state, preview UI, confirmation button, debounced voice processing |
| `EggCollectionDialog.tsx` | Apply same staging pattern for consistency |

---

### Data Flow Diagram

```text
USER ACTION                    CURRENT FLOW              NEW FLOW
─────────────────────────────────────────────────────────────────────
Tap color button          →   Insert to DB immediately   Stage locally
                                                          ↓
Voice: "3 brown"          →   Insert 3 to DB immediately Stage 3 locally
                                                          ↓
Tap "Confirm & Add"       →   N/A                       Bulk insert to DB
                                                          ↓
Tap "Complete Duty"       →   Update duty status        Update duty status
```

---

### Summary of Changes

| Issue | Solution |
|-------|----------|
| Voice data not input correctly | Eggs are staged but parsing works - fix is staging flow |
| Getting cut off while talking | Add 1.5s debounce buffer to accumulate transcripts |
| No confirmation before adding | Add staging area with "Confirm & Add to Carton" button |
| Data saved before Complete | Eggs only inserted to DB after confirmation step |

This approach gives farmers full control: collect via tap or voice, review what they've staged, confirm to add to carton, then complete the duty when done.

