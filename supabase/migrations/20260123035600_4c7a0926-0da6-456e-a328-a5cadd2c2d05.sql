-- Allow super admins to view ALL profiles
CREATE POLICY "Super admins can view all profiles"
ON public.profiles
FOR SELECT
TO authenticated
USING (public.is_super_admin());

-- Allow super admins to view ALL farms
CREATE POLICY "Super admins can view all farms"
ON public.farms
FOR SELECT
TO authenticated
USING (public.is_super_admin());