-- Create station_duty_assignments table to link stations to responsible users
CREATE TABLE public.station_duty_assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    station_id UUID NOT NULL REFERENCES feed_water_stations(id) ON DELETE CASCADE,
    farm_id UUID NOT NULL REFERENCES farms(id) ON DELETE CASCADE,
    assigned_user_id UUID,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(station_id)
);

-- Add related_station_id to duty_instances for direct station tracking
ALTER TABLE duty_instances 
ADD COLUMN related_station_id UUID REFERENCES feed_water_stations(id) ON DELETE SET NULL;

-- Create index for efficient querying
CREATE INDEX idx_duty_instances_station ON duty_instances(related_station_id);
CREATE INDEX idx_station_duty_assignments_farm ON station_duty_assignments(farm_id);
CREATE INDEX idx_station_duty_assignments_user ON station_duty_assignments(assigned_user_id);

-- Enable RLS on station_duty_assignments
ALTER TABLE public.station_duty_assignments ENABLE ROW LEVEL SECURITY;

-- RLS policies for station_duty_assignments
CREATE POLICY "Farm members can view station assignments"
ON public.station_duty_assignments FOR SELECT
TO authenticated
USING (user_has_farm_access(farm_id));

CREATE POLICY "Owners and admins can create station assignments"
ON public.station_duty_assignments FOR INSERT
TO authenticated
WITH CHECK (user_owns_farm(farm_id) OR user_has_farm_role(farm_id, 'admin'::app_role));

CREATE POLICY "Owners and admins can update station assignments"
ON public.station_duty_assignments FOR UPDATE
TO authenticated
USING (user_owns_farm(farm_id) OR user_has_farm_role(farm_id, 'admin'::app_role));

CREATE POLICY "Owners and admins can delete station assignments"
ON public.station_duty_assignments FOR DELETE
TO authenticated
USING (user_owns_farm(farm_id) OR user_has_farm_role(farm_id, 'admin'::app_role));