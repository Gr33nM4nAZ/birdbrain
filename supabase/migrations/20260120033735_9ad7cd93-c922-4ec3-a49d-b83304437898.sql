-- Fix user_owns_farm function parameter naming to avoid column ambiguity
-- Using CASCADE to drop all dependent policies, then recreating function and policies

DROP FUNCTION IF EXISTS public.user_owns_farm(uuid) CASCADE;

-- Recreate the function with corrected parameter name
CREATE FUNCTION public.user_owns_farm(_farm_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.farms
    WHERE id = _farm_id AND owner_user_id = auth.uid()
  )
$$;

-- ==================== FARM_BREEDS ====================
CREATE POLICY "Users can view breeds from their farms"
ON public.farm_breeds FOR SELECT
USING (public.user_has_farm_access(farm_id));

CREATE POLICY "Users can create breeds for their farms"
ON public.farm_breeds FOR INSERT
WITH CHECK (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

CREATE POLICY "Users can update breeds from their farms"
ON public.farm_breeds FOR UPDATE
USING (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

CREATE POLICY "Users can delete breeds from their farms"
ON public.farm_breeds FOR DELETE
USING (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

-- ==================== HOUSING ====================
CREATE POLICY "Users can view housing from their farms"
ON public.housing FOR SELECT
USING (public.user_has_farm_access(farm_id));

CREATE POLICY "Users can create housing for their farms"
ON public.housing FOR INSERT
WITH CHECK (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

CREATE POLICY "Users can update housing from their farms"
ON public.housing FOR UPDATE
USING (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

CREATE POLICY "Users can delete housing from their farms"
ON public.housing FOR DELETE
USING (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

-- ==================== FLOCKS ====================
CREATE POLICY "Users can view flocks from their farms"
ON public.flocks FOR SELECT
USING (public.user_has_farm_access(farm_id));

CREATE POLICY "Users can create flocks for their farms"
ON public.flocks FOR INSERT
WITH CHECK (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

CREATE POLICY "Users can update flocks from their farms"
ON public.flocks FOR UPDATE
USING (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

CREATE POLICY "Users can delete flocks from their farms"
ON public.flocks FOR DELETE
USING (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

-- ==================== NESTING_BOXES ====================
CREATE POLICY "Users can view nesting boxes from their farms"
ON public.nesting_boxes FOR SELECT
USING (public.user_has_farm_access(farm_id));

CREATE POLICY "Users can create nesting boxes for their farms"
ON public.nesting_boxes FOR INSERT
WITH CHECK (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

CREATE POLICY "Users can update nesting boxes from their farms"
ON public.nesting_boxes FOR UPDATE
USING (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

CREATE POLICY "Users can delete nesting boxes from their farms"
ON public.nesting_boxes FOR DELETE
USING (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

-- ==================== CARTONS ====================
CREATE POLICY "Users can view cartons from their farms"
ON public.cartons FOR SELECT
USING (public.user_has_farm_access(farm_id));

CREATE POLICY "Users can create cartons for their farms"
ON public.cartons FOR INSERT
WITH CHECK (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

CREATE POLICY "Users can update cartons from their farms"
ON public.cartons FOR UPDATE
USING (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

CREATE POLICY "Users can delete cartons from their farms"
ON public.cartons FOR DELETE
USING (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

-- ==================== FARM_BIRDS ====================
CREATE POLICY "Users can view birds from their farms"
ON public.farm_birds FOR SELECT
USING (public.user_has_farm_access(farm_id));

CREATE POLICY "Users can create birds for their farms"
ON public.farm_birds FOR INSERT
WITH CHECK (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

CREATE POLICY "Users can update birds from their farms"
ON public.farm_birds FOR UPDATE
USING (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

CREATE POLICY "Users can delete birds from their farms"
ON public.farm_birds FOR DELETE
USING (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

-- ==================== BIRD_PROFILE_MEDIA ====================
CREATE POLICY "Users can view media from their farms"
ON public.bird_profile_media FOR SELECT
USING (public.user_has_farm_access(farm_id));

CREATE POLICY "Users can update media from their farms"
ON public.bird_profile_media FOR UPDATE
USING (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

CREATE POLICY "Users can delete media from their farms"
ON public.bird_profile_media FOR DELETE
USING (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

-- ==================== BIRD_GALLERY_MEDIA ====================
CREATE POLICY "Users can view gallery media from their farms"
ON public.bird_gallery_media FOR SELECT
USING (public.user_has_farm_access(farm_id));

CREATE POLICY "Users can update gallery media from their farms"
ON public.bird_gallery_media FOR UPDATE
USING (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

CREATE POLICY "Users can delete gallery media from their farms"
ON public.bird_gallery_media FOR DELETE
USING (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

-- ==================== BIRD_DIARY_ENTRIES ====================
CREATE POLICY "Users can view diary entries from their farms"
ON public.bird_diary_entries FOR SELECT
USING (public.user_has_farm_access(farm_id));

CREATE POLICY "Users can create diary entries for their farms"
ON public.bird_diary_entries FOR INSERT
WITH CHECK (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

CREATE POLICY "Users can update diary entries from their farms"
ON public.bird_diary_entries FOR UPDATE
USING (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

CREATE POLICY "Users can delete diary entries from their farms"
ON public.bird_diary_entries FOR DELETE
USING (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

-- ==================== BIRD_DIARY_MEDIA ====================
CREATE POLICY "Users can view diary media from their farms"
ON public.bird_diary_media FOR SELECT
USING (public.user_has_farm_access(farm_id));

CREATE POLICY "Users can update diary media from their farms"
ON public.bird_diary_media FOR UPDATE
USING (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

CREATE POLICY "Users can delete diary media from their farms"
ON public.bird_diary_media FOR DELETE
USING (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

-- ==================== EGGS ====================
CREATE POLICY "Users can view eggs from their farms"
ON public.eggs FOR SELECT
USING (public.user_has_farm_access(farm_id));

CREATE POLICY "Users can create eggs for their farms"
ON public.eggs FOR INSERT
WITH CHECK (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

CREATE POLICY "Users can update eggs from their farms"
ON public.eggs FOR UPDATE
USING (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

CREATE POLICY "Users can delete eggs from their farms"
ON public.eggs FOR DELETE
USING (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

-- ==================== FARM_USERS ====================
CREATE POLICY "Owners and admins can insert farm users"
ON public.farm_users FOR INSERT
WITH CHECK (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

CREATE POLICY "Owners and admins can update farm users"
ON public.farm_users FOR UPDATE
USING (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

CREATE POLICY "Owners can delete farm users"
ON public.farm_users FOR DELETE
USING (public.user_owns_farm(farm_id));

-- ==================== FLOCK_MEDIA ====================
CREATE POLICY "Users can view flock media from their farms"
ON public.flock_media FOR SELECT
USING (public.user_has_farm_access(farm_id));

CREATE POLICY "Users can update flock media from their farms"
ON public.flock_media FOR UPDATE
USING (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

CREATE POLICY "Users can delete flock media from their farms"
ON public.flock_media FOR DELETE
USING (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

-- ==================== INCUBATORS ====================
CREATE POLICY "Users can create incubators for their farms"
ON public.incubators FOR INSERT
WITH CHECK (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

CREATE POLICY "Users can update incubators from their farms"
ON public.incubators FOR UPDATE
USING (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

CREATE POLICY "Users can delete incubators from their farms"
ON public.incubators FOR DELETE
USING (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

-- ==================== BROODERS ====================
CREATE POLICY "Users can create brooders for their farms"
ON public.brooders FOR INSERT
WITH CHECK (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

CREATE POLICY "Users can update brooders from their farms"
ON public.brooders FOR UPDATE
USING (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

CREATE POLICY "Users can delete brooders from their farms"
ON public.brooders FOR DELETE
USING (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

-- ==================== INCUBATION_BATCHES ====================
CREATE POLICY "Users can create incubation batches for their farms"
ON public.incubation_batches FOR INSERT
WITH CHECK (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

CREATE POLICY "Users can update incubation batches from their farms"
ON public.incubation_batches FOR UPDATE
USING (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

CREATE POLICY "Users can delete incubation batches from their farms"
ON public.incubation_batches FOR DELETE
USING (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

-- ==================== INCUBATION_BATCH_EGGS ====================
CREATE POLICY "Users can create batch eggs for their farms"
ON public.incubation_batch_eggs FOR INSERT
WITH CHECK (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

CREATE POLICY "Users can update batch eggs from their farms"
ON public.incubation_batch_eggs FOR UPDATE
USING (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

CREATE POLICY "Users can delete batch eggs from their farms"
ON public.incubation_batch_eggs FOR DELETE
USING (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

-- ==================== BROODER_BATCHES ====================
CREATE POLICY "Users can create brooder batches for their farms"
ON public.brooder_batches FOR INSERT
WITH CHECK (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

CREATE POLICY "Users can update brooder batches from their farms"
ON public.brooder_batches FOR UPDATE
USING (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

CREATE POLICY "Users can delete brooder batches from their farms"
ON public.brooder_batches FOR DELETE
USING (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

-- ==================== BROODER_CHICKS ====================
CREATE POLICY "Users can create brooder chicks for their farms"
ON public.brooder_chicks FOR INSERT
WITH CHECK (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

CREATE POLICY "Users can update brooder chicks from their farms"
ON public.brooder_chicks FOR UPDATE
USING (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

CREATE POLICY "Users can delete brooder chicks from their farms"
ON public.brooder_chicks FOR DELETE
USING (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

-- ==================== BIRD_HOUSING_HISTORY ====================
CREATE POLICY "Users can create housing history for their farms"
ON public.bird_housing_history FOR INSERT
WITH CHECK (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

CREATE POLICY "Users can update housing history from their farms"
ON public.bird_housing_history FOR UPDATE
USING (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

CREATE POLICY "Users can delete housing history from their farms"
ON public.bird_housing_history FOR DELETE
USING (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

-- ==================== FLOCK_MEMBERS ====================
CREATE POLICY "Users can create flock members for their farms"
ON public.flock_members FOR INSERT
WITH CHECK (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

CREATE POLICY "Users can update flock members from their farms"
ON public.flock_members FOR UPDATE
USING (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

CREATE POLICY "Users can delete flock members from their farms"
ON public.flock_members FOR DELETE
USING (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

-- ==================== EGG_COLLECTION_LOGS ====================
CREATE POLICY "Users can create collection logs for their farms"
ON public.egg_collection_logs FOR INSERT
WITH CHECK (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

CREATE POLICY "Users can update collection logs from their farms"
ON public.egg_collection_logs FOR UPDATE
USING (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

CREATE POLICY "Users can delete collection logs from their farms"
ON public.egg_collection_logs FOR DELETE
USING (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

-- ==================== FARM_INVITATIONS ====================
CREATE POLICY "Farm owners and admins can view invitations"
ON public.farm_invitations FOR SELECT
USING (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

CREATE POLICY "Farm owners and admins can create invitations"
ON public.farm_invitations FOR INSERT
WITH CHECK (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

CREATE POLICY "Farm owners and admins can update invitations"
ON public.farm_invitations FOR UPDATE
USING (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

CREATE POLICY "Farm owners and admins can delete invitations"
ON public.farm_invitations FOR DELETE
USING (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

-- ==================== FARM_EXPENSES ====================
CREATE POLICY "Users can create expenses for their farms"
ON public.farm_expenses FOR INSERT
WITH CHECK (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

CREATE POLICY "Users can update expenses from their farms"
ON public.farm_expenses FOR UPDATE
USING (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

CREATE POLICY "Users can delete expenses from their farms"
ON public.farm_expenses FOR DELETE
USING (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

-- ==================== SALES_LOG ====================
CREATE POLICY "Users can create sales for their farms"
ON public.sales_log FOR INSERT
WITH CHECK (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

CREATE POLICY "Users can update sales from their farms"
ON public.sales_log FOR UPDATE
USING (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

CREATE POLICY "Users can delete sales from their farms"
ON public.sales_log FOR DELETE
USING (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

-- ==================== PRESALE_INVENTORY ====================
CREATE POLICY "Users can create presales for their farms"
ON public.presale_inventory FOR INSERT
WITH CHECK (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

CREATE POLICY "Users can update presales from their farms"
ON public.presale_inventory FOR UPDATE
USING (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

CREATE POLICY "Users can delete presales from their farms"
ON public.presale_inventory FOR DELETE
USING (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

-- ==================== FARM_FEATURES ====================
CREATE POLICY "Users can unlock features for their farms"
ON public.farm_features FOR INSERT
WITH CHECK (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

CREATE POLICY "Users can update features for their farms"
ON public.farm_features FOR UPDATE
USING (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

CREATE POLICY "Users can remove features from their farms"
ON public.farm_features FOR DELETE
USING (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

-- ==================== EXPENSE_CATEGORIES ====================
CREATE POLICY "Farm owners can create categories"
ON public.expense_categories FOR INSERT
WITH CHECK (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

CREATE POLICY "Farm owners can update categories"
ON public.expense_categories FOR UPDATE
USING (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

CREATE POLICY "Farm owners can delete categories"
ON public.expense_categories FOR DELETE
USING (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

-- ==================== SALE_ITEMS ====================
CREATE POLICY "Users can create sale items for their farms"
ON public.sale_items FOR INSERT
WITH CHECK (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

CREATE POLICY "Users can update sale items from their farms"
ON public.sale_items FOR UPDATE
USING (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));

CREATE POLICY "Users can delete sale items from their farms"
ON public.sale_items FOR DELETE
USING (public.user_owns_farm(farm_id) OR public.user_has_farm_role(farm_id, 'admin'));