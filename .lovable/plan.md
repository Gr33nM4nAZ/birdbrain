

## Plan: Add "Farm Consumption" Egg Destination Option

### Problem

Currently, egg collection UI only offers two options:
1. **Incubation** - eggs go to hatching pipeline
2. **Sale** (implicit default) - eggs are available for marketplace

But farmers also need a third option:
3. **Farm Consumption** - personal stash for the household (not tracked for sale)

The Technical Deep-Dive already specifies eggs should have status: `'AVAILABLE', 'INCUBATING', 'SOLD', 'FARM_CONSUMPTION', 'DISCARDED'` - but the "Farm Consumption" option is missing from the UI.

---

### Solution: Three-Way Egg Destination Selector

Replace the binary incubation toggle with a clear 3-option selector:

```
Egg Destination
┌─────────────────────────────────────────────────────────────┐
│  🏪 For Sale        │  🔥 For Hatching    │  🏠 For Home    │
│  (default)          │                     │                 │
└─────────────────────────────────────────────────────────────┘
```

---

### Changes Required

| File | Change |
|------|--------|
| `EggCollectionMode.tsx` | Replace incubation toggle with 3-way selector |
| `EggCollectionMode.tsx` | Add `destination` state: `'sale' \| 'incubation' \| 'farm_consumption'` |
| `EggCollectionMode.tsx` | Update egg insert to set appropriate status and `is_for_incubation` |
| `EggCollectionDialog.tsx` | Same changes for consistency |
| `Cartons.tsx` | Add "Farm Consumption" toggle alongside existing toggles |

---

### Technical Implementation

**New state in EggCollectionMode:**

```typescript
type EggDestination = 'sale' | 'incubation' | 'farm_consumption';
const [eggDestination, setEggDestination] = useState<EggDestination>('sale');
```

**Mapping destination to database:**

| Destination | `is_for_incubation` | `status` after collection |
|------------|---------------------|---------------------------|
| `sale` | `false` | `'in_carton'` (available for marketplace) |
| `incubation` | `true` | `'in_carton'` (tagged for hatching) |
| `farm_consumption` | `false` | `'farm_consumption'` (removed from sale inventory) |

**UI Component - ToggleGroup:**

```typescript
<ToggleGroup 
  type="single" 
  value={eggDestination} 
  onValueChange={(v) => v && setEggDestination(v as EggDestination)}
  className="w-full"
>
  <ToggleGroupItem value="sale" className="flex-1 gap-2">
    <ShoppingCart className="h-4 w-4" />
    For Sale
  </ToggleGroupItem>
  <ToggleGroupItem value="incubation" className="flex-1 gap-2">
    <FlameKindling className="h-4 w-4" />
    For Hatching
  </ToggleGroupItem>
  <ToggleGroupItem value="farm_consumption" className="flex-1 gap-2">
    <Home className="h-4 w-4" />
    For Home
  </ToggleGroupItem>
</ToggleGroup>
```

---

### Database Considerations

The eggs table already has a `status` field that can hold `'farm_consumption'`. No migration needed - just need to write that value when appropriate.

The current status values observed in the codebase:
- `'in_carton'` - freshly collected, in storage
- `'in_incubator'` - moved to incubation batch
- `'sold'` - sold to customer
- `'farm_consumption'` - set aside for household use (NEW in UI)
- `'discarded'` - thrown away (cracked, expired, etc.)

---

### Voice Command Support

Update `useEggVoiceCommands.tsx` to parse destination commands:

```typescript
// "three brown for home"
// "two white for hatching"
// "one blue for sale"

const DESTINATION_PATTERNS: Record<string, EggDestination> = {
  'for home': 'farm_consumption',
  'for us': 'farm_consumption',
  'personal': 'farm_consumption',
  'keep': 'farm_consumption',
  'for hatching': 'incubation',
  'for incubation': 'incubation',
  'to hatch': 'incubation',
  'for sale': 'sale',
  'to sell': 'sale',
};
```

---

### UI Preview

**Before (current):**
```
┌──────────────────────────────────────────┐
│ 🔥 Mark for Incubation         [ OFF ]   │
│    Eggs will be available for sale       │
└──────────────────────────────────────────┘
```

**After (proposed):**
```
┌──────────────────────────────────────────┐
│ Egg Destination                          │
│                                          │
│ ┌────────┐ ┌────────────┐ ┌──────────┐   │
│ │🏪 Sale │ │🔥 Hatching │ │🏠 Home  │   │
│ │(active)│ │            │ │          │   │
│ └────────┘ └────────────┘ └──────────┘   │
│                                          │
│ These eggs will be available for sale    │
└──────────────────────────────────────────┘
```

---

### Cartons Page Update

Add a third toggle for "Farm Use" alongside existing Sale and Incubation toggles:

```typescript
<div className="flex items-center justify-between">
  <Label htmlFor="is_for_farm_use" className="flex items-center gap-2">
    <Home className="h-4 w-4" />
    For Farm/Home Use
  </Label>
  <Switch 
    id="is_for_farm_use" 
    checked={form.is_for_farm_use} 
    onCheckedChange={(checked) => setForm({...form, is_for_farm_use: checked})} 
  />
</div>
```

Note: The cartons table may need a new `is_for_farm_use` boolean column added via migration, OR we could use the egg-level status instead of carton-level flags.

---

### Summary

| Priority | Change | Effort |
|----------|--------|--------|
| 1 | Add 3-way destination selector to `EggCollectionMode.tsx` | Medium |
| 2 | Set `status: 'farm_consumption'` for home eggs | Low |
| 3 | Same UI changes to `EggCollectionDialog.tsx` | Low |
| 4 | Add voice command parsing for destinations | Low |
| 5 | Add "Farm Use" badge/toggle to Cartons page | Low |

