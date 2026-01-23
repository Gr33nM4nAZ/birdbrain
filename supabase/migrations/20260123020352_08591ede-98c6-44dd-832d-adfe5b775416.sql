-- =============================================================
-- Create a safe function to get farm name for public shared content
-- This avoids exposing the full farms table while still allowing
-- public profiles to show the farm name
-- =============================================================

CREATE OR REPLACE FUNCTION public.get_public_farm_name(_farm_id uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT farm_name::text 
  FROM public.farms 
  WHERE id = _farm_id
  AND (
    EXISTS (SELECT 1 FROM public.farm_birds WHERE farm_id = _farm_id AND is_publicly_shareable = true)
    OR EXISTS (SELECT 1 FROM public.flocks WHERE farm_id = _farm_id AND is_publicly_shareable = true)
  )
$$;

COMMENT ON FUNCTION public.get_public_farm_name IS 'Safely returns farm name only if the farm has publicly shared birds or flocks. Protects location and other sensitive farm data.';

-- Also add a policy that allows the farms relation join to work but only returns minimal safe data
-- This is needed because Supabase joins require SELECT access
CREATE POLICY "Public can view farm name for shared content"
ON public.farms FOR SELECT
USING (
  EXISTS (SELECT 1 FROM public.farm_birds WHERE farm_id = farms.id AND is_publicly_shareable = true)
  OR EXISTS (SELECT 1 FROM public.flocks WHERE farm_id = farms.id AND is_publicly_shareable = true)
);

-- Note: This policy allows SELECT on all columns, but the application code only queries farm_name.
-- For maximum security, applications should use the farms_public_info view or get_public_farm_name function.