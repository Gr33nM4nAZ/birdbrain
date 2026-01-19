-- Add position_x and position_y columns to bird_profile_media for focal point control
ALTER TABLE bird_profile_media
ADD COLUMN IF NOT EXISTS position_x INTEGER DEFAULT 50,
ADD COLUMN IF NOT EXISTS position_y INTEGER DEFAULT 50;

-- Add comment for documentation
COMMENT ON COLUMN bird_profile_media.position_x IS 'Horizontal focal point (0-100, 50 = center)';
COMMENT ON COLUMN bird_profile_media.position_y IS 'Vertical focal point (0-100, 50 = center)';