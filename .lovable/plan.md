

## Plan: Fix Duplicate Duty Creation Error

### Problem Analysis

The error `duplicate key value violates unique constraint "farm_duties_farm_id_custom_name_key"` occurs because:

1. **Database Constraint**: The `farm_duties` table has a unique index on `(farm_id, custom_name)` - each farm can only have ONE duty per name.

2. **Code Logic Mismatch**: The current code (line 190) looks for existing duties by `template_id`:
   ```typescript
   const existingDuty = farmDuties.find(d => d.template_id === selectedTemplate.id);
   ```
   But the database constraint is on `custom_name`, not `template_id`.

3. **Scenario That Fails**: 
   - User clicks "Schedule" on a template
   - A `farm_duty` with that name already exists (maybe from a previous session, or the state is stale)
   - The code doesn't find it by `template_id` (if template_id differs or is null)
   - Tries to INSERT a new row with the same `custom_name` causing the constraint violation

### Solution

Change the lookup to check by `custom_name` OR use an `upsert` pattern.

**Option A (Recommended):** Check by `custom_name` in addition to `template_id`

```typescript
// Find by template_id OR by matching custom_name
const existingDuty = farmDuties.find(
  d => d.template_id === selectedTemplate.id || 
       d.custom_name === selectedTemplate.template_name
);
```

**Option B:** Use Supabase upsert with the unique constraint

```typescript
const { data: newDuty, error: dutyError } = await supabase
  .from('farm_duties')
  .upsert({
    farm_id: currentFarm.id,
    template_id: selectedTemplate.id,
    custom_name: selectedTemplate.template_name,
    // ...other fields
  }, { 
    onConflict: 'farm_id,custom_name',
    ignoreDuplicates: false  // Updates existing row
  })
  .select()
  .single();
```

### Implementation

| File | Change |
|------|--------|
| `src/pages/DutyTemplates.tsx` | Update line 190 to check by both `template_id` AND `custom_name` |

### Code Change

```typescript
// Line 190 - Before:
const existingDuty = farmDuties.find(d => d.template_id === selectedTemplate.id);

// After:
const existingDuty = farmDuties.find(
  d => d.template_id === selectedTemplate.id || 
       d.custom_name === selectedTemplate.template_name
);
```

This ensures we find the existing duty whether it was created from this template OR if there's already a duty with the same name (preventing the constraint violation).

### Why This Is Safe

- Free users CAN create duties - this fix ensures they can schedule from templates without errors
- The unique constraint protects data integrity (no duplicate duty names per farm)
- This fix aligns the code logic with the database constraint

### Testing

1. Go to `/duty-templates`
2. Try to schedule any template that already exists as a farm duty
3. Should succeed without the duplicate key error
4. Schedule a new template - should create a new farm_duty and instance

