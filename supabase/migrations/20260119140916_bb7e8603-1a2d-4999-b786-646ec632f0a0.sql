-- Add zoom column to bird_profile_media table
ALTER TABLE public.bird_profile_media 
ADD COLUMN IF NOT EXISTS zoom INTEGER DEFAULT 100;