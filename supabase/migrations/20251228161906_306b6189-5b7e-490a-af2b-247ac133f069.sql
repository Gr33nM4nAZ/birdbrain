-- Create flock_media table for flock photos
CREATE TABLE public.flock_media (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    flock_id UUID NOT NULL REFERENCES flocks(id) ON DELETE CASCADE,
    farm_id UUID NOT NULL REFERENCES farms(id) ON DELETE CASCADE,
    uploaded_by_user_id UUID NOT NULL,
    media_type VARCHAR(20) NOT NULL DEFAULT 'photo',
    storage_url TEXT NOT NULL,
    is_primary BOOLEAN NOT NULL DEFAULT FALSE,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Enable Row Level Security
ALTER TABLE public.flock_media ENABLE ROW LEVEL SECURITY;

-- RLS policies
CREATE POLICY "Users can view flock media from their farms" 
ON public.flock_media 
FOR SELECT 
USING (user_owns_farm(farm_id));

CREATE POLICY "Users can create flock media for their farms" 
ON public.flock_media 
FOR INSERT 
WITH CHECK (user_owns_farm(farm_id));

CREATE POLICY "Users can update flock media from their farms" 
ON public.flock_media 
FOR UPDATE 
USING (user_owns_farm(farm_id));

CREATE POLICY "Users can delete flock media from their farms" 
ON public.flock_media 
FOR DELETE 
USING (user_owns_farm(farm_id));