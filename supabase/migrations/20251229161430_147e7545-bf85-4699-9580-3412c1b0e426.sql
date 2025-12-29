-- 1. Add columns to global_breeds table for verified image attribution
ALTER TABLE public.global_breeds 
ADD COLUMN IF NOT EXISTS verified_image_url TEXT,
ADD COLUMN IF NOT EXISTS verified_contributor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS image_credit_notes TEXT;

COMMENT ON COLUMN public.global_breeds.verified_image_url IS 'URL to a verified/curated image for this breed';
COMMENT ON COLUMN public.global_breeds.verified_contributor_id IS 'User who contributed the verified image';
COMMENT ON COLUMN public.global_breeds.image_credit_notes IS 'Attribution notes for the image (photographer, source, license)';

-- 2. Add is_for_incubation column to eggs table
ALTER TABLE public.eggs 
ADD COLUMN IF NOT EXISTS is_for_incubation BOOLEAN NOT NULL DEFAULT FALSE;

COMMENT ON COLUMN public.eggs.is_for_incubation IS 'Whether this egg is set aside for incubation';

-- 3. Add new permission for basic media uploads (Recruit role)
INSERT INTO public.permissions (permission_key, description, category)
VALUES ('media:upload_basic', 'Upload basic photos (limited by tier)', 'media')
ON CONFLICT (permission_key) DO NOTHING;

-- 4. Assign media:upload_basic to relevant roles
INSERT INTO public.role_permissions (role, permission_id)
SELECT 'recruit'::app_role, id FROM public.permissions WHERE permission_key = 'media:upload_basic'
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role, permission_id)
SELECT 'owner'::app_role, id FROM public.permissions WHERE permission_key = 'media:upload_basic'
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role, permission_id)
SELECT 'admin'::app_role, id FROM public.permissions WHERE permission_key = 'media:upload_basic'
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role, permission_id)
SELECT 'manager'::app_role, id FROM public.permissions WHERE permission_key = 'media:upload_basic'
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role, permission_id)
SELECT 'farm_hand'::app_role, id FROM public.permissions WHERE permission_key = 'media:upload_basic'
ON CONFLICT DO NOTHING;

-- 5. Create helper function for media permission checks
CREATE OR REPLACE FUNCTION public.user_has_media_permission(_farm_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = 'public'
AS $$
  SELECT public.user_has_farm_permission(_farm_id, 'bird:manage_media')
      OR public.user_has_farm_permission(_farm_id, 'media:upload_basic')
$$;

-- 6. Update farms SELECT policy to include team members
DROP POLICY IF EXISTS "Users can view their own farms" ON public.farms;
CREATE POLICY "Users can view farms they have access to"
ON public.farms FOR SELECT
USING (user_has_farm_access(id));

-- 7. Update bird_profile_media INSERT policy for granular media permissions
DROP POLICY IF EXISTS "Users can create media for their farms" ON public.bird_profile_media;
CREATE POLICY "Users with media permission can create media"
ON public.bird_profile_media FOR INSERT
WITH CHECK (user_has_media_permission(farm_id));

-- 8. Update bird_gallery_media INSERT policy for granular media permissions
DROP POLICY IF EXISTS "Users can create gallery media for their farms" ON public.bird_gallery_media;
CREATE POLICY "Users with media permission can create gallery media"
ON public.bird_gallery_media FOR INSERT
WITH CHECK (user_has_media_permission(farm_id));

-- 9. Update bird_diary_media INSERT policy for granular media permissions
DROP POLICY IF EXISTS "Users can create diary media for their farms" ON public.bird_diary_media;
CREATE POLICY "Users with media permission can create diary media"
ON public.bird_diary_media FOR INSERT
WITH CHECK (user_has_media_permission(farm_id));

-- 10. Update flock_media INSERT policy for granular media permissions
DROP POLICY IF EXISTS "Users can create flock media for their farms" ON public.flock_media;
CREATE POLICY "Users with media permission can create flock media"
ON public.flock_media FOR INSERT
WITH CHECK (user_has_media_permission(farm_id));