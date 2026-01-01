-- Update eggs status column to include all needed values
-- First, let's update any existing CHECK constraint and ensure proper status values

-- Create function to auto-transition old eggs to farm_consumption
CREATE OR REPLACE FUNCTION public.auto_transition_old_eggs()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  updated_count INTEGER;
BEGIN
  -- Update eggs older than 10 days that are still 'in_carton' or 'available'
  -- and not marked for incubation
  UPDATE public.eggs
  SET 
    status = 'farm_consumption',
    updated_at = CURRENT_TIMESTAMP
  WHERE 
    status IN ('in_carton', 'available')
    AND is_for_incubation = FALSE
    AND created_at < (CURRENT_TIMESTAMP - INTERVAL '10 days');
  
  GET DIAGNOSTICS updated_count = ROW_COUNT;
  
  RETURN updated_count;
END;
$$;

COMMENT ON FUNCTION public.auto_transition_old_eggs() IS 'Automatically transitions eggs older than 10 days to farm_consumption status';

-- Create analytics view for egg status tracking
CREATE OR REPLACE VIEW public.egg_freshness_analytics AS
SELECT 
  e.farm_id,
  e.status,
  e.is_for_incubation,
  DATE(e.created_at) as collection_date,
  EXTRACT(DAY FROM (CURRENT_TIMESTAMP - e.created_at)) as days_old,
  CASE 
    WHEN e.status IN ('in_carton', 'available') AND e.is_for_incubation = FALSE 
         AND e.created_at < (CURRENT_TIMESTAMP - INTERVAL '10 days')
    THEN TRUE
    ELSE FALSE
  END as needs_transition,
  CASE 
    WHEN e.status IN ('in_carton', 'available') AND e.is_for_incubation = FALSE 
    THEN GREATEST(0, 10 - EXTRACT(DAY FROM (CURRENT_TIMESTAMP - e.created_at)))
    ELSE NULL
  END as days_until_expiry,
  e.shell_color,
  e.guessed_farm_breed_id,
  COUNT(*) as egg_count
FROM public.eggs e
GROUP BY 
  e.farm_id, 
  e.status, 
  e.is_for_incubation, 
  DATE(e.created_at),
  e.created_at,
  e.shell_color,
  e.guessed_farm_breed_id;

COMMENT ON VIEW public.egg_freshness_analytics IS 'Analytics view for tracking egg freshness and farm consumption transitions';

-- Create a summary view for dashboard metrics
CREATE OR REPLACE VIEW public.egg_status_summary AS
SELECT 
  farm_id,
  status,
  COUNT(*) as total_eggs,
  COUNT(*) FILTER (WHERE is_for_incubation = TRUE) as for_incubation,
  COUNT(*) FILTER (WHERE created_at >= (CURRENT_TIMESTAMP - INTERVAL '10 days')) as fresh_eggs,
  COUNT(*) FILTER (WHERE created_at < (CURRENT_TIMESTAMP - INTERVAL '10 days') 
                   AND status IN ('in_carton', 'available') 
                   AND is_for_incubation = FALSE) as needs_transition
FROM public.eggs
GROUP BY farm_id, status;

COMMENT ON VIEW public.egg_status_summary IS 'Summary view for egg status metrics per farm';