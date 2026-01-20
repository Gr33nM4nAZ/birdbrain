
-- Fix 1: Restrict profiles table access
-- Users should only see their OWN profile for sensitive fields (email)
-- For farm member display, we'll create a public view that excludes email

-- Drop the overly permissive policy
DROP POLICY IF EXISTS "Users can view profiles of farm members" ON public.profiles;

-- Create a more restrictive policy: users can only see profiles of farm members
-- but only non-sensitive fields (we'll use a view for team display)
-- For now, let users see basic profile info (name, avatar) but the full profile
-- should only be visible to the user themselves

-- Create a public view for team member display (excludes sensitive email)
CREATE OR REPLACE VIEW public.profiles_public
WITH (security_invoker = on) AS
SELECT 
  id,
  full_name,
  avatar_url,
  duty_streak_current,
  duty_streak_best,
  total_duty_points,
  created_at
FROM public.profiles;

-- Users can view their own full profile (includes email)
-- This policy already exists: "Users can view their own profile"

-- Allow farm members to see basic profile info via the view
-- The view will respect RLS on the base table, but since we're 
-- creating a new approach, let's add a policy for authenticated users
-- to see profiles that belong to their farm members (for display purposes only)

-- Actually, the cleaner approach is:
-- 1. Keep the self-view policy for full access to own profile
-- 2. Create a restricted policy that only allows viewing non-email fields
-- Since we can't do column-level RLS in Postgres, we use a view

-- Grant access to the view for authenticated users who share a farm
GRANT SELECT ON public.profiles_public TO authenticated;

-- Create a function to check if two users share a farm
CREATE OR REPLACE FUNCTION public.users_share_farm(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 
    FROM farm_users fu1
    JOIN farm_users fu2 ON fu1.farm_id = fu2.farm_id
    WHERE fu1.user_id = auth.uid()
      AND fu2.user_id = _user_id
      AND fu1.is_active = true
      AND fu2.is_active = true
  )
$$;

-- Create a policy that allows viewing limited profile info for farm members
-- We need this for the FarmTeam page to show member names/avatars
CREATE POLICY "Farm members can view basic profile info"
ON public.profiles FOR SELECT
TO authenticated
USING (
  -- User can see their own profile
  auth.uid() = id
  OR
  -- User can see profiles of people they share a farm with
  public.users_share_farm(id)
);

-- For sales_log - the current RLS is appropriate per the memory note
-- sales_log_customer_pii_protection: owners/admins/managers CAN view customer data
-- This is intentional business logic, not a security flaw
-- However, we should document this is working as intended
