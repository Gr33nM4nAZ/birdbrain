ALTER POLICY "Authenticated users can view role permissions" ON public.role_permissions
USING (
  public.is_super_admin(auth.uid())
  OR EXISTS (SELECT 1 FROM public.farm_users fu WHERE fu.user_id = auth.uid() AND fu.is_active AND fu.role = role_permissions.role)
  OR (role = 'owner' AND EXISTS (SELECT 1 FROM public.farms f WHERE f.owner_user_id = auth.uid()))
);
ALTER POLICY "Authenticated users can view permissions" ON public.permissions
USING (
  public.is_super_admin(auth.uid())
  OR EXISTS (SELECT 1 FROM public.farms f WHERE f.owner_user_id = auth.uid())
  OR EXISTS (SELECT 1 FROM public.role_permissions rp JOIN public.farm_users fu ON fu.role = rp.role WHERE rp.permission_id = permissions.id AND fu.user_id = auth.uid() AND fu.is_active)
);
ALTER POLICY "Authenticated users and system can insert notifications" ON public.notifications
WITH CHECK (
  (user_id = auth.uid() AND (farm_id IS NULL OR public.user_has_farm_access(farm_id)))
  OR (
    type = 'duty_assigned'
    AND public.user_has_farm_permission(farm_id, 'duty:assign')
    AND EXISTS (SELECT 1 FROM public.farm_users fu WHERE fu.farm_id = notifications.farm_id AND fu.user_id = notifications.user_id AND fu.is_active)
    AND EXISTS (SELECT 1 FROM public.duty_instances di WHERE di.id = notifications.related_duty_instance_id AND di.farm_id = notifications.farm_id AND di.assigned_to_user_id = notifications.user_id)
    AND action_url = '/duties/' || related_duty_instance_id::text
  )
);
ALTER POLICY "Anyone can view founding slots status" ON public.founding_member_slots TO authenticated
USING (public.is_super_admin(auth.uid()));
CREATE OR REPLACE FUNCTION public.get_public_founding_slots()
RETURNS TABLE(total_slots integer, claimed_count integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
 SELECT f.total_slots, f.claimed_count FROM public.founding_member_slots f ORDER BY f.created_at DESC, f.id DESC LIMIT 1;
$$;
REVOKE ALL ON FUNCTION public.get_public_founding_slots() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_founding_slots() TO anon, authenticated, service_role;
ALTER POLICY "Anyone can read fragments" ON public.social_share_fragments TO authenticated
USING (auth.uid() IS NOT NULL);
ALTER POLICY "Authenticated users can upload email assets" ON storage.objects TO authenticated
WITH CHECK (bucket_id = 'email-assets' AND owner_id = (SELECT auth.uid()::text));
ALTER POLICY "Allow insert to share_previews" ON storage.objects TO authenticated
WITH CHECK (bucket_id = 'share_previews' AND owner_id = (SELECT auth.uid()::text));
ALTER POLICY "Allow update on share_previews" ON storage.objects TO authenticated
USING (bucket_id = 'share_previews' AND owner_id = (SELECT auth.uid()::text))
WITH CHECK (bucket_id = 'share_previews' AND owner_id = (SELECT auth.uid()::text));