
-- Create a trigger to prevent future out-of-range slot assignments
CREATE OR REPLACE FUNCTION public.validate_egg_slot_number()
RETURNS TRIGGER AS $$
DECLARE
  carton_capacity INTEGER;
BEGIN
  IF NEW.carton_slot_number IS NOT NULL AND NEW.carton_id IS NOT NULL THEN
    SELECT capacity_eggs INTO carton_capacity
    FROM cartons
    WHERE id = NEW.carton_id;

    IF carton_capacity IS NOT NULL AND NEW.carton_slot_number > carton_capacity THEN
      RAISE EXCEPTION 'carton_slot_number (%) exceeds carton capacity (%)', NEW.carton_slot_number, carton_capacity;
    END IF;

    IF NEW.carton_slot_number < 1 THEN
      RAISE EXCEPTION 'carton_slot_number must be >= 1, got %', NEW.carton_slot_number;
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

DROP TRIGGER IF EXISTS validate_egg_slot_before_insert_update ON public.eggs;

CREATE TRIGGER validate_egg_slot_before_insert_update
BEFORE INSERT OR UPDATE ON public.eggs
FOR EACH ROW
EXECUTE FUNCTION public.validate_egg_slot_number();
