

## Plan: Fix QR Scan Auto-Create Duty Points and Stats

### Problem Identified
When a QR code is scanned and **no existing duty is found**, the system auto-creates a new duty instance with `status='completed'` directly via INSERT. The database triggers that update user points and streaks are AFTER UPDATE triggers, so they don't fire for new INSERTs.

**Result**: Duties completed via QR scan auto-create don't award points or update streaks.

### Solution
Add an AFTER INSERT trigger to handle duties that are created with `status='completed'`. This ensures both paths (existing duty UPDATE and new duty INSERT) properly update user stats.

### Technical Implementation

**1. Create AFTER INSERT trigger for duty_instances**

Add a new trigger that fires when a duty is inserted with `status='completed'`:

```text
CREATE OR REPLACE FUNCTION public.handle_duty_insert_completed()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
    duty_points INTEGER;
    last_date DATE;
    current_streak INTEGER;
    best_streak INTEGER;
BEGIN
    -- Only process if inserted with completed status
    IF NEW.status = 'completed' AND NEW.completed_by_user_id IS NOT NULL THEN
        -- Get point value from duty
        SELECT point_value INTO duty_points 
        FROM public.farm_duties 
        WHERE id = NEW.duty_id;
        
        duty_points := COALESCE(duty_points, 1);
        
        -- Get user's current streak info
        SELECT duty_streak_current, duty_streak_best, duty_streak_last_date 
        INTO current_streak, best_streak, last_date
        FROM public.profiles 
        WHERE id = NEW.completed_by_user_id;
        
        -- Initialize if null
        current_streak := COALESCE(current_streak, 0);
        best_streak := COALESCE(best_streak, 0);
        
        -- Check if this extends the streak
        IF last_date IS NULL OR last_date = CURRENT_DATE THEN
            NULL; -- Same day
        ELSIF last_date = CURRENT_DATE - INTERVAL '1 day' THEN
            current_streak := current_streak + 1;
        ELSE
            current_streak := 1; -- Streak broken
        END IF;
        
        -- Update best streak if needed
        IF current_streak > best_streak THEN
            best_streak := current_streak;
        END IF;
        
        -- Update profile with points and streak
        UPDATE public.profiles 
        SET 
            duty_streak_current = current_streak,
            duty_streak_best = best_streak,
            duty_streak_last_date = CURRENT_DATE,
            total_duty_points = COALESCE(total_duty_points, 0) + duty_points
        WHERE id = NEW.completed_by_user_id;
        
        -- Insert completion log with points
        INSERT INTO public.duty_completion_logs (
            farm_id, instance_id, user_id, action, points_earned
        ) VALUES (
            NEW.farm_id, NEW.id, NEW.completed_by_user_id, 
            'completed', duty_points
        );
    END IF;
    
    RETURN NEW;
END;
$$;

CREATE TRIGGER on_duty_instance_insert_completed
    AFTER INSERT ON public.duty_instances
    FOR EACH ROW 
    WHEN (NEW.status = 'completed')
    EXECUTE FUNCTION public.handle_duty_insert_completed();
```

**2. Update ScanHandler.tsx**

Remove the duplicate manual log insert since the trigger now handles it:

```text
File: src/pages/ScanHandler.tsx
- Remove lines 309-315 (manual duty_completion_logs insert for auto-created duties)
- The trigger will now handle logging automatically
```

### Files to Modify

| File | Change |
|------|--------|
| Database Migration | Add `handle_duty_insert_completed()` function and trigger |
| `src/pages/ScanHandler.tsx` | Remove redundant manual log insert (lines 307-316) |

### Verification Steps
After implementation:
1. Scan a QR code for a station with no pending duty
2. Confirm the auto-created duty appears in the completion logs with correct points
3. Verify the user's `total_duty_points` increases
4. Check that the streak is updated if applicable
5. Confirm the "My Duties" page shows updated stats

### Backward Compatibility
- Existing triggers remain unchanged
- New trigger only fires on INSERT with status='completed'
- No impact on normal duty workflow (UPDATE-based completion)

