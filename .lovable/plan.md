

## Plan: Rename Sidebar Labels for Egg Section

### Summary
Simple label rename in the sidebar navigation - no logic changes needed.

### Changes

**File: `src/components/AppSidebar.tsx`**

| Line | Current Value | New Value |
|------|---------------|-----------|
| 104 | `title: 'Egg Production'` | `title: 'Egg Storage'` |
| 108 | `title: 'Egg Storage'` | `title: 'Cartons'` |

### Before & After

**Before:**
```
EGG PRODUCTION  >
  Egg Storage
```

**After:**
```
EGG STORAGE  >
  Cartons
```

### Technical Details
- The icon remains unchanged (`Egg` for section, `Box` for nav item)
- The route stays the same (`/cartons`)
- No database changes required
- No other files need updates

