
# Plan: Rework Staged Eggs UI to Use Carton-Based Destination

## Problem Summary

The current egg collection workflow has **two redundant systems** for determining egg destination:

1. **Egg Destination Selector** (Sale/Hatch/Home toggle) - Lines 1325-1376
2. **Carton Destination** (`cartons.destination` column) - Already exists in database

This creates confusion because:
- Users have to specify the destination twice (once for the carton, once per egg)
- The staged eggs show fire emoji `🔥` based on the egg's destination, not the carton's destination
- The `Carton` interface in the code only has `is_for_incubation` but not the newer `destination` column
- The staged eggs preview doesn't show the selected nesting box or target carton

**Your observation is correct**: Since cartons already have a `destination` (sale/incubation/farm_consumption), eggs should automatically inherit this destination. No need to specify it separately!

## Solution Overview

| Change | Impact |
|--------|--------|
| Remove "Egg Destination" selector card | Cleaner UI, less confusion |
| Update `Carton` interface to include `destination` | Proper TypeScript types |
| Eggs inherit destination from active carton | Single source of truth |
| Update staged eggs preview to show nesting box & carton | Better context for users |
| Update carton selector to show purpose badges | Visual clarity |

## Technical Implementation

### 1. Update Carton Interface (Lines 73-78)

Current:
```typescript
interface Carton {
  id: string;
  carton_number: string;
  capacity_eggs: number;
  is_for_incubation?: boolean;
}
```

Change to:
```typescript
interface Carton {
  id: string;
  carton_number: string;
  capacity_eggs: number;
  destination: 'sale' | 'incubation' | 'farm_consumption';
  is_for_incubation?: boolean; // Keep for backwards compat
}
```

### 2. Update StagedEgg Interface (Lines 106-117)

Remove the `destination` field since it will be inherited from the active carton:

```typescript
interface StagedEgg {
  id: string;
  shell_color: string;
  egg_size: string;
  weight_g: number | null;
  nesting_box_id: string | null;
  nesting_box_name: string | null; // NEW: Store the name for display
  bird_id: string | null;
  guessed_farm_breed_id: string | null;
  guessed_bird_id: string | null;
}
```

### 3. Update `stageEgg()` Function (Lines 752-803)

Remove `destination` parameter handling and store nesting box name:

```typescript
const stageEgg = (color: string) => {
  // ... existing guessed source logic ...
  
  const stagedEgg: StagedEgg = {
    id: crypto.randomUUID(),
    shell_color: color,
    egg_size: eggSize,
    weight_g: weightG ? parseFloat(weightG) : null,
    nesting_box_id: selectedBox?.id || null,
    nesting_box_name: selectedBox?.name_or_number || null, // Store for display
    bird_id: finalBirdId,
    guessed_farm_breed_id: guessedFarmBreedId,
    guessed_bird_id: guessedBirdId,
  };
  // ...
};
```

### 4. Update `confirmAndSaveEggs()` Function (Lines 822-964)

Use carton's destination instead of per-egg destination:

```typescript
const confirmAndSaveEggs = async () => {
  // ... existing setup ...
  
  // Get destination from active carton (single source of truth)
  const cartonDestination = activeCarton.destination || 'sale';
  
  const eggsToInsert = stagedEggs.map((staged, idx) => ({
    farm_id: currentFarm.id,
    nesting_box_id: staged.nesting_box_id,
    carton_id: activeCarton.id,
    shell_color: staged.shell_color,
    egg_size: staged.egg_size,
    weight_g: staged.weight_g,
    laid_date: today,
    // Inherit from carton destination
    status: cartonDestination === 'farm_consumption' ? 'farm_consumption' : 'in_carton',
    is_for_incubation: cartonDestination === 'incubation',
    bird_id: staged.bird_id,
    guessed_farm_breed_id: staged.guessed_farm_breed_id,
    guessed_bird_id: staged.guessed_bird_id,
    carton_slot_number: currentSlot + idx,
    collection_log_id: null,
  }));
  // ...
};
```

### 5. Remove "Egg Destination" Card (Lines 1325-1376)

Delete the entire "Egg Destination Selector" card since destination is now determined by the carton.

### 6. Remove `eggDestination` State and Related Logic

Remove these lines:
- Line 162: `const [eggDestination, setEggDestination] = useState<EggDestination>('sale');`
- Line 165: `const markForIncubation = eggDestination === 'incubation';`
- Lines 985-998: `handleDestinationChange` function

### 7. Update Staged Eggs Preview (Lines 1253-1323)

Add context showing which nesting box and carton eggs will go to:

```tsx
{stagedEggs.length > 0 && (
  <Card className="shadow-warm border-2 border-amber-400 bg-amber-50 dark:bg-amber-900/20">
    <CardHeader className="pb-2">
      <CardTitle className="font-heading text-lg flex items-center justify-between">
        <span className="flex items-center gap-2">
          📋 Ready to Add ({stagedEggs.length})
        </span>
        <Button variant="ghost" size="sm" onClick={clearStagedEggs}>
          <Trash2 className="h-4 w-4 mr-1" />
          Clear
        </Button>
      </CardTitle>
    </CardHeader>
    <CardContent className="space-y-3">
      {/* NEW: Context showing destination carton and box */}
      <div className="flex items-center gap-2 text-sm bg-muted/50 rounded-md px-3 py-2">
        <Package className="h-4 w-4 text-muted-foreground" />
        <span className="font-medium">{activeCarton?.carton_number}</span>
        {activeCarton?.destination && (
          <Badge variant="outline" className="text-xs">
            {activeCarton.destination === 'sale' && '💰 Sale'}
            {activeCarton.destination === 'incubation' && '🔥 Hatch'}
            {activeCarton.destination === 'farm_consumption' && '🏠 Home'}
          </Badge>
        )}
        {selectedBox && (
          <>
            <span className="text-muted-foreground">•</span>
            <span className="text-muted-foreground">Box: {selectedBox.name_or_number}</span>
          </>
        )}
      </div>
      
      {/* Color summary */}
      <div className="flex flex-wrap gap-2">
        {getStagedColorStats().map(({ color, count }) => (
          <Badge key={color} variant="secondary" className="flex items-center gap-1">
            <EggIcon color={color} size="sm" />
            <span>{count} {color}</span>
          </Badge>
        ))}
      </div>
      
      {/* Individual eggs - now showing nesting box if different */}
      <div className="flex flex-wrap gap-2">
        {stagedEggs.map((egg) => (
          <button
            key={egg.id}
            onClick={() => removeStagedEgg(egg.id)}
            className="flex items-center gap-1 px-2 py-1 bg-background rounded-full text-xs border hover:bg-destructive/10 transition-colors group"
            title="Tap to remove"
          >
            <EggIcon color={egg.shell_color} size="sm" />
            <span>{egg.shell_color}</span>
            {egg.nesting_box_name && (
              <span className="text-muted-foreground">({egg.nesting_box_name})</span>
            )}
            <X className="h-3 w-3 text-muted-foreground group-hover:text-destructive" />
          </button>
        ))}
      </div>

      {/* Confirm button */}
      <Button onClick={confirmAndSaveEggs} disabled={isSaving} className="w-full bg-amber-500 hover:bg-amber-600 text-white">
        {isSaving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <CheckCircle2 className="h-4 w-4 mr-2" />}
        Confirm & Add to {activeCarton?.carton_number}
      </Button>
    </CardContent>
  </Card>
)}
```

### 8. Update Carton Selector to Show Purpose (Lines 1435-1453)

Show purpose badges on carton buttons:

```tsx
{cartons.map(carton => (
  <Button
    key={carton.id}
    variant={activeCarton?.id === carton.id ? "default" : "outline"}
    size="sm"
    onClick={() => setActiveCarton(carton)}
    className="whitespace-nowrap"
  >
    {carton.carton_number}
    {carton.destination === 'incubation' && <FlameKindling className="h-3 w-3 ml-1 text-orange-500" />}
    {carton.destination === 'farm_consumption' && <Home className="h-3 w-3 ml-1 text-blue-500" />}
    {carton.destination === 'sale' && <ShoppingCart className="h-3 w-3 ml-1 text-green-500" />}
  </Button>
))}
```

### 9. Update Active Carton Display (Lines 1378-1455)

Show purpose badge in the header:

```tsx
<CardTitle className="font-heading text-lg flex items-center gap-2">
  <Package className="h-5 w-5" />
  {activeCarton?.carton_number || 'No Carton'}
  {activeCarton?.destination && (
    <Badge variant="secondary" className="text-xs">
      {activeCarton.destination === 'sale' && <>💰 For Sale</>}
      {activeCarton.destination === 'incubation' && <><FlameKindling className="h-3 w-3 mr-1" />For Hatching</>}
      {activeCarton.destination === 'farm_consumption' && <>🏠 For Home</>}
    </Badge>
  )}
</CardTitle>
```

### 10. Update Voice Command Processing

Update `processLocalCommands` and `processAICommands` to remove `voiceDestination` parameter since destination comes from carton:

```typescript
case 'collect':
  if (cmd.nesting_box) {
    selectBoxByName(cmd.nesting_box);
  }
  if (cmd.color) {
    for (let i = 0; i < cmd.count; i++) {
      stageEggRef.current?.(cmd.color); // No destination param
      totalCollected++;
    }
  }
  break;
```

### 11. Update createCarton to Use Current Carton's Destination as Default

When creating a new carton (e.g., when one fills up), inherit the destination from the previous carton:

```typescript
const createCarton = async () => {
  if (!currentFarm) return;
  
  const newNumber = await generateNextCartonNumber();
  // Inherit destination from current active carton, or default to 'sale'
  const destination = activeCarton?.destination || 'sale';
  
  const { data, error } = await supabase
    .from('cartons')
    .insert({
      farm_id: currentFarm.id,
      carton_number: newNumber,
      capacity_eggs: 12,
      status: 'open',
      destination: destination,
      is_for_incubation: destination === 'incubation',
    })
    .select()
    .single();
  // ...
};
```

## Files to Modify

| File | Changes |
|------|---------|
| `src/components/duties/EggCollectionMode.tsx` | Update interfaces, remove destination selector, update staged preview, update voice commands |
| `src/hooks/useEggVoiceCommands.tsx` | Remove destination from EggCommand interface and parsing |
| `supabase/functions/parse-egg-command/index.ts` | Remove destination from AI parser schema |

## Result After Implementation

1. **No more "Egg Destination" card** - Cleaner interface
2. **Carton determines egg destination** - Single source of truth
3. **Staged eggs show context** - Users see which carton and box eggs go to
4. **Carton buttons show purpose** - Visual indicators (💰/🔥/🏠)
5. **Voice commands simplified** - No need to say "for sale" or "for hatching"
6. **Fire emoji based on carton** - Shows correctly when carton is for incubation
