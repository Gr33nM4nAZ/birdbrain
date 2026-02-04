
# Plan: Fix QR Code Egg Collection Flow & Add Phonetic Box Aliases

## Problems to Solve

1. **QR at wrong level**: QR codes are per nesting box, but egg collection should be per housing/coop
2. **No duty search logic**: Scanning doesn't find open egg collection duties
3. **No auto-creation**: If no duty exists, it should auto-create one
4. **No phonetic aliases for nesting boxes**: Voice commands may fail for box names

## Solution Architecture

```text
┌─────────────────────────────────────────────────────────────────┐
│                    Scan QR Code (Housing)                       │
└─────────────────────┬───────────────────────────────────────────┘
                      │
                      ▼
┌─────────────────────────────────────────────────────────────────┐
│              Search for Egg Collection Duties                   │
│         1. Filter by: farm_id, duty_category='egg_collection'   │
│         2. Filter by: assigned_to_user_id = current user        │
│         3. Filter by: status='pending', today's date            │
│         4. Sort by: scheduled_time ASC (oldest first)           │
└─────────────────────┬───────────────────────────────────────────┘
                      │
          ┌───────────┴───────────┐
          │                       │
     Found│                       │Not Found
          ▼                       ▼
┌─────────────────────┐  ┌─────────────────────────────────────────┐
│   Open Oldest Duty  │  │   Auto-Create Duty Instance             │
│   Navigate to       │  │   + Mark as started                     │
│   /duties/{id}      │  │   + Navigate to egg collection mode     │
└─────────────────────┘  └─────────────────────────────────────────┘
```

## Technical Implementation

### 1. Add New QR Asset Type: EGG_COLLECTION

**File: `src/hooks/useQRCodes.tsx`**

Add `EGG_COLLECTION` as a new asset type that links to housing:

```typescript
export type QRAssetType = 
  'NESTING_BOX' | 'HOUSING' | 'BIRD' | 'FLOCK' | 
  'INCUBATOR' | 'BROODER' | 'FEED_STATION' | 'WATER_STATION' | 
  'EGG_COLLECTION'; // NEW - links to housing_id
```

### 2. Update ScanHandler for Egg Collection QR Flow

**File: `src/pages/ScanHandler.tsx`**

Add new case for `EGG_COLLECTION` that:
- Searches for pending egg collection duties for this housing
- Prioritizes duties assigned to current user
- Selects the oldest pending duty
- Auto-creates if none exist

```typescript
case 'EGG_COLLECTION':
  await handleEggCollectionScan(code);
  break;

// New function:
const handleEggCollectionScan = async (code: QRCodeType) => {
  if (!user?.id) {
    setError('Please sign in to collect eggs');
    setMode('error');
    return;
  }

  const today = format(new Date(), 'yyyy-MM-dd');

  // 1. Search for pending egg collection duties
  const { data: duties } = await supabase
    .from('duty_instances')
    .select(`
      id, scheduled_time, assigned_to_user_id, status,
      farm_duties!inner(id, custom_name, duty_category)
    `)
    .eq('farm_id', code.farm_id)
    .eq('scheduled_for_date', today)
    .eq('status', 'pending')
    .eq('related_housing_id', code.asset_id) // Housing from QR
    .or(`farm_duties.duty_category.eq.egg_collection,farm_duties.custom_name.ilike.%egg%`)
    .order('scheduled_time', { ascending: true });

  // 2. Prioritize: assigned to user > unassigned > oldest
  let bestDuty = null;
  if (duties && duties.length > 0) {
    // First: assigned to current user
    bestDuty = duties.find(d => d.assigned_to_user_id === user.id);
    // Second: unassigned
    if (!bestDuty) bestDuty = duties.find(d => !d.assigned_to_user_id);
    // Third: oldest
    if (!bestDuty) bestDuty = duties[0];
  }

  if (bestDuty) {
    // Navigate to existing duty
    navigate(`/duties/${bestDuty.id}`);
  } else {
    // Auto-create a new egg collection duty
    const dutyId = await getOrCreateEggCollectionDuty(code.farm_id, code.asset_id);
    if (dutyId) {
      const newInstance = await createDutyInstance(dutyId, code.farm_id, code.asset_id);
      if (newInstance) {
        navigate(`/duties/${newInstance.id}`);
      }
    }
  }
};
```

### 3. Add Phonetic Aliases for Nesting Boxes

**File: `src/hooks/useNestingBoxPhonetics.tsx`** (NEW)

Create a hook that generates phonetic aliases for nesting box names:

```typescript
interface PhoneticMapping {
  original: string;
  aliases: string[];
}

// Generate phonetic aliases for common mishearings
function generatePhoneticAliases(boxName: string): string[] {
  const aliases: string[] = [boxName.toLowerCase()];
  
  // Number variations: "1" → "one", "won", "1"
  const numberMap: Record<string, string[]> = {
    '1': ['one', 'won', '1'],
    '2': ['two', 'to', 'too', '2'],
    '3': ['three', 'tree', '3'],
    '4': ['four', 'for', '4'],
    '5': ['five', '5'],
    // ... etc
  };
  
  // Word variations for common box naming patterns
  const wordVariations: Record<string, string[]> = {
    'a': ['a', 'ay', 'eh'],
    'b': ['b', 'be', 'bee'],
    'box': ['box', 'bucks', 'Bach', 'blocks'],
    'nest': ['nest', 'next', 'best'],
    'coop': ['coop', 'coup', 'cope'],
  };
  
  // Apply variations to generate aliases
  // ... (implementation details)
  
  return [...new Set(aliases)];
}

export function useNestingBoxPhonetics(boxes: NestingBox[]) {
  return useMemo(() => {
    return boxes.map(box => ({
      id: box.id,
      original: box.name_or_number,
      aliases: generatePhoneticAliases(box.name_or_number),
    }));
  }, [boxes]);
}
```

### 4. Update AI Parser to Use Phonetic Aliases

**File: `supabase/functions/parse-egg-command/index.ts`**

Modify the prompt to include phonetic aliases for boxes:

```typescript
const userMessage = `Parse this voice command: "${transcript}"
${availableColors ? `\nAvailable egg colors on this farm: ${availableColors.join(", ")}` : ""}
${availableBoxes ? `\nAvailable nesting boxes (with common mishearings):
${availableBoxes.map(box => {
  // Generate inline aliases
  const aliases = generateBoxAliases(box);
  return `- "${box}" (also: ${aliases.join(', ')})`;
}).join('\n')}` : ""}`;
```

### 5. Add EGG_COLLECTION QR Generation in Housing Page

**File: `src/pages/Housing.tsx`**

Add a button to generate egg collection QR codes per housing:

```typescript
<Button onClick={() => setQrDialogOpen(true)}>
  <QrCode className="h-4 w-4 mr-2" />
  Egg Collection QR
</Button>

<GenerateQRDialog
  open={qrDialogOpen}
  onOpenChange={setQrDialogOpen}
  assetType="EGG_COLLECTION"
  assetId={housing.id}
  defaultLabel={`${housing.name} - Egg Collection`}
/>
```

## Files to Create/Modify

| File | Action | Purpose |
|------|--------|---------|
| `src/hooks/useQRCodes.tsx` | Modify | Add `EGG_COLLECTION` asset type |
| `src/pages/ScanHandler.tsx` | Modify | Add egg collection scan flow with duty search/creation |
| `src/hooks/useNestingBoxPhonetics.tsx` | Create | Generate phonetic aliases for box names |
| `src/components/duties/EggCollectionMode.tsx` | Modify | Use phonetic aliases when passing to AI |
| `supabase/functions/parse-egg-command/index.ts` | Modify | Include phonetic hints in prompt |
| `src/pages/Housing.tsx` | Modify | Add egg collection QR button |

## Database Changes Required

Add `egg_collection` to duty_category if not present, or ensure existing templates work:

```sql
-- Verify egg_collection category exists in farm_duties
-- Or use custom_name pattern matching for existing data
```

## User Experience Flow

**Scanning the QR Code:**
1. User scans QR code on coop (housing-level, not box-level)
2. System checks for pending egg collection duties for today
3. If duty exists assigned to user → opens that duty
4. If duty exists but unassigned → opens that duty
5. If no duty exists → auto-creates one and opens it
6. User lands in EggCollectionMode ready to tap colors

**Voice Commands:**
1. Box names auto-generate phonetic aliases
2. "Earth Blossom 1" also matches "earth blossoms one", "Earth blossom won"
3. Number boxes like "A1" also match "a one", "a won", "A1"
4. AI prompt includes aliases for better matching

## Result

After implementation:
1. QR codes at housing level for egg collection (scan once, collect from all boxes)
2. Automatic duty matching: finds open duties, prioritizes user's assigned ones
3. Auto-creation: never blocks user - creates duty if none exists
4. Phonetic-resilient box names: voice commands work even with mishearings
5. Scalable: works for any farm's nesting box naming convention
