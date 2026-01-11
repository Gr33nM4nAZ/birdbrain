-- Create storage bucket for caching generated card preview images
INSERT INTO storage.buckets (id, name, public)
VALUES ('share_previews', 'share_previews', true)
ON CONFLICT (id) DO NOTHING;

-- Allow public read access for share preview images
CREATE POLICY "Share previews are publicly accessible"
ON storage.objects FOR SELECT
USING (bucket_id = 'share_previews');

-- Allow service role to insert/update share previews
CREATE POLICY "Allow insert to share_previews"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'share_previews');

CREATE POLICY "Allow update on share_previews"
ON storage.objects FOR UPDATE
USING (bucket_id = 'share_previews');