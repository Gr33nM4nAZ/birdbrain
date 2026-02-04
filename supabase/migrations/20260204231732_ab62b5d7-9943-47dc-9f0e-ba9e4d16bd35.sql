-- Drop the existing constraint
ALTER TABLE qr_codes DROP CONSTRAINT qr_codes_asset_type_check;

-- Add updated constraint with EGG_COLLECTION
ALTER TABLE qr_codes ADD CONSTRAINT qr_codes_asset_type_check 
CHECK (asset_type = ANY (ARRAY[
  'NESTING_BOX'::text, 
  'HOUSING'::text, 
  'BIRD'::text, 
  'FLOCK'::text, 
  'INCUBATOR'::text, 
  'BROODER'::text, 
  'FEED_STATION'::text, 
  'WATER_STATION'::text,
  'EGG_COLLECTION'::text
]));