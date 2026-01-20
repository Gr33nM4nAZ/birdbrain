-- Fix storage bucket policies to verify farm ownership before allowing deletion

-- Drop the overly permissive DELETE policies
DROP POLICY IF EXISTS "Users can delete bird photos" ON storage.objects;
DROP POLICY IF EXISTS "Farm members can delete own asset photos" ON storage.objects;

-- Create secure DELETE policy for bird-profile-photos bucket
-- Only allow deletion if the user has access to the farm that owns the photo
CREATE POLICY "Farm members can delete their own bird photos"
ON storage.objects FOR DELETE
USING (
  bucket_id = 'bird-profile-photos' 
  AND EXISTS (
    SELECT 1 FROM public.bird_profile_media bpm
    WHERE bpm.storage_url LIKE '%' || name
    AND public.user_has_farm_access(bpm.farm_id)
  )
);

-- Create secure DELETE policy for asset-photos bucket
-- Check multiple asset media tables for ownership verification
CREATE POLICY "Farm members can delete their own asset photos"
ON storage.objects FOR DELETE
USING (
  bucket_id = 'asset-photos' 
  AND (
    -- Check nesting box media
    EXISTS (
      SELECT 1 FROM public.nesting_box_media nbm
      WHERE nbm.storage_url LIKE '%' || name
      AND public.user_has_farm_access(nbm.farm_id)
    )
    OR
    -- Check incubator media
    EXISTS (
      SELECT 1 FROM public.incubator_media im
      WHERE im.storage_url LIKE '%' || name
      AND public.user_has_farm_access(im.farm_id)
    )
    OR
    -- Check flock media
    EXISTS (
      SELECT 1 FROM public.flock_media fm
      WHERE fm.storage_url LIKE '%' || name
      AND public.user_has_farm_access(fm.farm_id)
    )
  )
);