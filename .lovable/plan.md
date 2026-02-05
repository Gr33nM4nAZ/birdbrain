
# Plan: Fix QR Code System and Voice Box Recognition

## Status: ✅ COMPLETED

## Problems Summary

| Issue | Root Cause | Impact |
|-------|------------|--------|
| ~~2 QR codes shown~~ | ~~Old per-nesting-box design still in UI~~ | ~~Confusing UI~~ ✅ Fixed |
| ~~QR scan doesn't find duties~~ | ~~"Print Housing Label" creates `HOUSING` type instead of `EGG_COLLECTION`~~ | ~~Broken flow~~ ✅ Fixed |
| ~~Voice box recognition unclear~~ | ~~`useNestingBoxPhonetics` hook created but never integrated~~ | ~~Partial functionality~~ ✅ Fixed |

## Changes Made

1. **Fixed QR Asset Type**: Changed from `HOUSING` to `EGG_COLLECTION` - now routes correctly through ScanHandler
2. **Simplified QR UI**: Replaced per-nesting-box QR grid with single housing-level "Scan to Collect Eggs" button
3. **Integrated Phonetics**: Added `useNestingBoxPhonetics` hook integration for voice box selection
4. **Added Housing Name**: QR labels now show actual coop name (e.g., "1st coop - Egg Collection")
5. **Database Constraint**: Added `EGG_COLLECTION` to `qr_codes_asset_type_check` constraint

## Solution Architecture

```text
BEFORE (Broken):
┌───────────────────────────────────────────────────────┐
│ Print QR Labels                                       │
│ ┌─────────────┐ ┌─────────────┐                       │
│ │ A1          │ │ A2          │  ← Per-box QRs       │
│ │ NESTING_BOX │ │ NESTING_BOX │    (wrong type)      │
│ └─────────────┘ └─────────────┘                       │
│                                                       │
│ ┌────────────────────────────────────────────────────┐│
│ │ Print Housing Label → HOUSING type (wrong!)       ││
│ └────────────────────────────────────────────────────┘│
└───────────────────────────────────────────────────────┘

AFTER (Fixed):
┌───────────────────────────────────────────────────────┐
│ Scan to Collect Eggs                                  │
│ ┌────────────────────────────────────────────────────┐│
│ │ 🏠 1st coop - Egg Collection                       ││
│ │    EGG_COLLECTION type → finds/creates duties     ││
│ │    [Generate QR]  [Print Label]                   ││
│ └────────────────────────────────────────────────────┘│
│                                                       │
│ Select box via voice: "A1", "A2", "box one", etc.    │
└───────────────────────────────────────────────────────┘
```

## Technical Implementation

### 1. Fix Housing QR Dialog to Use EGG_COLLECTION

**File: `src/components/duties/EggCollectionMode.tsx`**

Change the Housing QR dialog from `HOUSING` to `EGG_COLLECTION`:

```typescript
// BEFORE (line 1609):
<GenerateQRDialog
  open={showHousingQR}
  assetType="HOUSING"  // Wrong type!
  assetId={housingId || duty.related_housing_id || ''}
  defaultLabel="Housing - Egg Collection"
/>

// AFTER:
<GenerateQRDialog
  open={showHousingQR}
  assetType="EGG_COLLECTION"  // Correct type!
  assetId={housingId || duty.related_housing_id || ''}
  defaultLabel={`${housingName} - Egg Collection`}
/>
```

### 2. Simplify QR Labels Section (Remove Per-Box QRs)

**File: `src/components/duties/EggCollectionMode.tsx`**

Replace the per-nesting-box QR grid with a single prominent EGG_COLLECTION QR:

Current (lines 1358-1400):
```typescript
// Grid of individual nesting box QRs - REMOVE THIS
<div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
  {nestingBoxes.map(box => (
    <Button onClick={() => setQrDialogBox(box)}>
      A1, A2, etc.
    </Button>
  ))}
</div>
```

Replace with:
```typescript
<Card>
  <CardHeader>
    <CardTitle>Scan to Collect Eggs</CardTitle>
    <p>Print and place this QR code inside your coop</p>
  </CardHeader>
  <CardContent>
    <Button onClick={() => setShowHousingQR(true)} className="w-full">
      <QrCode className="mr-2" />
      Generate Egg Collection QR for {housingName}
    </Button>
    <p className="text-xs text-muted-foreground mt-2">
      Scanning this QR will open or create an egg collection duty for today
    </p>
  </CardContent>
</Card>
```

### 3. Remove Unused Per-Box QR Dialog

**File: `src/components/duties/EggCollectionMode.tsx`**

Remove the nesting box QR state and dialog since we're moving to housing-level QRs:

```typescript
// REMOVE:
const [qrDialogBox, setQrDialogBox] = useState<NestingBox | null>(null);

// REMOVE the NESTING_BOX dialog (lines 1599-1606):
<GenerateQRDialog
  open={!!qrDialogBox}
  onOpenChange={(open) => !open && setQrDialogBox(null)}
  assetType="NESTING_BOX"
  assetId={qrDialogBox?.id || ''}
  ...
/>
```

### 4. Integrate useNestingBoxPhonetics for Better Matching

**File: `src/components/duties/EggCollectionMode.tsx`**

Add the phonetics hook and use it for local box selection:

```typescript
// Add import
import { useNestingBoxPhonetics, findBoxByPhonetic } from '@/hooks/useNestingBoxPhonetics';

// In component:
const phoneticMappings = useNestingBoxPhonetics(nestingBoxes);

// Update selectBoxByName to use phonetic matching:
const selectBoxByName = useCallback((boxName: string) => {
  // First try phonetic matching
  const match = findBoxByPhonetic(nestingBoxes, phoneticMappings, boxName);
  if (match) {
    setSelectedBox(match);
    toast({ title: `📦 Selected ${match.name_or_number}` });
    return true;
  }
  return false;
}, [nestingBoxes, phoneticMappings, toast]);
```

### 5. Fetch Housing Name for Better Labels

**File: `src/components/duties/EggCollectionMode.tsx`**

Add state to store housing name for display:

```typescript
const [housingName, setHousingName] = useState<string>('Coop');

// In useEffect that fetches nesting boxes, also fetch housing:
useEffect(() => {
  const fetchHousing = async () => {
    const hId = housingId || duty.related_housing_id;
    if (hId) {
      const { data } = await supabase
        .from('housing')
        .select('name')
        .eq('id', hId)
        .single();
      if (data) setHousingName(data.name);
    }
  };
  fetchHousing();
}, [housingId, duty.related_housing_id]);
```

## Files to Modify

| File | Change |
|------|--------|
| `src/components/duties/EggCollectionMode.tsx` | Fix QR asset type from `HOUSING` to `EGG_COLLECTION` |
| `src/components/duties/EggCollectionMode.tsx` | Replace per-box QR grid with single housing QR button |
| `src/components/duties/EggCollectionMode.tsx` | Remove `qrDialogBox` state and `NESTING_BOX` dialog |
| `src/components/duties/EggCollectionMode.tsx` | Import and use `useNestingBoxPhonetics` for box selection |
| `src/components/duties/EggCollectionMode.tsx` | Add housing name fetch for better labels |

## Result After Fix

1. **Single QR button** - One "Egg Collection QR" at the coop level (not per-box)
2. **Correct routing** - Scanning triggers `handleEggCollectionScan` which finds/creates duties
3. **Better voice matching** - Phonetic aliases work for selecting boxes via voice
4. **Cleaner UI** - No confusion about which QR to print
5. **Voice command flow** - Say "box one" or "A1" to switch boxes, eggs collect under current duty

## Testing After Implementation

1. Navigate to an existing egg collection duty
2. Click "Generate Egg Collection QR"
3. Print or display the QR code
4. Scan it with your phone camera
5. Verify it opens the duty directly (not /housing page)
6. Test voice commands: "box one", "A1", "switch to box two"
