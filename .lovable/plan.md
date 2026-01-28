
## Plan: Add Lock Icons with Pricing Hover Pop-ups for Free Accounts

### What You'll Get
- **Lock icons** displayed next to Team, Hatchery Hub, and Commercial sections in the sidebar for free tier users
- **Hover pop-ups** showing dynamic pricing pulled from your admin panel's `upgrade_pricing` table
- Founding Members and Alpha Founding Members will NOT see lock icons (full access)

### Sections to Lock

| Section | Feature Key | Current Admin Pricing |
|---------|-------------|----------------------|
| Team (in Overview) | `team_members` | $1/mo per user or $9/yr |
| Hatchery Hub | `incubation` | $3/mo or $24/yr |
| Commercial | `sales` | $3/mo or $24/yr |

### Technical Implementation

**1. Import Dependencies**

Add to `src/components/AppSidebar.tsx`:
- Import `Lock` icon from lucide-react
- Import `useUpgradePricing` hook
- Import `HoverCard`, `HoverCardTrigger`, `HoverCardContent` from ui/hover-card
- Import `Tooltip`, `TooltipTrigger`, `TooltipContent`, `TooltipProvider` from ui/tooltip

**2. Add Feature Key Mapping**

Create a mapping of section titles to their corresponding feature keys:
```typescript
const sectionFeatureKeys: Record<string, string> = {
  'Team': 'team_members',
  'Hatchery Hub': 'incubation',
  'Commercial': 'sales',
};
```

**3. Create Lock Icon with Hover Component**

Build a small component that:
- Shows a Lock icon for free tier users
- On hover, displays a HoverCard with:
  - Feature name
  - Monthly price
  - Yearly price
  - Description (if available)
  - Link to /apply page

**4. Modify Navigation Rendering**

Update both:
- **Non-collapsible sections** (Overview → Team item): Add lock icon next to "Team" nav item
- **Collapsible sections** (Hatchery Hub, Commercial): Add lock icon next to section header

**5. Conditional Display Logic**

```typescript
const shouldShowLock = (featureKey: string): boolean => {
  // Don't show locks for founding members
  if (isAlphaFoundingMember || isFoundingMember) return false;
  // Only show for free tier
  return isFreeTier;
};
```

### UI Preview

**Sidebar Section with Lock:**
```text
┌──────────────────────────────────┐
│ HATCHERY HUB  🔒 >              │  ← Lock icon on hover shows pricing
└──────────────────────────────────┘
```

**Hover Pop-up Content:**
```text
┌────────────────────────────────────┐
│ 🔒 Incubation & Hatching          │
│                                    │
│ Track incubation batches and      │
│ hatch rates                        │
│                                    │
│ Starts at $3/mo or $24/yr         │
│                                    │
│ [Apply for Founding Tester]       │
└────────────────────────────────────┘
```

### Files to Modify

| File | Changes |
|------|---------|
| `src/components/AppSidebar.tsx` | Add lock icons, hover cards, pricing integration |

### Implementation Details

1. **Get pricing from hook**:
   ```typescript
   const { getPricing, getFeatureName } = useUpgradePricing();
   const { isFreeTier, isFoundingMember, isAlphaFoundingMember } = useSubscription();
   ```

2. **Lock icon component with HoverCard**:
   ```typescript
   const LockedFeatureIndicator = ({ featureKey }: { featureKey: string }) => {
     const pricing = getPricing(featureKey);
     const featureName = getFeatureName(featureKey);
     
     return (
       <HoverCard>
         <HoverCardTrigger asChild>
           <Lock className="h-3 w-3 text-muted-foreground cursor-help" />
         </HoverCardTrigger>
         <HoverCardContent>
           <div className="space-y-2">
             <h4 className="font-semibold">{featureName}</h4>
             <p className="text-sm text-muted-foreground">
               Starts at {pricing?.monthly} or {pricing?.yearly}
             </p>
             <Button asChild size="sm">
               <Link to="/apply">Apply for Free Access</Link>
             </Button>
           </div>
         </HoverCardContent>
       </HoverCard>
     );
   };
   ```

3. **Add to Team nav item** (non-collapsible section):
   - Check if item.title === 'Team' and shouldShowLock('team_members')
   - Render lock icon next to the Team link

4. **Add to section headers** (Hatchery Hub, Commercial):
   - Check if section has a feature key and shouldShowLock
   - Render lock icon in the collapsible trigger button

### Expected Behavior
1. **Free tier users** see lock icons on Team, Hatchery Hub, and Commercial
2. **Hovering** on lock icon shows pricing from your admin panel
3. **Founding Members** see no lock icons (full access)
4. **Pricing updates** in admin panel are reflected automatically in hover pop-ups
