

## Plan: Fix Sidebar Accordion State for Existing Users

### Problem Identified
When free users sign in, all sidebar sections appear open because:

1. **Old saved state exists** - The database shows users have `sidebar_state` with multiple sections set to `true` (e.g., `{"Flock Management": true, "Farm Infrastructure": true, "Farm Duties": true, ...}`)
2. **State loaded on mount** - When the sidebar loads, it restores this old state from the database
3. **Accordion logic only runs on click** - The `toggleSection` function (which closes other sections) only runs when users click a section header, not on initial load

### Solution
Enforce accordion behavior when loading saved state from the database. If multiple sections are marked as open, keep only the first one open (or none).

### Technical Changes

**File: `src/components/AppSidebar.tsx`**

1. **Sanitize loaded sidebar state** - When loading from database, ensure at most one collapsible section is open:

```typescript
// Load sidebar state from database on mount
useEffect(() => {
  const loadSidebarState = async () => {
    if (!user?.id) return;
    
    const { data } = await supabase
      .from('profiles')
      .select('sidebar_state')
      .eq('id', user.id)
      .single();
    
    if (data?.sidebar_state && typeof data.sidebar_state === 'object') {
      const savedState = data.sidebar_state as Record<string, boolean>;
      
      // Enforce accordion behavior: only keep first open section
      const openSectionKeys = Object.entries(savedState)
        .filter(([key, value]) => value === true)
        .map(([key]) => key);
      
      // Find the first collapsible section that was open
      const collapsibleSections = navSections
        .filter(s => s.collapsible)
        .map(s => s.title);
      const firstOpenCollapsible = openSectionKeys.find(key => 
        collapsibleSections.includes(key)
      );
      
      // Create sanitized state with at most one section open
      const sanitizedState: Record<string, boolean> = {};
      collapsibleSections.forEach(title => {
        sanitizedState[title] = title === firstOpenCollapsible;
      });
      
      setOpenSections(sanitizedState);
    } else {
      // No saved state - default all sections to closed
      const defaultState: Record<string, boolean> = {};
      navSections.forEach(section => {
        if (section.collapsible) {
          defaultState[section.title] = false;
        }
      });
      setOpenSections(defaultState);
    }
    setIsLoaded(true);
  };
  
  loadSidebarState();
}, [user?.id]);
```

2. **Set explicit default state for new users** - When no sidebar state exists, initialize all collapsible sections to closed instead of relying on `?? false`.

### Expected Behavior After Fix

| Scenario | Before | After |
|----------|--------|-------|
| New user first login | Multiple sections open (undefined state) | All sections closed |
| Existing user with old state (all open) | Multiple sections open | Only first section open (or all closed) |
| User clicks section | Accordion works | Accordion works (no change) |

### Files to Modify

| File | Changes |
|------|---------|
| `src/components/AppSidebar.tsx` | Sanitize loaded sidebar state to enforce accordion behavior, add explicit default state for new users |

### Edge Cases Handled
- **New users** - Explicit default state (all closed)
- **Users with legacy state** - Sanitized to keep only first open section
- **Users who already have correct state** - No change

