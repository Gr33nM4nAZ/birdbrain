

## Plan: Add "Set as Default Farm" Feature

### What You'll Get
- A "Set as Default" button on each farm card on the Farms page
- A star icon indicator showing which farm is your default
- On login/refresh, the app will automatically select your **default farm** (not just the last one used)
- If no default is set, it falls back to the last selected farm

### Technical Implementation

**1. Database Migration - Add default_farm_id to profiles**

```sql
ALTER TABLE public.profiles
ADD COLUMN default_farm_id UUID REFERENCES public.farms(id) ON DELETE SET NULL;
```

**2. Update `src/hooks/useFarm.tsx`**

Modify the farm initialization logic to:
- Fetch the user's `default_farm_id` from their profile
- Priority order: **Default Farm** → localStorage saved → first farm in list

```text
Current flow:
1. Check localStorage for saved farm
2. Fall back to first farm

New flow:
1. Check profile.default_farm_id
2. Fall back to localStorage saved farm
3. Fall back to first farm
```

**3. Add `setDefaultFarm` function to useFarm hook**

- Add a new function `setDefaultFarm(farmId)` that updates the user's profile
- Expose this in the context so any component can use it

**4. Update `src/pages/Farms.tsx`**

Add to each farm card:
- A "Set as Default" button (star icon)
- Visual indicator (filled star) if it's the current default
- Toast confirmation when default is changed

### Files to Modify

| File | Changes |
|------|---------|
| Database Migration | Add `default_farm_id` column to `profiles` |
| `src/hooks/useFarm.tsx` | Add `defaultFarmId` state, `setDefaultFarm` function, update init logic |
| `src/pages/Farms.tsx` | Add star button to each card, show default indicator |

### UI Preview

Each farm card will show:
```text
┌──────────────────────────────────┐
│  Farm Name                    ★ ⚙ │  ← Star shows default
│  Location                         │
│  ─────────────────────────────── │
│  Description...                   │
│  🕐 Eastern (ET)                  │
│  ┌──────────────┐ ┌────────────┐ │
│  │ Select Farm  │ │ Set Default│ │
│  └──────────────┘ └────────────┘ │
└──────────────────────────────────┘
```

### Expected Behavior
1. Go to Farms page
2. Click "Set as Default" on your preferred farm
3. Refresh or log out/in
4. App automatically opens to your default farm

