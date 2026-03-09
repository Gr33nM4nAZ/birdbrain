-- Update the auto_transition_old_eggs function to use 14-day threshold
-- and clear carton slots when eggs are transitioned to farm_consumption
CREATE OR REPLACE FUNCTION public.auto_transition_old_eggs()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  updated_count INTEGER;
BEGIN
  -- Update eggs older than 14 days that are still 'in_carton' or 'available'
  -- and not marked for incubation
  -- Use laid_date for accuracy (when egg was actually laid)
  UPDATE public.eggs
  SET 
    status = 'farm_consumption',
    carton_id = NULL,
    carton_slot_number = NULL,
    updated_at = CURRENT_TIMESTAMP
  WHERE 
    status IN ('in_carton', 'available')
    AND is_for_incubation = FALSE
    AND laid_date < (CURRENT_DATE - INTERVAL '14 days');
  
  GET DIAGNOSTICS updated_count = ROW_COUNT;
  
  RETURN updated_count;
END;
$function$;