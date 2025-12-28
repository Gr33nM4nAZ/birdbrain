-- Create breed-images storage bucket
INSERT INTO storage.buckets (id, name, public) 
VALUES ('breed-images', 'breed-images', true);

-- Allow public read access to breed images
CREATE POLICY "Public can view breed images"
ON storage.objects FOR SELECT
USING (bucket_id = 'breed-images');

-- Allow authenticated users to upload breed images (for admin functions)
CREATE POLICY "Service can upload breed images"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'breed-images');

-- Allow service to update breed images
CREATE POLICY "Service can update breed images"
ON storage.objects FOR UPDATE
USING (bucket_id = 'breed-images');

-- Allow service to delete breed images
CREATE POLICY "Service can delete breed images"
ON storage.objects FOR DELETE
USING (bucket_id = 'breed-images');