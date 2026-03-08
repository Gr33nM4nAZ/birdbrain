

## Desktop Navigation Redesign: Slim Icon Sidebar + Expanded Panel

### Current Problem
The sidebar uses an accordion pattern with 7 collapsible groups. Only one section can be open at a time, making it tedious to navigate between frequently used pages across different groups.

### New Design

**Default state**: A narrow icon strip (~64px wide) showing one icon per navigation group, plus Dashboard and a few top-level items. Always visible, no content hidden.

**Hover/click on a group icon**: A flyout panel appears beside the icon bar showing that group's items. Click an item to navigate. Panel closes on navigation or clicking away.

```text
┌──────┬──────────────────────────────────┐
│ Logo │  Header / NotificationBell       │
├──────┤                                  │
│ 🏠   │                                  │
│ 🐔  ←┬─────────────┐                   │
│ 🏗️   │ Birds       │  Main Content     │
│ 🥚   │ Breeds      │                   │
│ ✅   │ Flocks      │                   │
│ 🔥   │ Story Bldr  │                   │
│ 💰   └─────────────┘                   │
│      │                                  │
│ ──── │                                  │
│ ⚙️   │                                  │
│ 🚪   │                                  │
└──────┴──────────────────────────────────┘
```

### Implementation Details

**File: `src/components/AppSidebar.tsx`** — Major rewrite:

1. **Replace the full-width sidebar with an icon rail**: A fixed `w-16` column with vertically stacked icon buttons, one per nav group plus Dashboard at top.

2. **Flyout panel on hover/click**: Use Radix `HoverCard` or a custom Popover positioned to the right of each icon. The panel shows the group title and its nav items as a vertical list. Active route highlighted.

3. **Direct-link items**: Dashboard, Account, and Team get their own top-level icon (no flyout needed — they navigate directly).

4. **Footer icons**: Settings gear, theme toggle, sign-out — stay at the bottom as icon buttons.

5. **Farm selector**: Compact dropdown triggered by clicking the farm name/icon at the top of the rail.

6. **Locked sections**: Still show the lock icon on hover card content for free-tier users.

7. **Tooltips**: Each icon gets a tooltip (via Radix Tooltip) showing the group name when not expanded.

**File: `src/components/AppLayout.tsx`** — Minor update:
- Remove `SidebarProvider` wrapper for desktop (no longer needed since we're not using the shadcn Sidebar component).
- The icon rail is a simple fixed-position `div`, and the main content takes the remaining width with `ml-16`.

### Visual Behavior
- **Hover**: Icon gets highlighted bg, flyout panel slides in from left after 150ms delay
- **Active group**: The icon for the group containing the active route gets a colored left border accent
- **Click an item**: Navigate + close flyout
- **Click outside flyout**: Close it
- **Mobile**: No change — continues using BottomNav + MoreSheet

### Files Changed
- `src/components/AppSidebar.tsx` — Rewrite to icon rail + flyout panels
- `src/components/AppLayout.tsx` — Simplify desktop layout (remove SidebarProvider, use flex with fixed-width rail)

