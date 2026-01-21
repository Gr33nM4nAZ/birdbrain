-- Fix farms SELECT policy to allow reading back newly inserted rows
-- The current user_has_farm_access function queries the farms table,
-- which fails during INSERT...RETURNING because the row isn't committed yet

DROP POLICY IF EXISTS "Users can view farms they have access to" ON public.farms;

CREATE POLICY "Users can view farms they have access to"
ON public.farms FOR SELECT
USING (
  auth.uid() = owner_user_id  -- Direct ownership check (works during INSERT...RETURNING)
  OR user_has_farm_access(id) -- Existing team member access check
);