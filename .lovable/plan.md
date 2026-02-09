

# Plan: Mobile-First Bottom Navigation with Quick-Launch Dashboard

## Why This Change?

Right now, BirdBrain uses a desktop sidebar for ALL navigation. When you're in the coop on your phone, this means:
- The sidebar covers the whole screen when open
- You need to open the sidebar, find the right section, expand it, then tap the page
- Egg collection is buried 3-4 taps deep
- The sidebar has 20+ items across 7 collapsible sections -- overwhelming on a small screen

## What Changes

| Current | After |
|---------|-------|
| Sidebar always visible on desktop, hamburger on mobile | Sidebar on desktop, bottom tab bar on mobile |
| 3-4 taps to reach egg collection | 1 tap from bottom bar or dashboard card |
| All 20+ pages equally weighted in sidebar | 5 most-used actions in bottom bar, rest in "More" |
| Dashboard quick actions are small text buttons | Large, thumb-friendly tap cards with icons |

## The New Mobile Experience

### Bottom Tab Bar (phone only)
A fixed bar at the bottom of the screen with 5 tabs:

```text
+----------+----------+----------+----------+----------+
|   Home   |  Duties  |   Eggs   |  Flock   |   More   |
|    🏠    |    ✅    |    🥚    |    🐔    |    ☰    |
+----------+----------+----------+----------+----------+
```

- **Home** = Dashboard
- **Duties** = My Duties list
- **Eggs** = Cartons page (where egg collection starts)
- **Flock** = Birds list
- **More** = Opens a bottom sheet with all other navigation (Housing, Hatchery, Expenses, Settings, etc.)

Desktop keeps the sidebar exactly as-is -- no changes there.

### Dashboard Quick-Launch Cards (replaces small text buttons)
The current "Quick Actions" section at the bottom of the dashboard is small text buttons. These become large, colorful tap targets:

```text
+------------------+------------------+
|   🥚 Collect     |   ✅ Today's     |
|     Eggs         |     Duties       |
|  [carton count]  |  [3 pending]     |
+------------------+------------------+
|   🐔 Add Bird    |   🔥 Hatchery   |
|                  |  [2 batches]     |
+------------------+------------------+
```

Each card shows a live count/status so you know at a glance what needs attention.

## Technical Implementation

### 1. Create Bottom Navigation Component
**New file:** `src/components/BottomNav.tsx`

- Uses `useIsMobile()` hook to only render on phones
- Fixed at bottom of screen (`fixed bottom-0 inset-x-0`)
- 5 tabs with icons and labels
- Active tab highlighted with primary color
- "More" tab opens a drawer/sheet with grouped navigation links
- Safe area padding for notched phones (`pb-safe`)

### 2. Update AppLayout for Mobile
**File:** `src/components/AppLayout.tsx`

- On mobile: hide the sidebar entirely, show bottom nav instead
- Add bottom padding to content area so it doesn't hide behind the bottom bar
- Keep the top header bar but replace sidebar trigger with farm name/logo on mobile

```text
MOBILE LAYOUT:
+-----------------------------------+
| [Logo]  Farm Name    [🔔]        |  <- Simplified header
|-----------------------------------|
|                                   |
|         Page Content              |
|         (with bottom padding)     |
|                                   |
+-----------------------------------+
| Home | Duties | Eggs | Flock | ⋯ |  <- Bottom nav
+-----------------------------------+

DESKTOP LAYOUT (unchanged):
+--------+-----------------------------------+
|        | [≡]              [🔔]            |
| Side   |-----------------------------------|
| bar    |                                   |
|        |         Page Content              |
|        |                                   |
+--------+-----------------------------------+
```

### 3. "More" Bottom Sheet
**New file:** `src/components/MoreSheet.tsx`

When tapping "More" in the bottom nav, a sheet slides up showing grouped links:
- Farm Infrastructure (Housing, Nesting Boxes, Feed & Water)
- Hatchery (Incubators, Batches, Brooders, Nursery)
- Commercial (Expenses, Sales, Presales)
- Settings (Account, Team, Manage Farms)

Each group is a simple list with icons -- no collapsibles, just direct links.

### 4. Upgrade Dashboard Quick Actions
**File:** `src/pages/Dashboard.tsx`

Replace the current text-button quick actions with large card tiles:
- 2-column grid of colorful cards
- Each card has: icon, label, live stat (e.g., "3 pending duties")
- Cards are big enough for wet/gloved thumbs
- "Collect Eggs" card links directly to `/cartons`
- "Today's Duties" card links to `/duties` with pending count badge

### 5. Add Safe Area CSS
**File:** `src/index.css`

Add viewport meta tag support for safe areas on notched phones:
```css
.pb-safe {
  padding-bottom: env(safe-area-inset-bottom, 0px);
}
.min-h-screen-safe {
  min-height: calc(100vh - env(safe-area-inset-bottom, 0px));
}
```

## Files to Create/Modify

| File | Action | Purpose |
|------|--------|---------|
| `src/components/BottomNav.tsx` | Create | Bottom tab bar component |
| `src/components/MoreSheet.tsx` | Create | "More" navigation sheet |
| `src/components/AppLayout.tsx` | Modify | Conditionally show sidebar vs bottom nav |
| `src/pages/Dashboard.tsx` | Modify | Upgrade quick actions to large tap cards |
| `src/index.css` | Modify | Safe area utilities |
| `index.html` | Modify | Add viewport-fit=cover meta tag |

## What Stays the Same

- Desktop sidebar -- completely unchanged
- All existing pages and routes
- The egg collection UI itself (EggCollectionMode)
- Voice commands, QR scanning, all duty logic

