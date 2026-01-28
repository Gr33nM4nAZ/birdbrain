

## Plan: Fix Free User Access to Gated Features + Missing Pages

### Issues to Fix

| Issue | Current Behavior | Expected Behavior |
|-------|------------------|-------------------|
| 1. Expenses page not gated | Free users can log expenses | Show `LockedFeaturePage` for free tier users |
| 2. Sales page not gated | Free users can log sales | Show `LockedFeaturePage` for free tier users |
| 3. Presales page not gated | Free users can access presales | Show `LockedFeaturePage` for free tier users |
| 4. Story Builder blank page | Route `/share-templates` doesn't exist | Create placeholder page or show "Coming Soon" |
| 5. Apply page "reason" field | Shows "Why do you want to be a Founding Member?" | Remove this field entirely |

---

### Solution Overview

**1-3. Gate Commercial Pages (Expenses, Sales, Presales)**

Add subscription checks at the top of each page to display a `LockedFeaturePage` when the user is on the free tier and not a Founding Member.

Pattern to follow (from existing gated pages like `Incubators.tsx`):

```typescript
import { useSubscription } from '@/hooks/useSubscription';
import { LockedFeaturePage } from '@/components/UpgradeDialog';

export default function Expenses() {
  const { isFreeTier, isFoundingMember, isAlphaFoundingMember } = useSubscription();
  
  // Gate for free tier users
  if (isFreeTier && !isFoundingMember && !isAlphaFoundingMember) {
    return (
      <AppLayout>
        <LockedFeaturePage
          featureName="Expenses"
          featureDescription="Track and manage farm expenses. This feature is available on paid plans."
        />
      </AppLayout>
    );
  }
  
  // ... rest of page
}
```

**4. Create Story Builder Placeholder Page**

Create a new page `src/pages/ShareTemplates.tsx` that shows a "Coming Soon" message with the Mad-Lib social sharing concept.

Add route in `App.tsx`:
```typescript
import ShareTemplates from "./pages/ShareTemplates";
// ...
<Route path="/share-templates" element={<ProtectedRoute><ShareTemplates /></ProtectedRoute>} />
```

**5. Remove "Reason" Field from Apply Page**

Remove the "Why do you want to be a Founding Member?" textarea and the `reason` field from form state.

---

### Detailed File Changes

#### File: `src/pages/Expenses.tsx`
- Add `useSubscription` hook import
- Add `LockedFeaturePage` import
- Add gating logic after hooks, before the main return

#### File: `src/pages/Sales.tsx`
- Add `useSubscription` hook import
- Add `LockedFeaturePage` import
- Add gating logic after hooks, before the main return

#### File: `src/pages/Presales.tsx`
- Add `useSubscription` hook import
- Add `LockedFeaturePage` import
- Add gating logic after hooks, before the main return

#### File: `src/pages/ShareTemplates.tsx` (NEW)
- Create placeholder page with:
  - AppLayout wrapper
  - "Story Builder" heading
  - "Coming Soon" badge
  - Description of the Mad-Lib social sharing feature
  - Illustration or icon

#### File: `src/App.tsx`
- Import `ShareTemplates` component
- Add protected route for `/share-templates`

#### File: `src/pages/Apply.tsx`
- Remove `reason` from form state initialization
- Remove the "Why do you want to be a Founding Member?" textarea field
- Keep `reason` in the insert payload as `null` (database column may still expect it)

---

### Expected Behavior After Fix

| Page | Free User | Founding Member |
|------|-----------|-----------------|
| `/expenses` | Locked overlay | Full access |
| `/sales` | Locked overlay | Full access |
| `/presales` | Locked overlay | Full access |
| `/share-templates` | Coming Soon page | Coming Soon page |
| `/apply` | No "reason" field | No "reason" field |

