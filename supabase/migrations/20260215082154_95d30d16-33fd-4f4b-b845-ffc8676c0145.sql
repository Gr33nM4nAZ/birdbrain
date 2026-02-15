
-- Fix STORAGE_EXPOSURE: Tighten INSERT/UPDATE policies on storage buckets

-- ===========================================
-- 1. bird-profile-photos: Fix INSERT and UPDATE
-- ===========================================

-- Drop overly permissive INSERT policy
DROP POLICY IF EXISTS "Authenticated users can upload bird photos" ON storage.objects;

-- Drop overly permissive UPDATE policy  
DROP POLICY IF EXISTS "Users can update bird photos" ON storage.objects;

-- New INSERT: Only allow if user has access to the farm (farm_id is the first path segment)
CREATE POLICY "Farm members can upload bird photos"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'bird-profile-photos'
  AND auth.role() = 'authenticated'
  AND public.user_has_farm_access((storage.foldername(name))[1]::uuid)
);

-- New UPDATE: Same farm ownership check
CREATE POLICY "Farm members can update bird photos"
ON storage.objects FOR UPDATE
USING (
  bucket_id = 'bird-profile-photos'
  AND auth.role() = 'authenticated'
  AND public.user_has_farm_access((storage.foldername(name))[1]::uuid)
);

-- ===========================================
-- 2. asset-photos: Fix INSERT
-- ===========================================

-- Drop overly permissive INSERT policy
DROP POLICY IF EXISTS "Farm members can upload asset photos" ON storage.objects;

-- For asset-photos, paths are either:
--   {assetType}/{farmId}/{uuid}.ext  (AssetPhotoUpload)
--   {farmId}/{stationId}/{timestamp}.ext  (StationMediaUpload)
-- We need a helper function to extract the farm_id from either pattern

CREATE OR REPLACE FUNCTION public.get_farm_id_from_asset_path(path text)
RETURNS uuid
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  parts text[];
  candidate text;
BEGIN
  parts := string_to_array(path, '/');
  
  -- Try second segment first (assetType/farmId/file pattern)
  IF array_length(parts, 1) >= 2 THEN
    candidate := parts[2];
    BEGIN
      RETURN candidate::uuid;
    EXCEPTION WHEN invalid_text_representation THEN
      NULL;
    END;
  END IF;
  
  -- Try first segment (farmId/stationId/file pattern)
  IF array_length(parts, 1) >= 1 THEN
    candidate := parts[1];
    BEGIN
      RETURN candidate::uuid;
    EXCEPTION WHEN invalid_text_representation THEN
      NULL;
    END;
  END IF;
  
  RETURN NULL;
END;
$$;

-- New INSERT: Validate farm access from the path
CREATE POLICY "Farm members can upload asset photos v2"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'asset-photos'
  AND auth.role() = 'authenticated'
  AND public.user_has_farm_access(public.get_farm_id_from_asset_path(name))
);

-- ===========================================
-- 3. breed-images: Restrict to super admins only
-- ===========================================

-- Drop all overly permissive policies
DROP POLICY IF EXISTS "Service can upload breed images" ON storage.objects;
DROP POLICY IF EXISTS "Service can update breed images" ON storage.objects;
DROP POLICY IF EXISTS "Service can delete breed images" ON storage.objects;

-- New INSERT: Only super admins can upload breed images
CREATE POLICY "Super admins can upload breed images"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'breed-images'
  AND auth.role() = 'authenticated'
  AND public.is_super_admin(auth.uid())
);

-- New UPDATE: Only super admins
CREATE POLICY "Super admins can update breed images"
ON storage.objects FOR UPDATE
USING (
  bucket_id = 'breed-images'
  AND auth.role() = 'authenticated'
  AND public.is_super_admin(auth.uid())
);

-- New DELETE: Only super admins
CREATE POLICY "Super admins can delete breed images"
ON storage.objects FOR DELETE
USING (
  bucket_id = 'breed-images'
  AND auth.role() = 'authenticated'
  AND public.is_super_admin(auth.uid())
);
