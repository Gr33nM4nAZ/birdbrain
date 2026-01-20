-- Fix sales_log RLS policy to restrict customer PII visibility
-- Currently all farm members can see customer names, emails, and phone numbers
-- Restricting to owners, admins, and managers only

-- Drop the existing overly permissive SELECT policy
DROP POLICY IF EXISTS "Users can view sales from their farms" ON public.sales_log;

-- Create new restrictive SELECT policy for customer PII protection
CREATE POLICY "Owners/admins/managers can view sales"
ON public.sales_log FOR SELECT
USING (
  public.user_owns_farm(farm_id) OR 
  public.user_has_any_farm_role(farm_id, ARRAY['admin'::app_role, 'manager'::app_role])
);