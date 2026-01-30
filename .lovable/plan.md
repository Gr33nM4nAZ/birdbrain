

## Plan: Consolidate Egg Collection UI and Add "Mark for Sale"

### Problems Identified

1. **Empty "Advanced Options" dropdown**: The Advanced Options in `EggCollectionMode.tsx` only shows a bird selector, which is hidden when no layer birds exist. This leaves an empty collapsible section.

2. **Missing "Mark for Sale" option**: Currently only "Mark for Incubation" exists. Eggs that are NOT for incubation should be marketable ("Available for Sale").

3. **Two separate UIs for the same task**:
   - `EggCollectionMode.tsx` (882 lines) - Used from Duties page
   - `EggCollectionDialog.tsx` (547 lines) - Used from Nesting Boxes page
   
   This creates ~1400 lines of duplicated logic, feature inconsistencies, and confusing workflows.

---

### Solution: Consolidate to Single Component

**Goal:** Create ONE unified egg collection component that can be used as:
- A full-page mode (for duties)
- A dialog mode (for quick collection from nesting boxes)

---

### Phase 1: Fix Immediate Issues

**1.1 Add "Mark for Sale" Toggle to EggCollectionMode**

Add alongside "Mark for Incubation" - they are mutually exclusive:
- If incubation is ON, egg goes to hatching pipeline
- If incubation is OFF (default), egg is "Available" for sale

Actually, the current logic already handles this - eggs default to `is_for_incubation: false` which means they're available. But we should make this clearer in the UI by adding an explicit "Available for Sale" indicator.

**1.2 Populate Advanced Options in EggCollectionMode**

Move Size, Weight, and Incubation controls INTO the Advanced Options to match EggCollectionDialog:

```
Advanced Options (currently empty when no birds)
├── Size selector (Small/Medium/Large/XL/Jumbo)
├── Weight in grams (optional)
└── Override: Assign to Specific Bird (existing)
```

**1.3 Keep "Mark for Incubation" Prominent**

The incubation toggle is correctly prominent - it's the main decision farmers make. Add visual clarity that NOT checking it means eggs are for sale.

---

### Phase 2: Consolidate Components (Future)

**Create shared component architecture:**

```
src/components/eggs/
├── EggCollector.tsx          # Unified core component
├── EggCollectorDialog.tsx    # Dialog wrapper
├── EggCollectorPage.tsx      # Full-page wrapper (for duties)
├── EggColorPicker.tsx        # Color buttons + voice
├── CartonGrid.tsx            # Visual carton display
└── EggAdvancedOptions.tsx    # Size, weight, bird selection
```

**Shared hook for all egg collection logic:**
```typescript
// useEggCollector.ts
export function useEggCollector(config: {
  farmId: string;
  housingId?: string;
  flockId?: string;
  dutyId?: string;
}) {
  // All collection logic in one place
  // Returns: collectEgg, removeEgg, toggleIncubation, etc.
}
```

---

### Changes Summary

| File | Change | Priority |
|------|--------|----------|
| `EggCollectionMode.tsx` | Add Size/Weight to Advanced Options | High |
| `EggCollectionMode.tsx` | Add "Available for Sale" clarity text | High |
| `EggCollectionMode.tsx` | Always show Advanced Options content (not just bird selector) | High |
| Future | Consolidate both components into shared architecture | Medium |

---

### Technical Details

**Updated Advanced Options section in EggCollectionMode:**

```typescript
<CollapsibleContent>
  <CardContent className="space-y-4">
    {/* Egg Size */}
    <div className="space-y-2">
      <Label>Egg Size</Label>
      <Select value={eggSize} onValueChange={setEggSize}>
        <SelectTrigger>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {['Small', 'Medium', 'Large', 'Extra Large', 'Jumbo'].map(size => (
            <SelectItem key={size} value={size}>{size}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
    
    {/* Weight (optional) */}
    <div className="space-y-2">
      <Label>Weight (grams)</Label>
      <Input 
        type="number" 
        value={weightG} 
        onChange={(e) => setWeightG(e.target.value)}
        placeholder="Optional"
      />
    </div>
    
    {/* Bird Selector - existing code */}
    {layerBirds.length > 0 && (
      <div className="space-y-2">
        <Label>Override: Assign to Specific Bird</Label>
        {/* ... existing bird selector ... */}
      </div>
    )}
  </CardContent>
</CollapsibleContent>
```

**Clarity for sale status:**

Update the incubation toggle card to show what happens when NOT checked:

```typescript
<p className="text-sm text-muted-foreground">
  {markForIncubation 
    ? "Eggs will go to incubation batch" 
    : "Eggs will be available for sale"}
</p>
```

---

### Why Consolidate Later?

The immediate fix (adding Size/Weight to Advanced Options) can be done quickly. Full consolidation requires:
1. Creating shared hooks
2. Testing both entry points
3. Ensuring no regression in either workflow

This is a good candidate for a separate focused sprint after MVP stabilizes.

