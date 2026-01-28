-- Create AFTER INSERT trigger for duty_instances that are inserted as completed
-- This handles QR scan auto-created duties that bypass the UPDATE trigger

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
            NULL; -- Same day, no streak change
        ELSIF last_date = CURRENT_DATE - INTERVAL '1 day' THEN
            current_streak := current_streak + 1;
        ELSE
            current_streak := 1; -- Streak broken, start fresh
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

-- Create the trigger
CREATE TRIGGER on_duty_instance_insert_completed
    AFTER INSERT ON public.duty_instances
    FOR EACH ROW 
    WHEN (NEW.status = 'completed')
    EXECUTE FUNCTION public.handle_duty_insert_completed();