
# Plan: Add QR Code Generation to Egg Collection Duty Page

## Summary

Add QR code generation and storage functionality directly into the Egg Collection page (`EggCollectionMode.tsx`), enabling users to generate printable QR codes for nesting boxes right from the duty workflow.

---

## Current State

Looking at your screenshot, you're on the **Egg Collection** page which is rendered by `EggCollectionMode.tsx`. This component:
- Has nesting box selection (lines 1200-1241)
- Knows which housing/flock the duty is related to via `housingId` and `flockId` props
- Does NOT currently have any QR code generation functionality

The QR system already exists:
- `useQRCodes` hook can generate/store QR codes for `NESTING_BOX`, `HOUSING`, etc.
- `GenerateQRDialog` component provides the full QR generation, download, and print UI

---

## Solution

Add a **"Generate QR"** button next to each nesting box button, allowing users to create and print QR codes directly from the egg collection workflow.

### Changes to `src/components/duties/EggCollectionMode.tsx`

| Change | Description |
|--------|-------------|
| Import `QrCode` icon | Add Lucide icon import |
| Import `GenerateQRDialog` | Import the QR dialog component |
| Add `showQRDialog` state | Track which nesting box QR dialog is open for |
| Add QR button per nesting box | Small QR icon button next to each nesting box button |
| Add housing-level QR button | Allow generating QR for the duty's housing location |
| Render `GenerateQRDialog` | Conditionally render dialog when a box is selected for QR generation |

### UI Placement

The Nesting Box card (around line 1200) will be updated:

```text
Current:
  [Any Box] [A1] [A2] [A3] ...

Updated:
  [Any Box] [A1 📱] [A2 📱] [A3 📱] ...
                ^-- QR icon opens GenerateQRDialog for that box

  + "Generate QR for Housing" button at bottom if housingId is available
```

---

## Technical Implementation

### 1. Add Imports (top of file)

```typescript
import { QrCode } from 'lucide-react';
import { GenerateQRDialog } from '@/components/qr/GenerateQRDialog';
```

### 2. Add State for QR Dialog

```typescript
const [qrDialogBox, setQrDialogBox] = useState<NestingBox | null>(null);
const [showHousingQR, setShowHousingQR] = useState(false);
```

### 3. Update Nesting Box Section

Add a QR button next to each nesting box:

```typescript
{nestingBoxes.map(box => (
  <div key={box.id} className="relative flex items-center gap-1">
    <Button
      variant={selectedBox?.id === box.id ? "default" : "outline"}
      size="sm"
      onClick={() => setSelectedBox(box)}
    >
      {box.name_or_number}
      {/* existing badge */}
    </Button>
    <Button
      variant="ghost"
      size="sm"
      className="h-8 w-8 p-0"
      onClick={() => setQrDialogBox(box)}
      title={`Generate QR for ${box.name_or_number}`}
    >
      <QrCode className="h-4 w-4" />
    </Button>
  </div>
))}
```

### 4. Add Housing QR Button

Below the nesting boxes, add option to generate QR for the housing:

```typescript
{housingId && (
  <Button
    variant="outline"
    size="sm"
    onClick={() => setShowHousingQR(true)}
    className="mt-2"
  >
    <QrCode className="h-4 w-4 mr-2" />
    Generate QR for Housing
  </Button>
)}
```

### 5. Add GenerateQRDialog Renders

At the end of the component (before closing AppLayout):

```typescript
{/* QR Dialog for Nesting Box */}
<GenerateQRDialog
  open={!!qrDialogBox}
  onOpenChange={(open) => !open && setQrDialogBox(null)}
  assetType="NESTING_BOX"
  assetId={qrDialogBox?.id || ''}
  defaultLabel={qrDialogBox?.name_or_number}
/>

{/* QR Dialog for Housing */}
<GenerateQRDialog
  open={showHousingQR}
  onOpenChange={setShowHousingQR}
  assetType="HOUSING"
  assetId={housingId || duty.related_housing_id || ''}
  defaultLabel={`Housing - Egg Collection`}
/>
```

---

## Files Modified

| File | Change |
|------|--------|
| `src/components/duties/EggCollectionMode.tsx` | Add QR code generation for nesting boxes and housing |

---

## User Experience

After implementation:
1. Open an Egg Collection duty
2. See QR icons (📱) next to each nesting box button
3. Tap QR icon → opens dialog with QR code for that specific box
4. Download as PNG/PDF or Print directly
5. Scanning the QR code later will identify which box it is for proof-of-work logging

---

## Testing

1. Open Egg Collection duty on mobile
2. Verify QR icon appears next to each nesting box
3. Tap QR icon → verify dialog opens and generates code
4. Test PNG download and Print functions
5. Close dialog and verify it can be reopened for different boxes
