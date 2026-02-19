
-- Add related_nesting_box_id column to duty_instances
ALTER TABLE public.duty_instances
ADD COLUMN IF NOT EXISTS related_nesting_box_id UUID REFERENCES public.nesting_boxes(id) ON DELETE SET NULL;

-- Create nesting_box_duty_assignments table
CREATE TABLE public.nesting_box_duty_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nesting_box_id UUID NOT NULL REFERENCES public.nesting_boxes(id) ON DELETE CASCADE,
  farm_id UUID NOT NULL REFERENCES public.farms(id) ON DELETE CASCADE,
  assigned_user_id UUID,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(nesting_box_id)
);

-- Enable RLS
ALTER TABLE public.nesting_box_duty_assignments ENABLE ROW LEVEL SECURITY;

-- RLS policies for nesting_box_duty_assignments
CREATE POLICY "Users can view nesting box assignments for their farms"
ON public.nesting_box_duty_assignments FOR SELECT
USING (public.user_has_farm_access(farm_id));

CREATE POLICY "Users with duty permission can manage nesting box assignments"
ON public.nesting_box_duty_assignments FOR INSERT
WITH CHECK (public.user_has_farm_access(farm_id));

CREATE POLICY "Users with duty permission can update nesting box assignments"
ON public.nesting_box_duty_assignments FOR UPDATE
USING (public.user_has_farm_access(farm_id));

CREATE POLICY "Users with duty permission can delete nesting box assignments"
ON public.nesting_box_duty_assignments FOR DELETE
USING (public.user_has_farm_access(farm_id));

-- Add updated_at trigger
CREATE TRIGGER update_nesting_box_duty_assignments_updated_at
BEFORE UPDATE ON public.nesting_box_duty_assignments
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();
