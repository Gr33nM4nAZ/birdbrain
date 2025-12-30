
-- ============================================================
-- MODULE 4: DUTIES & CHECKLISTS SYSTEM
-- ============================================================

-- 1. Global Duty Templates (predefined templates for farms to adopt)
CREATE TABLE public.global_duty_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    template_name VARCHAR(100) NOT NULL UNIQUE,
    description TEXT,
    default_frequency VARCHAR(50) NOT NULL,
    default_checklist JSONB,
    related_asset_type VARCHAR(50),
    category VARCHAR(50),
    estimated_duration_minutes INTEGER,
    default_point_value INTEGER DEFAULT 1,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 2. Farm Duties (farm-specific duty definitions)
CREATE TABLE public.farm_duties (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    farm_id UUID NOT NULL REFERENCES public.farms(id) ON DELETE CASCADE,
    template_id UUID REFERENCES public.global_duty_templates(id) ON DELETE SET NULL,
    custom_name VARCHAR(100),
    description TEXT,
    checklist JSONB,
    is_recurring BOOLEAN NOT NULL DEFAULT FALSE,
    recurrence_pattern VARCHAR(100),
    time_window_start TIME,
    time_window_end TIME,
    estimated_duration_minutes INTEGER,
    point_value INTEGER DEFAULT 1,
    allowed_roles app_role[] DEFAULT ARRAY['owner', 'admin', 'manager', 'farm_hand', 'recruit']::app_role[],
    related_asset_type VARCHAR(50),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_by_user_id UUID NOT NULL REFERENCES auth.users(id),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (farm_id, custom_name)
);

-- 3. Duty Instances (individual occurrences/execution log)
CREATE TABLE public.duty_instances (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    farm_id UUID NOT NULL REFERENCES public.farms(id) ON DELETE CASCADE,
    duty_id UUID NOT NULL REFERENCES public.farm_duties(id) ON DELETE CASCADE,
    scheduled_for_date DATE NOT NULL,
    scheduled_time TIME,
    assigned_to_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    assigned_by_user_id UUID REFERENCES auth.users(id),
    status VARCHAR(50) NOT NULL DEFAULT 'pending',
    checklist_progress JSONB,
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    completed_by_user_id UUID REFERENCES auth.users(id),
    notes TEXT,
    related_bird_id UUID REFERENCES public.farm_birds(id) ON DELETE SET NULL,
    related_flock_id UUID REFERENCES public.flocks(id) ON DELETE SET NULL,
    related_housing_id UUID REFERENCES public.housing(id) ON DELETE SET NULL,
    related_incubator_id UUID REFERENCES public.incubators(id) ON DELETE SET NULL,
    related_batch_id UUID REFERENCES public.incubation_batches(id) ON DELETE SET NULL,
    related_brooder_id UUID REFERENCES public.brooders(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 4. Duty Completion Logs (audit trail for gamification)
CREATE TABLE public.duty_completion_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    farm_id UUID NOT NULL REFERENCES public.farms(id) ON DELETE CASCADE,
    instance_id UUID NOT NULL REFERENCES public.duty_instances(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id),
    action VARCHAR(50) NOT NULL,
    step_index INTEGER,
    points_earned INTEGER DEFAULT 0,
    completion_time_seconds INTEGER,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================
-- ENABLE ROW LEVEL SECURITY
-- ============================================================

ALTER TABLE public.global_duty_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.farm_duties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.duty_instances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.duty_completion_logs ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- HELPER FUNCTION FOR DUTY PERMISSIONS
-- ============================================================

CREATE OR REPLACE FUNCTION public.user_has_duty_permission(_farm_id uuid, _permission_key varchar)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = 'public'
AS $$
    SELECT public.user_has_farm_permission(_farm_id, _permission_key)
$$;

-- ============================================================
-- RLS POLICIES: global_duty_templates (read-only for all authenticated)
-- ============================================================

CREATE POLICY "Authenticated users can view global duty templates"
ON public.global_duty_templates FOR SELECT
USING (true);

-- ============================================================
-- RLS POLICIES: farm_duties
-- ============================================================

CREATE POLICY "Users can view duties from their farms"
ON public.farm_duties FOR SELECT
USING (public.user_has_farm_access(farm_id));

CREATE POLICY "Users with duty:create permission can create duties"
ON public.farm_duties FOR INSERT
WITH CHECK (public.user_has_duty_permission(farm_id, 'duty:create'));

CREATE POLICY "Users with duty:manage permission can update duties"
ON public.farm_duties FOR UPDATE
USING (public.user_has_duty_permission(farm_id, 'duty:manage'));

CREATE POLICY "Users with duty:manage permission can delete duties"
ON public.farm_duties FOR DELETE
USING (public.user_has_duty_permission(farm_id, 'duty:manage'));

-- ============================================================
-- RLS POLICIES: duty_instances
-- ============================================================

CREATE POLICY "Users can view duty instances from their farms"
ON public.duty_instances FOR SELECT
USING (public.user_has_farm_access(farm_id));

CREATE POLICY "Users with duty:create permission can create duty instances"
ON public.duty_instances FOR INSERT
WITH CHECK (public.user_has_duty_permission(farm_id, 'duty:create'));

CREATE POLICY "Users with duty:complete permission can update duty instances"
ON public.duty_instances FOR UPDATE
USING (public.user_has_duty_permission(farm_id, 'duty:complete'));

CREATE POLICY "Users with duty:manage permission can delete duty instances"
ON public.duty_instances FOR DELETE
USING (public.user_has_duty_permission(farm_id, 'duty:manage'));

-- ============================================================
-- RLS POLICIES: duty_completion_logs (read-only, insert via trigger)
-- ============================================================

CREATE POLICY "Users can view completion logs from their farms"
ON public.duty_completion_logs FOR SELECT
USING (public.user_has_farm_access(farm_id));

CREATE POLICY "System can insert completion logs"
ON public.duty_completion_logs FOR INSERT
WITH CHECK (public.user_has_farm_access(farm_id));

-- ============================================================
-- TRIGGERS: Auto-update updated_at
-- ============================================================

CREATE TRIGGER update_global_duty_templates_updated_at
    BEFORE UPDATE ON public.global_duty_templates
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_farm_duties_updated_at
    BEFORE UPDATE ON public.farm_duties
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_duty_instances_updated_at
    BEFORE UPDATE ON public.duty_instances
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================================
-- TRIGGER: Auto-log duty completion
-- ============================================================

CREATE OR REPLACE FUNCTION public.log_duty_completion()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
    duty_points INTEGER;
    time_taken INTEGER;
BEGIN
    -- Only log when status changes to 'completed'
    IF NEW.status = 'completed' AND (OLD.status IS NULL OR OLD.status != 'completed') THEN
        -- Get point value from duty
        SELECT point_value INTO duty_points FROM public.farm_duties WHERE id = NEW.duty_id;
        
        -- Calculate completion time if started_at exists
        IF NEW.started_at IS NOT NULL AND NEW.completed_at IS NOT NULL THEN
            time_taken := EXTRACT(EPOCH FROM (NEW.completed_at - NEW.started_at))::INTEGER;
        END IF;
        
        -- Insert completion log
        INSERT INTO public.duty_completion_logs (
            farm_id, instance_id, user_id, action, points_earned, completion_time_seconds
        ) VALUES (
            NEW.farm_id, NEW.id, COALESCE(NEW.completed_by_user_id, auth.uid()), 
            'completed', COALESCE(duty_points, 1), time_taken
        );
    END IF;
    
    RETURN NEW;
END;
$$;

CREATE TRIGGER on_duty_instance_completed
    AFTER UPDATE ON public.duty_instances
    FOR EACH ROW EXECUTE FUNCTION public.log_duty_completion();

-- ============================================================
-- SEED DATA: Global Duty Templates
-- ============================================================

INSERT INTO public.global_duty_templates (template_name, description, default_frequency, default_checklist, related_asset_type, category, estimated_duration_minutes, default_point_value) VALUES
-- Incubation duties
('Incubation: Day 5 Candling', 'First candling to check for fertility and early development', 'incubation_day_5', 
 '[{"step": "Gather candling light and egg markers", "required": true}, {"step": "Remove eggs from incubator one row at a time", "required": true}, {"step": "Candle each egg and mark clears", "required": true}, {"step": "Record clear eggs count", "required": true}, {"step": "Return viable eggs to incubator", "required": true}, {"step": "Float test clear eggs if needed", "required": false}]'::jsonb, 
 'incubator', 'incubation', 30, 10),

('Incubation: Day 13 Candling', 'Second candling to check development and remove dead embryos', 'incubation_day_13', 
 '[{"step": "Prepare candling station", "required": true}, {"step": "Candle each egg carefully", "required": true}, {"step": "Mark eggs with no movement or blood rings", "required": true}, {"step": "Record dead/removed eggs", "required": true}, {"step": "Check air cell development", "required": true}]'::jsonb, 
 'incubator', 'incubation', 25, 10),

('Incubation: Day 18 Lockdown', 'Final candling and lockdown preparation for hatching', 'incubation_day_18', 
 '[{"step": "Final candle of all eggs", "required": true}, {"step": "Remove any non-viable eggs", "required": true}, {"step": "Increase humidity to 65-70%", "required": true}, {"step": "Stop egg turning", "required": true}, {"step": "Position eggs on their sides", "required": true}, {"step": "Do not open incubator until hatch", "required": true}]'::jsonb, 
 'incubator', 'incubation', 20, 15),

('Incubation: Hatch Check', 'Monitor and record hatching progress', 'incubation_day_21', 
 '[{"step": "Check for pips and zips", "required": true}, {"step": "Count fully hatched chicks", "required": true}, {"step": "Note any assisted hatches needed", "required": false}, {"step": "Record hatch count by breed", "required": true}, {"step": "Move dry chicks to brooder", "required": true}]'::jsonb, 
 'incubator', 'incubation', 15, 20),

-- Daily operations
('Housing: Daily Feed & Water', 'Daily feeding and watering routine for housing units', 'daily', 
 '[{"step": "Check water levels", "required": true}, {"step": "Clean and refill waterers", "required": true}, {"step": "Check feeder levels", "required": true}, {"step": "Refill feeders as needed", "required": true}, {"step": "Note any unusual behavior", "required": false}]'::jsonb, 
 'housing', 'animal_care', 15, 3),

('Housing: Clean & Inspect', 'Weekly deep cleaning and inspection of housing', 'weekly', 
 '[{"step": "Remove old bedding", "required": true}, {"step": "Scrub surfaces and perches", "required": true}, {"step": "Check for damage or repairs needed", "required": true}, {"step": "Add fresh bedding", "required": true}, {"step": "Inspect ventilation", "required": true}, {"step": "Check for pests", "required": true}]'::jsonb, 
 'housing', 'cleaning', 45, 8),

('Flock: Health Check', 'Weekly health assessment of flock members', 'weekly', 
 '[{"step": "Observe flock behavior", "required": true}, {"step": "Check for lethargy or isolation", "required": true}, {"step": "Inspect combs and wattles", "required": true}, {"step": "Check feet and legs", "required": true}, {"step": "Note any concerns", "required": true}]'::jsonb, 
 'flock', 'health_safety', 20, 5),

('Brooder: Chick Check', 'Daily brooder inspection and chick care', 'daily', 
 '[{"step": "Check brooder temperature", "required": true}, {"step": "Ensure heat source working", "required": true}, {"step": "Check food and water", "required": true}, {"step": "Look for pasty butt", "required": true}, {"step": "Count chicks", "required": true}, {"step": "Clean bedding if needed", "required": false}]'::jsonb, 
 'brooder', 'animal_care', 10, 3),

('Egg Collection', 'Daily egg collection from nesting boxes', 'daily', 
 '[{"step": "Check all nesting boxes", "required": true}, {"step": "Collect eggs carefully", "required": true}, {"step": "Note any cracked or dirty eggs", "required": true}, {"step": "Record egg count", "required": true}, {"step": "Store in carton with oldest first", "required": true}]'::jsonb, 
 'nesting_box', 'production', 10, 2);

-- ============================================================
-- ADD DUTY PERMISSIONS TO ROLES (if not already present)
-- ============================================================

-- First ensure the duty permissions exist
INSERT INTO public.permissions (permission_key, description, category) VALUES
('duty:create', 'Create new duties and duty instances', 'duties'),
('duty:manage', 'Manage duty definitions and delete duties', 'duties'),
('duty:complete', 'Complete assigned duties', 'duties'),
('duty:assign', 'Assign duties to other users', 'duties')
ON CONFLICT (permission_key) DO NOTHING;

-- Add duty:complete to recruit role
INSERT INTO public.role_permissions (role, permission_id)
SELECT 'recruit'::app_role, id FROM public.permissions WHERE permission_key = 'duty:complete'
ON CONFLICT DO NOTHING;

-- Add duty:complete to farm_hand role
INSERT INTO public.role_permissions (role, permission_id)
SELECT 'farm_hand'::app_role, id FROM public.permissions WHERE permission_key = 'duty:complete'
ON CONFLICT DO NOTHING;

-- Add all duty permissions to manager role
INSERT INTO public.role_permissions (role, permission_id)
SELECT 'manager'::app_role, id FROM public.permissions WHERE permission_key IN ('duty:create', 'duty:manage', 'duty:complete', 'duty:assign')
ON CONFLICT DO NOTHING;

-- Add all duty permissions to admin role
INSERT INTO public.role_permissions (role, permission_id)
SELECT 'admin'::app_role, id FROM public.permissions WHERE permission_key IN ('duty:create', 'duty:manage', 'duty:complete', 'duty:assign')
ON CONFLICT DO NOTHING;

-- Add all duty permissions to owner role
INSERT INTO public.role_permissions (role, permission_id)
SELECT 'owner'::app_role, id FROM public.permissions WHERE permission_key IN ('duty:create', 'duty:manage', 'duty:complete', 'duty:assign')
ON CONFLICT DO NOTHING;

-- ============================================================
-- INDEXES FOR PERFORMANCE
-- ============================================================

CREATE INDEX idx_farm_duties_farm_id ON public.farm_duties(farm_id);
CREATE INDEX idx_duty_instances_farm_id ON public.duty_instances(farm_id);
CREATE INDEX idx_duty_instances_status ON public.duty_instances(status);
CREATE INDEX idx_duty_instances_scheduled_date ON public.duty_instances(scheduled_for_date);
CREATE INDEX idx_duty_instances_assigned_to ON public.duty_instances(assigned_to_user_id);
CREATE INDEX idx_duty_completion_logs_user_id ON public.duty_completion_logs(user_id);
CREATE INDEX idx_duty_completion_logs_instance_id ON public.duty_completion_logs(instance_id);
