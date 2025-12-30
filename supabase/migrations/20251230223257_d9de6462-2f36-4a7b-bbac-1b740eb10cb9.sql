-- Allow users to view profiles of other farm members they share a farm with
CREATE POLICY "Users can view profiles of farm members"
ON public.profiles
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM farm_users fu1
    JOIN farm_users fu2 ON fu1.farm_id = fu2.farm_id
    WHERE fu1.user_id = auth.uid()
      AND fu2.user_id = profiles.id
      AND fu1.is_active = true
      AND fu2.is_active = true
  )
);