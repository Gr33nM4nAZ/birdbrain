-- Create egg_collection_logs table (Module 4 completion)
-- This table aggregates collection sessions for analytics and duty integration

CREATE TABLE public.egg_collection_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    farm_id UUID NOT NULL,
    collection_date TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    collected_by_user_id UUID NOT NULL,
    total_eggs_collected INT NOT NULL DEFAULT 0,
    related_housing_id UUID,
    related_nesting_box_id UUID,
    related_duty_instance_id UUID,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Enable RLS
ALTER TABLE public.egg_collection_logs ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view collection logs from their farms"
ON public.egg_collection_logs FOR SELECT
USING (user_has_farm_access(farm_id));

CREATE POLICY "Users can create collection logs for their farms"
ON public.egg_collection_logs FOR INSERT
WITH CHECK (user_owns_farm(farm_id));

CREATE POLICY "Users can update collection logs from their farms"
ON public.egg_collection_logs FOR UPDATE
USING (user_owns_farm(farm_id));

CREATE POLICY "Users can delete collection logs from their farms"
ON public.egg_collection_logs FOR DELETE
USING (user_owns_farm(farm_id));

-- Add collection_log_id to eggs table to link individual eggs to collection sessions
ALTER TABLE public.eggs 
ADD COLUMN collection_log_id UUID REFERENCES public.egg_collection_logs(id);

-- Add index for faster lookups
CREATE INDEX idx_egg_collection_logs_farm_id ON public.egg_collection_logs(farm_id);
CREATE INDEX idx_egg_collection_logs_date ON public.egg_collection_logs(collection_date);
CREATE INDEX idx_eggs_collection_log_id ON public.eggs(collection_log_id);

-- Update trigger for updated_at
CREATE TRIGGER update_egg_collection_logs_updated_at
BEFORE UPDATE ON public.egg_collection_logs
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();