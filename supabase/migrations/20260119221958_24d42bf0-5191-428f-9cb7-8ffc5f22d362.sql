-- Create storage bucket for asset photos
INSERT INTO storage.buckets (id, name, public)
VALUES ('asset-photos', 'asset-photos', true);

-- RLS policies for asset-photos bucket
CREATE POLICY "Farm members can upload asset photos"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'asset-photos' AND auth.role() = 'authenticated');

CREATE POLICY "Anyone can view asset photos"
ON storage.objects FOR SELECT
USING (bucket_id = 'asset-photos');

CREATE POLICY "Farm members can delete own asset photos"
ON storage.objects FOR DELETE
USING (bucket_id = 'asset-photos' AND auth.role() = 'authenticated');

-- Create nesting_box_media table
CREATE TABLE public.nesting_box_media (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nesting_box_id UUID NOT NULL REFERENCES public.nesting_boxes(id) ON DELETE CASCADE,
    farm_id UUID NOT NULL REFERENCES public.farms(id) ON DELETE CASCADE,
    uploaded_by_user_id UUID NOT NULL,
    media_type VARCHAR(20) NOT NULL DEFAULT 'photo',
    storage_url TEXT NOT NULL,
    is_primary BOOLEAN NOT NULL DEFAULT FALSE,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- RLS policies for nesting_box_media
ALTER TABLE public.nesting_box_media ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Farm members can view nesting box media"
ON public.nesting_box_media FOR SELECT
USING (public.user_has_farm_access(farm_id));

CREATE POLICY "Farm members can insert nesting box media"
ON public.nesting_box_media FOR INSERT
WITH CHECK (public.user_has_farm_access(farm_id));

CREATE POLICY "Farm members can delete nesting box media"
ON public.nesting_box_media FOR DELETE
USING (public.user_has_farm_access(farm_id));

CREATE POLICY "Farm members can update nesting box media"
ON public.nesting_box_media FOR UPDATE
USING (public.user_has_farm_access(farm_id));