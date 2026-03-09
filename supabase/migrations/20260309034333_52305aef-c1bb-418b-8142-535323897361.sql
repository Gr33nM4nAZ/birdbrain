
CREATE TABLE public.breed_image_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  farm_id UUID REFERENCES public.farms(id) ON DELETE CASCADE NOT NULL,
  user_id UUID NOT NULL,
  global_breed_id UUID REFERENCES public.global_breeds(id) ON DELETE CASCADE NOT NULL,
  image_url TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
  submission_notes TEXT,
  admin_notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE public.breed_image_submissions ENABLE ROW LEVEL SECURITY;

-- Users can view their own submissions
CREATE POLICY "Users can view own submissions"
ON public.breed_image_submissions FOR SELECT
TO authenticated
USING (user_id = auth.uid());

-- Users can insert their own submissions
CREATE POLICY "Users can insert own submissions"
ON public.breed_image_submissions FOR INSERT
TO authenticated
WITH CHECK (user_id = auth.uid() AND public.user_has_farm_access(farm_id));

-- Super admins can view all submissions
CREATE POLICY "Super admins can view all submissions"
ON public.breed_image_submissions FOR SELECT
TO authenticated
USING (public.is_super_admin());

-- Super admins can update submissions (approve/reject)
CREATE POLICY "Super admins can update submissions"
ON public.breed_image_submissions FOR UPDATE
TO authenticated
USING (public.is_super_admin());
