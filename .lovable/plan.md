
# Plan: Add Clickable Link to QR Code Dialog for Egg Collection

## Overview

Add a clickable link below the QR code that allows users to navigate directly to egg collection duties without needing to scan. This link should point to the same URL encoded in the QR code, which will trigger the smart duty-finding logic in ScanHandler.

## Current Flow

When a user **scans** an EGG_COLLECTION QR code:
1. The phone opens `https://birdbrain.site/scan/{code_data}`
2. `ScanHandler.tsx` resolves the QR code and calls `handleEggCollectionScan()`
3. This function searches for pending egg collection duties for today at that housing location
4. If found, navigates to the duty
5. If not found, creates a new duty instance and navigates to it

## Proposed Change

Add a clickable link section to `GenerateQRDialog.tsx` that shows:
- The full scan URL (clickable)
- A prominent "Open Egg Collection" button that uses the same URL
- A "Copy Link" button for sharing

This allows users to:
- Click directly from the dialog to find/create their egg collection duty
- Share the link with team members
- Use the link on devices where scanning isn't convenient

## UI Design

```
┌────────────────────────────────────────┐
│ QR Code                                │
│ Your QR code is ready...               │
│                                        │
│        ┌──────────────────┐            │
│        │   [QR CODE]      │            │
│        └──────────────────┘            │
│                                        │
│   1st coop - Egg Collection            │
│   Scan with BirdBrain.site app         │
│                                        │
│ ───────── Or click to open ─────────── │
│                                        │
│   [🥚 Open Egg Collection]  (button)   │
│                                        │
│   https://birdbrain.site/scan/bb-...   │
│   [Copy Link]                          │
│                                        │
│ Label: 1st coop - Egg Collection       │
│ [PNG] [PDF] [Print]                    │
│ Tip: Laminate the printed QR code...   │
└────────────────────────────────────────┘
```

## Technical Implementation

### File: `src/components/qr/GenerateQRDialog.tsx`

**Changes:**
1. Add `useState` for copy feedback
2. Add a new section between the scan instruction and label input
3. Include:
   - A separator with "Or click to open"
   - A primary button that opens the QR URL directly (works for all asset types)
   - The URL displayed in a copyable format
   - A copy button

**Code additions:**
```typescript
// Add state for copy feedback
const [copied, setCopied] = useState(false);

// Add copy handler
const handleCopyLink = async () => {
  try {
    await navigator.clipboard.writeText(qrUrl);
    setCopied(true);
    toast({ title: 'Link copied!' });
    setTimeout(() => setCopied(false), 2000);
  } catch {
    toast({ title: 'Failed to copy', variant: 'destructive' });
  }
};

// Add open handler (uses navigate for in-app, window.open for external)
const handleOpenLink = () => {
  // Extract the path from the full URL
  // qrUrl = https://birdbrain.site/scan/bb-xxx
  // We want to navigate to /scan/bb-xxx
  const path = qrUrl.replace('https://birdbrain.site', '');
  navigate(path);
  onOpenChange(false); // Close dialog
};
```

**New JSX section (after "Scan with BirdBrain.site app"):**
```tsx
{/* Direct Link Section */}
<div className="w-full space-y-3 pt-2">
  <div className="relative">
    <div className="absolute inset-0 flex items-center">
      <span className="w-full border-t" />
    </div>
    <div className="relative flex justify-center text-xs uppercase">
      <span className="bg-background px-2 text-muted-foreground">
        Or click to open
      </span>
    </div>
  </div>

  <Button 
    onClick={handleOpenLink}
    className="w-full"
    size="lg"
  >
    <Egg className="h-4 w-4 mr-2" />
    Open Egg Collection
  </Button>

  <div className="flex items-center gap-2 bg-muted/50 rounded-md px-3 py-2">
    <code className="flex-1 text-xs truncate text-muted-foreground">
      {qrUrl}
    </code>
    <Button 
      variant="ghost" 
      size="sm"
      onClick={handleCopyLink}
      className="shrink-0"
    >
      {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
    </Button>
  </div>
</div>
```

## Files to Modify

| File | Change |
|------|--------|
| `src/components/qr/GenerateQRDialog.tsx` | Add clickable link section with button and copy URL functionality |

## Additional Notes

- The button will work for ALL asset types (not just EGG_COLLECTION) since it simply navigates to the scan URL which already handles routing based on asset type
- For EGG_COLLECTION specifically, this will:
  - Find an existing pending egg collection duty for today at that housing
  - Or create a new one if none exists
  - Navigate directly to the duty detail page in Egg Collection Mode
- The `react-router-dom` `useNavigate` hook needs to be imported

## Result After Implementation

1. Users can click "Open Egg Collection" button directly from the QR dialog
2. The link is visible and copyable for sharing with team members
3. Same smart duty-finding logic is triggered whether scanning QR or clicking link
4. Works on desktop browsers where camera scanning isn't practical
5. Faster workflow for farm owners managing duties from their phone while in the dialog
