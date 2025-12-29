-- ============================================
-- MODULE 3: INCUBATION & HATCHING SYSTEM
-- ============================================

-- 1. INCUBATORS TABLE
-- Physical incubator assets for egg incubation
CREATE TABLE public.incubators (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    farm_id UUID NOT NULL REFERENCES public.farms(id) ON DELETE CASCADE,
    created_by_user_id UUID NOT NULL REFERENCES auth.users(id),
    name VARCHAR(100) NOT NULL,
    model VARCHAR(100),
    capacity_eggs INTEGER NOT NULL,
    avg_hatch_rate_percent NUMERIC(5,2),
    last_sanitized_date DATE,
    location_description TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (farm_id, name)
);

-- 2. BROODERS TABLE
-- Post-hatch housing for chicks before they join flocks
CREATE TABLE public.brooders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    farm_id UUID NOT NULL REFERENCES public.farms(id) ON DELETE CASCADE,
    created_by_user_id UUID NOT NULL REFERENCES auth.users(id),
    name VARCHAR(100) NOT NULL,
    capacity_chicks INTEGER NOT NULL,
    location_description TEXT,
    is_occupied BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (farm_id, name)
);

-- 3. INCUBATION BATCHES TABLE
-- Tracks a group of eggs through incubation
CREATE TABLE public.incubation_batches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    farm_id UUID NOT NULL REFERENCES public.farms(id) ON DELETE CASCADE,
    incubator_id UUID NOT NULL REFERENCES public.incubators(id) ON DELETE RESTRICT,
    created_by_user_id UUID NOT NULL REFERENCES auth.users(id),
    batch_name VARCHAR(100) NOT NULL,
    species_group VARCHAR(50) NOT NULL,
    start_date DATE NOT NULL,
    expected_hatch_date DATE NOT NULL,
    incubation_period_days INTEGER NOT NULL,
    source_carton_id UUID REFERENCES public.cartons(id) ON DELETE SET NULL,
    total_eggs_set INTEGER NOT NULL,
    total_hatched INTEGER DEFAULT 0,
    status VARCHAR(50) NOT NULL DEFAULT 'set',
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (farm_id, batch_name)
);

COMMENT ON COLUMN public.incubation_batches.status IS 'Status values: set, incubating, candling, lockdown, hatching, completed, failed';

-- 4. INCUBATION BATCH EGGS TABLE
-- Individual egg tracking within a batch (links to existing eggs table)
CREATE TABLE public.incubation_batch_eggs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    batch_id UUID NOT NULL REFERENCES public.incubation_batches(id) ON DELETE CASCADE,
    farm_id UUID NOT NULL REFERENCES public.farms(id) ON DELETE CASCADE,
    egg_id UUID REFERENCES public.eggs(id) ON DELETE SET NULL,
    farm_breed_id UUID NOT NULL REFERENCES public.farm_breeds(id) ON DELETE RESTRICT,
    parent_bird_id UUID REFERENCES public.farm_birds(id) ON DELETE SET NULL,
    candling_status VARCHAR(50) NOT NULL DEFAULT 'set',
    hatch_date DATE,
    hatch_result VARCHAR(50),
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

COMMENT ON COLUMN public.incubation_batch_eggs.candling_status IS 'Status values: set, clear, dead, viable, pipped, hatched, failed';
COMMENT ON COLUMN public.incubation_batch_eggs.hatch_result IS 'Result values: healthy, weak, assisted, deceased';

-- 5. BROODER BATCHES TABLE
-- Groups chicks from a hatch in a brooder
CREATE TABLE public.brooder_batches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    farm_id UUID NOT NULL REFERENCES public.farms(id) ON DELETE CASCADE,
    brooder_id UUID NOT NULL REFERENCES public.brooders(id) ON DELETE RESTRICT,
    incubation_batch_id UUID REFERENCES public.incubation_batches(id) ON DELETE SET NULL,
    created_by_user_id UUID NOT NULL REFERENCES auth.users(id),
    start_date DATE NOT NULL,
    expected_flock_date DATE,
    total_chicks_in INTEGER NOT NULL,
    total_chicks_out INTEGER DEFAULT 0,
    status VARCHAR(50) NOT NULL DEFAULT 'active',
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

COMMENT ON COLUMN public.brooder_batches.status IS 'Status values: active, completed, archived';

-- 6. BROODER CHICKS TABLE
-- Temporary chick records before they become full farm_birds
CREATE TABLE public.brooder_chicks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    brooder_batch_id UUID NOT NULL REFERENCES public.brooder_batches(id) ON DELETE CASCADE,
    farm_id UUID NOT NULL REFERENCES public.farms(id) ON DELETE CASCADE,
    farm_breed_id UUID NOT NULL REFERENCES public.farm_breeds(id) ON DELETE RESTRICT,
    hatch_date DATE NOT NULL,
    sex VARCHAR(20) NOT NULL DEFAULT 'unknown',
    status VARCHAR(50) NOT NULL DEFAULT 'chick',
    moved_to_flock_date DATE,
    final_bird_id UUID REFERENCES public.farm_birds(id) ON DELETE SET NULL,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

COMMENT ON COLUMN public.brooder_chicks.sex IS 'Sex values: unknown, male, female';
COMMENT ON COLUMN public.brooder_chicks.status IS 'Status values: chick, pullet, cockerel, moved_to_flock, deceased';

-- ============================================
-- ENABLE ROW LEVEL SECURITY
-- ============================================

ALTER TABLE public.incubators ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brooders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.incubation_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.incubation_batch_eggs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brooder_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brooder_chicks ENABLE ROW LEVEL SECURITY;

-- ============================================
-- RLS POLICIES: INCUBATORS
-- ============================================

CREATE POLICY "Users can view incubators from their farms"
ON public.incubators FOR SELECT
USING (public.user_has_farm_access(farm_id));

CREATE POLICY "Users can create incubators for their farms"
ON public.incubators FOR INSERT
WITH CHECK (public.user_owns_farm(farm_id));

CREATE POLICY "Users can update incubators from their farms"
ON public.incubators FOR UPDATE
USING (public.user_owns_farm(farm_id));

CREATE POLICY "Users can delete incubators from their farms"
ON public.incubators FOR DELETE
USING (public.user_owns_farm(farm_id));

-- ============================================
-- RLS POLICIES: BROODERS
-- ============================================

CREATE POLICY "Users can view brooders from their farms"
ON public.brooders FOR SELECT
USING (public.user_has_farm_access(farm_id));

CREATE POLICY "Users can create brooders for their farms"
ON public.brooders FOR INSERT
WITH CHECK (public.user_owns_farm(farm_id));

CREATE POLICY "Users can update brooders from their farms"
ON public.brooders FOR UPDATE
USING (public.user_owns_farm(farm_id));

CREATE POLICY "Users can delete brooders from their farms"
ON public.brooders FOR DELETE
USING (public.user_owns_farm(farm_id));

-- ============================================
-- RLS POLICIES: INCUBATION BATCHES
-- ============================================

CREATE POLICY "Users can view incubation batches from their farms"
ON public.incubation_batches FOR SELECT
USING (public.user_has_farm_access(farm_id));

CREATE POLICY "Users can create incubation batches for their farms"
ON public.incubation_batches FOR INSERT
WITH CHECK (public.user_owns_farm(farm_id));

CREATE POLICY "Users can update incubation batches from their farms"
ON public.incubation_batches FOR UPDATE
USING (public.user_owns_farm(farm_id));

CREATE POLICY "Users can delete incubation batches from their farms"
ON public.incubation_batches FOR DELETE
USING (public.user_owns_farm(farm_id));

-- ============================================
-- RLS POLICIES: INCUBATION BATCH EGGS
-- ============================================

CREATE POLICY "Users can view batch eggs from their farms"
ON public.incubation_batch_eggs FOR SELECT
USING (public.user_has_farm_access(farm_id));

CREATE POLICY "Users can create batch eggs for their farms"
ON public.incubation_batch_eggs FOR INSERT
WITH CHECK (public.user_owns_farm(farm_id));

CREATE POLICY "Users can update batch eggs from their farms"
ON public.incubation_batch_eggs FOR UPDATE
USING (public.user_owns_farm(farm_id));

CREATE POLICY "Users can delete batch eggs from their farms"
ON public.incubation_batch_eggs FOR DELETE
USING (public.user_owns_farm(farm_id));

-- ============================================
-- RLS POLICIES: BROODER BATCHES
-- ============================================

CREATE POLICY "Users can view brooder batches from their farms"
ON public.brooder_batches FOR SELECT
USING (public.user_has_farm_access(farm_id));

CREATE POLICY "Users can create brooder batches for their farms"
ON public.brooder_batches FOR INSERT
WITH CHECK (public.user_owns_farm(farm_id));

CREATE POLICY "Users can update brooder batches from their farms"
ON public.brooder_batches FOR UPDATE
USING (public.user_owns_farm(farm_id));

CREATE POLICY "Users can delete brooder batches from their farms"
ON public.brooder_batches FOR DELETE
USING (public.user_owns_farm(farm_id));

-- ============================================
-- RLS POLICIES: BROODER CHICKS
-- ============================================

CREATE POLICY "Users can view brooder chicks from their farms"
ON public.brooder_chicks FOR SELECT
USING (public.user_has_farm_access(farm_id));

CREATE POLICY "Users can create brooder chicks for their farms"
ON public.brooder_chicks FOR INSERT
WITH CHECK (public.user_owns_farm(farm_id));

CREATE POLICY "Users can update brooder chicks from their farms"
ON public.brooder_chicks FOR UPDATE
USING (public.user_owns_farm(farm_id));

CREATE POLICY "Users can delete brooder chicks from their farms"
ON public.brooder_chicks FOR DELETE
USING (public.user_owns_farm(farm_id));

-- ============================================
-- TRIGGERS: AUTO-UPDATE updated_at
-- ============================================

CREATE TRIGGER update_incubators_updated_at
BEFORE UPDATE ON public.incubators
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_brooders_updated_at
BEFORE UPDATE ON public.brooders
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_incubation_batches_updated_at
BEFORE UPDATE ON public.incubation_batches
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_incubation_batch_eggs_updated_at
BEFORE UPDATE ON public.incubation_batch_eggs
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_brooder_batches_updated_at
BEFORE UPDATE ON public.brooder_batches
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_brooder_chicks_updated_at
BEFORE UPDATE ON public.brooder_chicks
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================
-- TRIGGER: Mark eggs as for incubation when added to batch
-- ============================================

CREATE OR REPLACE FUNCTION public.mark_egg_for_incubation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
    IF NEW.egg_id IS NOT NULL THEN
        UPDATE public.eggs 
        SET is_for_incubation = TRUE, status = 'in_incubator'
        WHERE id = NEW.egg_id;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER mark_egg_for_incubation_trigger
AFTER INSERT ON public.incubation_batch_eggs
FOR EACH ROW
EXECUTE FUNCTION public.mark_egg_for_incubation();

-- ============================================
-- TRIGGER: Update brooder occupancy
-- ============================================

CREATE OR REPLACE FUNCTION public.update_brooder_occupancy()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
    -- On insert, mark brooder as occupied
    IF TG_OP = 'INSERT' AND NEW.status = 'active' THEN
        UPDATE public.brooders SET is_occupied = TRUE WHERE id = NEW.brooder_id;
    END IF;
    
    -- On update, if batch completed/archived, check if brooder should be freed
    IF TG_OP = 'UPDATE' AND NEW.status IN ('completed', 'archived') AND OLD.status = 'active' THEN
        -- Check if any other active batches exist for this brooder
        IF NOT EXISTS (
            SELECT 1 FROM public.brooder_batches 
            WHERE brooder_id = NEW.brooder_id 
            AND status = 'active' 
            AND id != NEW.id
        ) THEN
            UPDATE public.brooders SET is_occupied = FALSE WHERE id = NEW.brooder_id;
        END IF;
    END IF;
    
    RETURN NEW;
END;
$$;

CREATE TRIGGER update_brooder_occupancy_trigger
AFTER INSERT OR UPDATE ON public.brooder_batches
FOR EACH ROW
EXECUTE FUNCTION public.update_brooder_occupancy();