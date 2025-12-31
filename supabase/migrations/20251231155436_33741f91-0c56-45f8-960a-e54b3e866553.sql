-- Allow public to view breed info for publicly shared birds
CREATE POLICY "Anyone can view breeds for publicly shared birds"
ON public.farm_breeds FOR SELECT TO anon, authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.farm_birds 
    WHERE farm_birds.farm_breed_id = farm_breeds.id 
    AND farm_birds.is_publicly_shareable = true
  )
);

-- Allow anonymous access to global breeds (reference data)
CREATE POLICY "Anyone can view global breeds public"
ON public.global_breeds FOR SELECT TO anon
USING (true);

-- Allow public to view media for publicly shared birds
CREATE POLICY "Anyone can view media for publicly shared birds"
ON public.bird_profile_media FOR SELECT TO anon, authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.farm_birds 
    WHERE farm_birds.id = bird_profile_media.bird_id 
    AND farm_birds.is_publicly_shareable = true
  )
);

-- Allow public to view flock media for publicly shared flocks
CREATE POLICY "Anyone can view media for publicly shared flocks"
ON public.flock_media FOR SELECT TO anon, authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.flocks 
    WHERE flocks.id = flock_media.flock_id 
    AND flocks.is_publicly_shareable = true
  )
);

-- Allow public to view farm name for publicly shared birds/flocks
CREATE POLICY "Anyone can view farms for publicly shared content"
ON public.farms FOR SELECT TO anon, authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.farm_birds 
    WHERE farm_birds.farm_id = farms.id 
    AND farm_birds.is_publicly_shareable = true
  )
  OR
  EXISTS (
    SELECT 1 FROM public.flocks 
    WHERE flocks.farm_id = farms.id 
    AND flocks.is_publicly_shareable = true
  )
);

-- Allow public to view housing for publicly shared flocks
CREATE POLICY "Anyone can view housing for publicly shared flocks"
ON public.housing FOR SELECT TO anon, authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.flocks 
    WHERE flocks.housing_id = housing.id 
    AND flocks.is_publicly_shareable = true
  )
);