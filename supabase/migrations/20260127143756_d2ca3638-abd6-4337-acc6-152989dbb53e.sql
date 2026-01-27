-- Create station_media table for photos and videos
CREATE TABLE public.station_media (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  station_id UUID NOT NULL REFERENCES public.feed_water_stations(id) ON DELETE CASCADE,
  farm_id UUID NOT NULL REFERENCES public.farms(id) ON DELETE CASCADE,
  media_type TEXT NOT NULL CHECK (media_type IN ('photo', 'video')),
  storage_url TEXT NOT NULL,
  position_x NUMERIC DEFAULT 50,
  position_y NUMERIC DEFAULT 50,
  zoom NUMERIC DEFAULT 100,
  is_primary BOOLEAN DEFAULT false,
  sort_order INTEGER DEFAULT 0,
  uploaded_by_user_id UUID NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.station_media ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view station media for their farms"
ON public.station_media FOR SELECT
USING (public.user_has_farm_access(farm_id));

CREATE POLICY "Users with permissions can insert station media"
ON public.station_media FOR INSERT
WITH CHECK (public.user_has_media_permission(farm_id));

CREATE POLICY "Users with permissions can update station media"
ON public.station_media FOR UPDATE
USING (public.user_has_media_permission(farm_id));

CREATE POLICY "Users with permissions can delete station media"
ON public.station_media FOR DELETE
USING (public.user_has_media_permission(farm_id));

-- Add trigger for updated_at
CREATE TRIGGER update_station_media_updated_at
BEFORE UPDATE ON public.station_media
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Create index for faster lookups
CREATE INDEX idx_station_media_station_id ON public.station_media(station_id);
CREATE INDEX idx_station_media_farm_id ON public.station_media(farm_id);