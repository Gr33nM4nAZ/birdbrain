-- Add destination column to cartons for purpose-based carton workflow
-- This simplifies voice commands by allowing cartons to have a default purpose
-- Eggs added to a carton automatically inherit its destination

ALTER TABLE cartons 
ADD COLUMN IF NOT EXISTS destination VARCHAR(20) DEFAULT 'sale' 
CHECK (destination IN ('sale', 'incubation', 'farm_consumption'));

-- Migrate existing boolean flags to the new destination column
UPDATE cartons 
SET destination = CASE 
  WHEN is_for_incubation = true THEN 'incubation'
  WHEN is_for_sale = true THEN 'sale'
  ELSE 'sale'
END
WHERE destination IS NULL OR destination = 'sale';

-- Add comment for documentation
COMMENT ON COLUMN cartons.destination IS 'Purpose of eggs in this carton: sale, incubation, or farm_consumption. Eggs inherit this destination when added.';