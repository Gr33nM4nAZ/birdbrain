
# Plan: Fix Mobile "Zoomed In" Layout on Egg Collection Page

## Root Cause Analysis

After deep investigation, the "zoomed in" appearance is caused by:

1. **Missing `overflow-x: hidden`** - No element prevents horizontal scroll when content momentarily overflows
2. **Double padding** - AppLayout adds `p-4` AND EggCollectionMode adds `px-4` = 32px each side
3. **Fixed bottom button spans full viewport** - Uses `left-0 right-0` which ignores content area constraints
4. **No explicit width control** - Nothing prevents flex children from expanding beyond viewport

---

## Solution

### Change 1: Add `overflow-x-hidden` to AppLayout

Prevent ANY horizontal scroll on the main content area.

**File: `src/components/AppLayout.tsx`**

```typescript
// Line 19 - Add overflow-x-hidden to main
<main className="flex-1 p-4 sm:p-6 bg-background min-h-screen-safe overflow-x-hidden">
```

### Change 2: Remove duplicate padding from EggCollectionMode

Since AppLayout already provides `p-4`, EggCollectionMode shouldn't add MORE horizontal padding.

**File: `src/components/duties/EggCollectionMode.tsx`**

```typescript
// Line 857 - Remove px-4 (AppLayout already has padding)
<div className="min-h-screen-safe space-y-4 animate-fade-in max-w-2xl mx-auto pb-32">
```

### Change 3: Make fixed bottom button respect content width

The fixed button currently uses `left-0 right-0` which spans the full viewport. On mobile with sidebar, this causes mismatch.

**File: `src/components/duties/EggCollectionMode.tsx`**

```typescript
// Line 1450 - Add w-full and max-w constraint properly
<div className="fixed bottom-0 inset-x-0 p-4 pb-safe bg-background/95 backdrop-blur border-t z-50">
  <div className="max-w-2xl mx-auto px-4">
    {/* Button content */}
  </div>
</div>
```

The `inset-x-0` is same as `left-0 right-0` but more explicit. The inner container with `px-4` ensures button aligns with page content.

### Change 4: Add explicit width control to SidebarInset

Prevent the sidebar content area from ever causing overflow.

**File: `src/components/AppLayout.tsx`**

```typescript
// Line 14 - Add overflow-hidden and w-full to SidebarInset
<SidebarInset className="flex-1 overflow-hidden w-full">
```

---

## Files to Modify

| File | Change |
|------|--------|
| `src/components/AppLayout.tsx` | Add `overflow-x-hidden` to main, `overflow-hidden w-full` to SidebarInset |
| `src/components/duties/EggCollectionMode.tsx` | Remove `px-4` from main container, add `px-4` inside fixed bottom wrapper |

---

## Why This Fixes It

- **`overflow-x-hidden`** on AppLayout main = Content CAN'T cause horizontal scroll
- **Removing duplicate `px-4`** = Single source of horizontal padding (AppLayout's `p-4`)
- **Fixed button with inner padding** = Button width matches content, not viewport
- **`w-full` on SidebarInset** = Explicit width prevents flex expansion bugs

---

## Visual Result

Before: Content + fixed button = wider than viewport → browser shows "zoomed" view

After: Everything constrained to viewport width → proper mobile fit with both margins visible
