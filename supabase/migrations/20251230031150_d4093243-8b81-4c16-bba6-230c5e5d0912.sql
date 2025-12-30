-- Add gamification columns to profiles table for duty streak tracking
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS duty_streak_current INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS duty_streak_best INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS duty_streak_last_date DATE,
ADD COLUMN IF NOT EXISTS total_duty_points INTEGER DEFAULT 0;

-- Create function to update user streak when completing a duty
CREATE OR REPLACE FUNCTION public.update_duty_streak()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    last_date DATE;
    current_streak INTEGER;
    best_streak INTEGER;
BEGIN
    -- Only process completed duties
    IF NEW.status = 'completed' AND (OLD.status IS NULL OR OLD.status != 'completed') THEN
        -- Get user's current streak info
        SELECT duty_streak_current, duty_streak_best, duty_streak_last_date 
        INTO current_streak, best_streak, last_date
        FROM public.profiles 
        WHERE id = COALESCE(NEW.completed_by_user_id, auth.uid());
        
        -- Initialize if null
        current_streak := COALESCE(current_streak, 0);
        best_streak := COALESCE(best_streak, 0);
        
        -- Check if this extends the streak (same day or next day)
        IF last_date IS NULL OR last_date = CURRENT_DATE THEN
            -- Same day, just update last_date
            NULL;
        ELSIF last_date = CURRENT_DATE - INTERVAL '1 day' THEN
            -- Next day, increment streak
            current_streak := current_streak + 1;
        ELSE
            -- Streak broken, reset to 1
            current_streak := 1;
        END IF;
        
        -- Update best streak if current is higher
        IF current_streak > best_streak THEN
            best_streak := current_streak;
        END IF;
        
        -- Update profile
        UPDATE public.profiles 
        SET 
            duty_streak_current = current_streak,
            duty_streak_best = best_streak,
            duty_streak_last_date = CURRENT_DATE,
            total_duty_points = COALESCE(total_duty_points, 0) + COALESCE(
                (SELECT point_value FROM public.farm_duties WHERE id = NEW.duty_id), 
                1
            )
        WHERE id = COALESCE(NEW.completed_by_user_id, auth.uid());
    END IF;
    
    RETURN NEW;
END;
$$;

-- Create trigger for streak updates
DROP TRIGGER IF EXISTS on_duty_completed_update_streak ON public.duty_instances;
CREATE TRIGGER on_duty_completed_update_streak
    AFTER UPDATE ON public.duty_instances
    FOR EACH ROW
    EXECUTE FUNCTION public.update_duty_streak();