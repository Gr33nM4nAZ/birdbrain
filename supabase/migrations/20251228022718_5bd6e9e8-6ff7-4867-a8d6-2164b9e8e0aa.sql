-- Create bird-profile-photos storage bucket
INSERT INTO storage.buckets (id, name, public) 
VALUES ('bird-profile-photos', 'bird-profile-photos', true)
ON CONFLICT (id) DO NOTHING;

-- Public read access for bird profile photos
CREATE POLICY "Public can view bird profile photos"
ON storage.objects FOR SELECT
USING (bucket_id = 'bird-profile-photos');

-- Authenticated upload access for bird profile photos
CREATE POLICY "Authenticated users can upload bird photos"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'bird-profile-photos' AND auth.role() = 'authenticated');

-- Users can update their own uploads
CREATE POLICY "Users can update bird photos"
ON storage.objects FOR UPDATE
USING (bucket_id = 'bird-profile-photos' AND auth.role() = 'authenticated');

-- Users can delete their own uploads
CREATE POLICY "Users can delete bird photos"
ON storage.objects FOR DELETE
USING (bucket_id = 'bird-profile-photos' AND auth.role() = 'authenticated');