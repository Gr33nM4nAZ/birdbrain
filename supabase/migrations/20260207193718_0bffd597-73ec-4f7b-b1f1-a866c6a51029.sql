-- First, assign slot numbers to ALL eggs in cartons (including those with NULL slots)
-- This ensures every egg has a unique slot number within its carton
WITH ranked_eggs AS (
  SELECT 
    id,
    carton_id,
    ROW_NUMBER() OVER (PARTITION BY carton_id ORDER BY COALESCE(carton_slot_number, 999999), created_at) as new_slot
  FROM eggs
  WHERE carton_id IS NOT NULL
)
UPDATE eggs e
SET carton_slot_number = r.new_slot
FROM ranked_eggs r
WHERE e.id = r.id;

-- Clean up duplicate carton numbers by renaming them with unique suffixes
WITH duplicate_cartons AS (
  SELECT 
    id,
    farm_id,
    carton_number,
    ROW_NUMBER() OVER (PARTITION BY farm_id, carton_number ORDER BY created_at) as rn
  FROM cartons
)
UPDATE cartons c
SET carton_number = c.carton_number || '-' || d.rn
FROM duplicate_cartons d
WHERE c.id = d.id AND d.rn > 1;

-- Add unique constraint for slot numbers per carton (excluding NULLs which shouldn't exist now)
ALTER TABLE eggs 
ADD CONSTRAINT eggs_carton_slot_unique 
UNIQUE (carton_id, carton_slot_number);

-- Add unique constraint for carton numbers per farm
ALTER TABLE cartons
ADD CONSTRAINT cartons_farm_number_unique
UNIQUE (farm_id, carton_number);