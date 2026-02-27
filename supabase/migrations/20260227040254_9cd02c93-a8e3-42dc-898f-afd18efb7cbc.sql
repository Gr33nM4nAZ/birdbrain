
-- Add illustration columns to farm_birds
ALTER TABLE public.farm_birds
ADD COLUMN IF NOT EXISTS illustration_url TEXT,
ADD COLUMN IF NOT EXISTS illustration_style TEXT DEFAULT 'watercolor';

-- Create bird-illustrations storage bucket
INSERT INTO storage.buckets (id, name, public)
VALUES ('bird-illustrations', 'bird-illustrations', true)
ON CONFLICT (id) DO NOTHING;

-- RLS: Anyone can view illustrations (public bucket)
CREATE POLICY "Bird illustrations are publicly accessible"
ON storage.objects FOR SELECT
USING (bucket_id = 'bird-illustrations');

-- RLS: Farm members can upload illustrations
CREATE POLICY "Farm members can upload bird illustrations"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'bird-illustrations'
  AND public.user_has_farm_access(public.get_farm_id_from_asset_path(name))
);

-- RLS: Farm members can update their illustrations
CREATE POLICY "Farm members can update bird illustrations"
ON storage.objects FOR UPDATE
USING (
  bucket_id = 'bird-illustrations'
  AND public.user_has_farm_access(public.get_farm_id_from_asset_path(name))
);

-- RLS: Farm members can delete their illustrations
CREATE POLICY "Farm members can delete bird illustrations"
ON storage.objects FOR DELETE
USING (
  bucket_id = 'bird-illustrations'
  AND public.user_has_farm_access(public.get_farm_id_from_asset_path(name))
);
