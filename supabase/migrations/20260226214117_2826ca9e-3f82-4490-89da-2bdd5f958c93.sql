
-- 1. Create incubator_humidity_logs table
CREATE TABLE public.incubator_humidity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  farm_id UUID NOT NULL REFERENCES farms(id) ON DELETE CASCADE,
  incubator_id UUID NOT NULL REFERENCES incubators(id) ON DELETE CASCADE,
  logged_by_user_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  humidity_percent NUMERIC(5,2) NOT NULL,
  temperature_f NUMERIC(5,2),
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.incubator_humidity_logs ENABLE ROW LEVEL SECURITY;

-- RLS policies
CREATE POLICY "Users can view humidity logs for their farms"
ON public.incubator_humidity_logs FOR SELECT
USING (public.user_has_farm_access(farm_id));

CREATE POLICY "Users can insert humidity logs for their farms"
ON public.incubator_humidity_logs FOR INSERT
WITH CHECK (public.user_has_farm_access(farm_id));

CREATE POLICY "Users can update their own humidity logs"
ON public.incubator_humidity_logs FOR UPDATE
USING (public.user_has_farm_access(farm_id));

CREATE POLICY "Users can delete humidity logs for their farms"
ON public.incubator_humidity_logs FOR DELETE
USING (public.user_has_farm_access(farm_id));

-- 2. Update farm_duties duty_category constraint to include egg_collection
ALTER TABLE public.farm_duties DROP CONSTRAINT farm_duties_duty_category_check;
ALTER TABLE public.farm_duties ADD CONSTRAINT farm_duties_duty_category_check 
  CHECK (duty_category = ANY (ARRAY['daily'::text, 'health'::text, 'cleaning'::text, 'incubation'::text, 'egg_collection'::text]));
