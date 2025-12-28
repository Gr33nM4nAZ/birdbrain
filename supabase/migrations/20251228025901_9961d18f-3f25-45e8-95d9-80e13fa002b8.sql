-- Remove redundant local_bird_id column and add band_color
ALTER TABLE farm_birds DROP COLUMN local_bird_id;
ALTER TABLE farm_birds ADD COLUMN band_color VARCHAR(50);