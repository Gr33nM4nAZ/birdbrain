
# Plan: Fix Mobile Layout & Add QR Code Features to Duties

## Problem Analysis

After auditing the code, I found **three real issues** that explain what you're seeing:

### Issue 1: "QR Codes & Stations" Not Visible on Dashboard

**Root Cause**: The quick action only appears if `stats.totalHousing > 0` (line 203 in Dashboard.tsx). If you haven't added housing structures yet, this button never shows up in the Quick Actions list.

**Fix**: Make "QR Codes & Stations" always visible by giving it a minimum priority of 30 (instead of 0 when no housing).

---

### Issue 2: Egg Collection Page Doesn't Fit Mobile Screen  

**Root Cause**: While `pb-safe` was added to the bottom button, the main container still lacks proper mobile viewport handling. The outer wrapper needs:
- `min-h-[100dvh]` for dynamic viewport height
- Remove conflicting padding
- Ensure proper scrolling with safe areas

**Fix**: Update the main container in EggCollectionMode.tsx to use full mobile-optimized layout:

```text
Current:  <div className="space-y-4 animate-fade-in max-w-2xl mx-auto pb-24">
Fixed:    <div className="min-h-screen-safe space-y-4 animate-fade-in max-w-2xl mx-auto pb-32">
```

Also update AppLayout to pass through safe area handling properly.

---

### Issue 3: No QR Code Generator Inside Duty Detail Page

**Root Cause**: The DutyDetail page and EggCollectionMode have **no QR code functionality at all**. The QR features only exist on `/stations`. You expected a QR button inside the duty itself.

**Fix**: Add a "Generate QR Code" action inside the DutyDetail header that allows generating/viewing QR codes for the duty's related assets (housing, nesting boxes, etc.).

---

## Technical Implementation

### File Changes

| File | Change |
|------|--------|
| `src/pages/Dashboard.tsx` | Set minimum priority for "QR Codes & Stations" to always show |
| `src/components/duties/EggCollectionMode.tsx` | Add `min-h-screen-safe` to outer container, fix padding chain |
| `src/pages/DutyDetail.tsx` | Add QR code action button in header for generating/viewing asset QR codes |
| `src/components/AppLayout.tsx` | Ensure safe-area classes pass through to content area |

### Dashboard Fix (Priority Logic)

Change line 203 from:
```typescript
priority: stats.totalHousing > 0 ? 40 : 0
```
To:
```typescript
priority: stats.totalHousing > 0 ? 40 : 30  // Always shows, higher priority with housing
```

### Mobile Layout Fix (EggCollectionMode)

Update the outer wrapper to include full viewport handling:
```typescript
<AppLayout>
  <div className="min-h-screen-safe flex flex-col">
    <div className="flex-1 space-y-4 animate-fade-in max-w-2xl mx-auto px-4 pb-32">
      {/* ... content ... */}
    </div>
    {/* Fixed bottom button stays as-is with pb-safe */}
  </div>
</AppLayout>
```

### Add QR Button to DutyDetail

Add a QR code action in the duty header that:
- Links to `/stations` for creating new QR codes
- Or opens the GenerateQRDialog if an asset is already linked

---

## Testing After Implementation

1. Open Dashboard - verify "QR Codes & Stations" appears in Quick Actions
2. Open Egg Collection duty on mobile - verify full screen fit without overflow
3. Open any duty - verify QR code action is visible in header
4. Test on actual mobile device (Android/iOS browser)
