-- =============================================================
-- SECURITY FIX 1: Farm Location Exposure via Public Bird Sharing
-- Create a public view that excludes sensitive location data
-- =============================================================

-- Create a safe public view for farms that only exposes non-sensitive info
CREATE VIEW public.farms_public_info
WITH (security_invoker = on) AS
SELECT 
  id, 
  farm_name,
  timezone,
  created_at
FROM public.farms
WHERE EXISTS (
  SELECT 1 FROM public.farm_birds 
  WHERE farm_id = farms.id AND is_publicly_shareable = true
)
OR EXISTS (
  SELECT 1 FROM public.flocks 
  WHERE farm_id = farms.id AND is_publicly_shareable = true
);

-- Drop the overly permissive policy that exposes full farm data
DROP POLICY IF EXISTS "Anyone can view farms for publicly shared content" ON public.farms;

-- =============================================================
-- SECURITY FIX 2: User Subscriptions Payment Exposure
-- Create a view that hides Stripe subscription IDs
-- =============================================================

-- Create a safe view for user subscriptions
CREATE VIEW public.user_subscriptions_safe
WITH (security_invoker = on) AS
SELECT 
  id,
  user_id,
  plan_id,
  status,
  start_date,
  end_date,
  trial_ends_at,
  created_at,
  updated_at,
  payment_status
  -- Explicitly excludes stripe_subscription_id
FROM public.user_subscriptions;

-- =============================================================
-- SECURITY FIX 3: AI Troubleshooting Logs Query Exposure
-- Restrict RLS to only the user who created the log + farm owners
-- =============================================================

-- Drop existing permissive policy
DROP POLICY IF EXISTS "Users can view AI logs for their farms" ON public.ai_troubleshooting_logs;
DROP POLICY IF EXISTS "Farm members can view AI logs" ON public.ai_troubleshooting_logs;

-- Create more restrictive policy: only creator or farm owner can view
CREATE POLICY "Only log creator or farm owner can view AI logs"
ON public.ai_troubleshooting_logs FOR SELECT
USING (
  user_id = auth.uid() 
  OR public.user_owns_farm(farm_id)
);

-- Keep insert policy for authenticated users with farm access
DROP POLICY IF EXISTS "Users can create AI logs for their farms" ON public.ai_troubleshooting_logs;
DROP POLICY IF EXISTS "Farm members can create AI logs" ON public.ai_troubleshooting_logs;

CREATE POLICY "Farm members can create AI logs"
ON public.ai_troubleshooting_logs FOR INSERT
WITH CHECK (
  public.user_has_farm_access(farm_id)
  AND user_id = auth.uid()
);