-- ==============================================
-- MODULES 1-4 GAPS FIX: Audit Trail Tables and Carton Columns
-- ==============================================

-- 1. Create bird_housing_history table for tracking bird movements
CREATE TABLE public.bird_housing_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    bird_id UUID NOT NULL REFERENCES public.farm_birds(id) ON DELETE CASCADE,
    housing_id UUID NOT NULL REFERENCES public.housing(id) ON DELETE CASCADE,
    farm_id UUID NOT NULL REFERENCES public.farms(id) ON DELETE CASCADE,
    move_in_date TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    move_out_date TIMESTAMPTZ,
    moved_by_user_id UUID,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Enable RLS on bird_housing_history
ALTER TABLE public.bird_housing_history ENABLE ROW LEVEL SECURITY;

-- RLS policies for bird_housing_history
CREATE POLICY "Users can view housing history from their farms"
ON public.bird_housing_history FOR SELECT
USING (user_has_farm_access(farm_id));

CREATE POLICY "Users can create housing history for their farms"
ON public.bird_housing_history FOR INSERT
WITH CHECK (user_owns_farm(farm_id));

CREATE POLICY "Users can update housing history from their farms"
ON public.bird_housing_history FOR UPDATE
USING (user_owns_farm(farm_id));

CREATE POLICY "Users can delete housing history from their farms"
ON public.bird_housing_history FOR DELETE
USING (user_owns_farm(farm_id));

-- Index for fast lookups
CREATE INDEX idx_bird_housing_history_bird_id ON public.bird_housing_history(bird_id);
CREATE INDEX idx_bird_housing_history_housing_id ON public.bird_housing_history(housing_id);

-- 2. Create flock_members table for tracking flock membership
CREATE TABLE public.flock_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    flock_id UUID NOT NULL REFERENCES public.flocks(id) ON DELETE CASCADE,
    bird_id UUID NOT NULL REFERENCES public.farm_birds(id) ON DELETE CASCADE,
    farm_id UUID NOT NULL REFERENCES public.farms(id) ON DELETE CASCADE,
    join_date DATE NOT NULL DEFAULT CURRENT_DATE,
    leave_date DATE,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(flock_id, bird_id, join_date)
);

-- Enable RLS on flock_members
ALTER TABLE public.flock_members ENABLE ROW LEVEL SECURITY;

-- RLS policies for flock_members
CREATE POLICY "Users can view flock members from their farms"
ON public.flock_members FOR SELECT
USING (user_has_farm_access(farm_id));

CREATE POLICY "Users can create flock members for their farms"
ON public.flock_members FOR INSERT
WITH CHECK (user_owns_farm(farm_id));

CREATE POLICY "Users can update flock members from their farms"
ON public.flock_members FOR UPDATE
USING (user_owns_farm(farm_id));

CREATE POLICY "Users can delete flock members from their farms"
ON public.flock_members FOR DELETE
USING (user_owns_farm(farm_id));

-- Index for fast lookups
CREATE INDEX idx_flock_members_bird_id ON public.flock_members(bird_id);
CREATE INDEX idx_flock_members_flock_id ON public.flock_members(flock_id);

-- 3. Add missing columns to cartons table
ALTER TABLE public.cartons 
ADD COLUMN IF NOT EXISTS is_for_sale BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS is_for_incubation BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS packed_by_user_id UUID;

-- 4. Create trigger function for tracking housing changes
CREATE OR REPLACE FUNCTION public.track_bird_housing_change()
RETURNS TRIGGER AS $$
BEGIN
    -- Close previous housing history if changing housing
    IF OLD.location_id IS NOT NULL AND (NEW.location_id IS NULL OR OLD.location_id != NEW.location_id) THEN
        UPDATE public.bird_housing_history 
        SET move_out_date = CURRENT_TIMESTAMP
        WHERE bird_id = NEW.id 
        AND housing_id = OLD.location_id 
        AND move_out_date IS NULL;
    END IF;
    
    -- Create new housing history if bird has a new location
    IF NEW.location_id IS NOT NULL AND (OLD.location_id IS NULL OR OLD.location_id != NEW.location_id) THEN
        INSERT INTO public.bird_housing_history (bird_id, housing_id, farm_id, moved_by_user_id)
        VALUES (NEW.id, NEW.location_id, NEW.farm_id, auth.uid());
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Create trigger for housing changes
CREATE TRIGGER trigger_track_bird_housing_change
AFTER UPDATE OF location_id ON public.farm_birds
FOR EACH ROW
EXECUTE FUNCTION public.track_bird_housing_change();

-- 5. Create trigger function for tracking flock changes
CREATE OR REPLACE FUNCTION public.track_bird_flock_change()
RETURNS TRIGGER AS $$
BEGIN
    -- Close previous flock membership if changing flock
    IF OLD.flock_id IS NOT NULL AND (NEW.flock_id IS NULL OR OLD.flock_id != NEW.flock_id) THEN
        UPDATE public.flock_members 
        SET leave_date = CURRENT_DATE
        WHERE bird_id = NEW.id 
        AND flock_id = OLD.flock_id 
        AND leave_date IS NULL;
    END IF;
    
    -- Create new flock membership if bird joins a flock
    IF NEW.flock_id IS NOT NULL AND (OLD.flock_id IS NULL OR OLD.flock_id != NEW.flock_id) THEN
        INSERT INTO public.flock_members (flock_id, bird_id, farm_id)
        VALUES (NEW.flock_id, NEW.id, NEW.farm_id);
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Create trigger for flock changes
CREATE TRIGGER trigger_track_bird_flock_change
AFTER UPDATE OF flock_id ON public.farm_birds
FOR EACH ROW
EXECUTE FUNCTION public.track_bird_flock_change();