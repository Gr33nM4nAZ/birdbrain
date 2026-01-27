
## Plan: Fix Voice Recording + Multi-QR Print Sheet

### Overview
This plan addresses two distinct issues:
1. **Voice-to-text** still duplicates and stops too quickly (increase to 5-second silence timeout)
2. **Multi-QR printing** - create a new dialog that lets users select up to 6 QR codes and print them on a single PDF page

---

## Part 1: Fix Voice Recording Issues

### Problem Analysis
The current implementation has:
- **3-second silence timeout** (line 117-121 in `useVoiceInput.tsx`) - too short for natural pauses
- **Potential double-capture** due to the Web Speech API's behavior with continuous mode

### Changes to `src/hooks/useVoiceInput.tsx`

| Change | Reason |
|--------|--------|
| Increase silence timeout from 3s to 5s | Allow natural pauses between thoughts |
| Add auto-restart on silence end | Keep listening after pauses instead of stopping |
| Improve deduplication with normalized text | Catch near-duplicates that differ only by punctuation/spacing |

**Key Code Changes:**

```typescript
// Line 116-121: Increase timeout to 5 seconds
silenceTimeoutRef.current = setTimeout(() => {
  if (recognitionRef.current) {
    recognitionRef.current.stop();
  }
}, 5000); // Was 3000

// Add auto-restart capability in onend handler
recognition.onend = () => {
  setIsListening(false);
  if (silenceTimeoutRef.current) {
    clearTimeout(silenceTimeoutRef.current);
  }
};

// Improve text normalization for deduplication
const normalizeText = (text: string) => 
  text.toLowerCase().replace(/[^\w\s]/g, '').trim();
```

---

## Part 2: Multi-QR Print Sheet Feature

### New Component: `src/components/qr/MultiQRPrintDialog.tsx`

A new dialog that displays a 2x3 grid (6 slots) where users can:
1. Click a "+" button on any empty slot
2. Select from a list of all available QR codes for their farm
3. Preview the 6-up layout
4. Download as a single PDF optimized for standard letter/A4 paper

### UI Design

```text
+---------------------+
|   Print QR Codes    |
+---------------------+
| [QR 1]  [QR 2]  [+] |
|  Label   Label      |
|                     |
| [+]     [+]     [+] |
|                     |
+---------------------+
| [Download PDF]      |
+---------------------+
```

### Hook Addition: `getAllFarmQRCodes()` in `useQRCodes.tsx`

Add a function to fetch all QR codes for the current farm:

```typescript
const getAllFarmQRCodes = useCallback(async (): Promise<QRCode[]> => {
  if (!currentFarm) return [];
  
  const { data, error } = await supabase
    .from('qr_codes')
    .select('*')
    .eq('farm_id', currentFarm.id)
    .order('created_at', { ascending: false });
    
  if (error) {
    console.error('Error fetching QR codes:', error);
    return [];
  }
  
  return (data || []) as QRCode[];
}, [currentFarm]);
```

### PDF Layout (using jsPDF)

For a standard A4 page (210mm x 297mm):
- 2 columns x 3 rows = 6 QR codes per page
- Each QR cell: ~90mm wide x 90mm tall
- Includes: label at top, QR code, "Scan with BirdBrain.site app" below

```typescript
// Layout constants
const COLS = 2;
const ROWS = 3;
const CELL_WIDTH = 95; // mm
const CELL_HEIGHT = 90; // mm
const MARGIN = 10; // mm
const QR_SIZE = 50; // mm
```

### Integration Point: Stations Page

Add a "Print Multiple QR Codes" button to `src/pages/Stations.tsx` that opens the new dialog.

---

## Files Summary

| File | Change |
|------|--------|
| `src/hooks/useVoiceInput.tsx` | Increase silence timeout to 5s, improve deduplication |
| `src/hooks/useQRCodes.tsx` | Add `getAllFarmQRCodes()` function |
| `src/components/qr/MultiQRPrintDialog.tsx` | **NEW** - 6-up QR code selection and PDF generation |
| `src/pages/Stations.tsx` | Add "Print Multiple" button that opens new dialog |

---

## Technical Details

### Voice Input Fix

The 5-second timeout provides a more natural speaking window. Combined with the existing deduplication (using a Set to track processed texts), this should eliminate the double-capture issue while giving users enough time to pause and think.

### Multi-QR PDF Generation

The PDF is generated using jsPDF with the following layout:

```text
+------ A4 Page (210 x 297mm) ------+
|  10mm margin                      |
|  +--------+  +--------+           |
|  | Label  |  | Label  |           |
|  | [QR]   |  | [QR]   |           |
|  | Scan.. |  | Scan.. |           |
|  +--------+  +--------+           |
|                                   |
|  +--------+  +--------+           |
|  | Label  |  | [QR]   |           |
|  | [QR]   |  | Scan.. |           |
|  | Scan.. |  +--------+           |
|  +--------+                       |
|                                   |
|  +--------+  +--------+           |
|  | ...    |  | ...    |           |
|  +--------+  +--------+           |
+-----------------------------------+
```

Each cell has a dashed border for easy cutting after printing.

---

## User Workflow

1. **Navigate** to Stations page
2. **Click** "Print Multiple QR Codes" button
3. **See** 6 empty slots with "+" buttons
4. **Click** "+" on any slot → opens list of available QR codes
5. **Select** QR codes to fill slots (up to 6)
6. **Click** "Download PDF" → generates single-page PDF with all 6 codes
7. **Print** and cut out individual QR codes as needed

This saves paper by fitting 6 QR codes per page instead of 1.
