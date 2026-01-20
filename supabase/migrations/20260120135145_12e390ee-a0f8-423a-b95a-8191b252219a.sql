
-- Refine the profiles access policy
-- The issue is that ANY farm member can see emails of all other farm members
-- We need to restrict full profile access (including email) to:
-- 1. Users viewing their own profile
-- 2. Owners/Admins of the farm when viewing team members

-- Drop the policy we just created
DROP POLICY IF EXISTS "Farm members can view basic profile info" ON public.profiles;

-- Create a more restrictive policy:
-- Only show full profile (with email) to:
-- - User's own profile
-- - Farm owners/admins viewing their farm members
CREATE POLICY "Users can view profiles with role-based email access"
ON public.profiles FOR SELECT
TO authenticated
USING (
  -- User can always see their own profile
  auth.uid() = id
  OR
  -- Owners/admins can see profiles of their farm members (for team management)
  EXISTS (
    SELECT 1 
    FROM farm_users fu_viewer
    JOIN farm_users fu_target ON fu_viewer.farm_id = fu_target.farm_id
    WHERE fu_viewer.user_id = auth.uid()
      AND fu_target.user_id = profiles.id
      AND fu_viewer.is_active = true
      AND fu_target.is_active = true
      AND fu_viewer.role IN ('owner', 'admin')
  )
);

-- For regular farm members who need to see teammate names (but not emails),
-- they should use the profiles_public view instead
-- The view already exists and excludes email
