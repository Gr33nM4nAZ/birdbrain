-- Fix: avoid overly-permissive RLS policy (WITH CHECK true) while still allowing public applications
DROP POLICY IF EXISTS "Anyone can submit applications" ON public.founding_member_applications;

CREATE POLICY "Anyone can submit applications"
ON public.founding_member_applications
FOR INSERT
WITH CHECK (
  email IS NOT NULL
  AND status = 'PENDING'
);
