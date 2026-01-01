-- Fix security definer views by dropping and recreating with SECURITY INVOKER
DROP VIEW IF EXISTS public.egg_freshness_analytics;
DROP VIEW IF EXISTS public.egg_status_summary;

-- Recreate analytics view with SECURITY INVOKER (default, but explicit)
CREATE VIEW public.egg_freshness_analytics 
WITH (security_invoker = true)
AS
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

-- Recreate summary view with SECURITY INVOKER
CREATE VIEW public.egg_status_summary 
WITH (security_invoker = true)
AS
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