-- Create incubator_media table for storing incubator photos
CREATE TABLE public.incubator_media (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  incubator_id UUID NOT NULL REFERENCES public.incubators(id) ON DELETE CASCADE,
  farm_id UUID NOT NULL REFERENCES public.farms(id) ON DELETE CASCADE,
  uploaded_by_user_id UUID NOT NULL,
  media_type VARCHAR(50) NOT NULL DEFAULT 'image',
  storage_url TEXT NOT NULL,
  is_primary BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.incubator_media ENABLE ROW LEVEL SECURITY;

-- RLS Policies for incubator_media
CREATE POLICY "Users can view incubator media for their farms"
  ON public.incubator_media
  FOR SELECT
  USING (
    farm_id IN (
      SELECT farm_id FROM public.farm_users WHERE user_id = auth.uid() AND is_active = true
    )
  );

CREATE POLICY "Users can insert incubator media for their farms"
  ON public.incubator_media
  FOR INSERT
  WITH CHECK (
    farm_id IN (
      SELECT farm_id FROM public.farm_users WHERE user_id = auth.uid() AND is_active = true
    )
  );

CREATE POLICY "Users can update incubator media for their farms"
  ON public.incubator_media
  FOR UPDATE
  USING (
    farm_id IN (
      SELECT farm_id FROM public.farm_users WHERE user_id = auth.uid() AND is_active = true
    )
  );

CREATE POLICY "Users can delete incubator media for their farms"
  ON public.incubator_media
  FOR DELETE
  USING (
    farm_id IN (
      SELECT farm_id FROM public.farm_users WHERE user_id = auth.uid() AND is_active = true
    )
  );

-- Create index for faster lookups
CREATE INDEX idx_incubator_media_incubator_id ON public.incubator_media(incubator_id);
CREATE INDEX idx_incubator_media_farm_id ON public.incubator_media(farm_id);