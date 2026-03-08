

## Fix Bulk Add Button Visibility on Mobile

**Problem**: On mobile, the Birds page header has "Add Bird" and "Bulk Add" buttons side-by-side. The "Bulk Add" outline button gets pushed out of view or wraps awkwardly on narrow screens.

**Solution**: Combine both actions into a single dropdown menu on mobile, keeping both buttons visible on desktop.

**Changes to `src/pages/Birds.tsx`**:
- On **desktop** (`hidden sm:flex`): Keep both buttons side-by-side as-is
- On **mobile** (`sm:hidden`): Show a single `DropdownMenu` button labeled "Add Bird" with two menu items:
  - "Add Single Bird" → `/birds/new`
  - "Bulk Add Birds" → `/birds/bulk-add`

This keeps the UI clean on mobile while making both options easily discoverable.

