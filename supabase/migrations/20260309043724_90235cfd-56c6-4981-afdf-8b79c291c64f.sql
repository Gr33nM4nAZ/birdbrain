-- Add trigger columns to farm_duties
ALTER TABLE public.farm_duties
ADD COLUMN IF NOT EXISTS trigger_event TEXT,
ADD COLUMN IF NOT EXISTS trigger_duration_days INTEGER;

-- Create function to handle bird health changes
CREATE OR REPLACE FUNCTION public.handle_bird_health_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_duty RECORD;
  v_day_offset INTEGER;
  v_scheduled_date DATE;
BEGIN
  -- When bird becomes sick
  IF NEW.health_status = 'sick' AND (OLD.health_status IS NULL OR OLD.health_status != 'sick') THEN
    -- Find all farm duties with BIRD_SICK trigger
    FOR v_duty IN 
      SELECT id, trigger_duration_days, farm_id
      FROM public.farm_duties
      WHERE farm_id = NEW.farm_id
        AND trigger_event = 'BIRD_SICK'
        AND is_active = TRUE
    LOOP
      -- Create duty instances for each day
      FOR v_day_offset IN 0..(COALESCE(v_duty.trigger_duration_days, 7) - 1) LOOP
        v_scheduled_date := CURRENT_DATE + v_day_offset;
        
        INSERT INTO public.duty_instances (
          farm_id, duty_id, scheduled_for_date, status, 
          related_bird_id, notes
        ) VALUES (
          v_duty.farm_id, v_duty.id, v_scheduled_date, 'pending',
          NEW.id, 'Auto-created: Bird marked as sick'
        );
      END LOOP;
    END LOOP;
  END IF;
  
  -- When bird heals
  IF NEW.health_status = 'healthy' AND OLD.health_status = 'sick' THEN
    -- Find all farm duties with BIRD_HEALS trigger
    FOR v_duty IN 
      SELECT id, farm_id
      FROM public.farm_duties
      WHERE farm_id = NEW.farm_id
        AND trigger_event = 'BIRD_HEALS'
        AND is_active = TRUE
    LOOP
      -- Create single duty instance for recovery confirmation
      INSERT INTO public.duty_instances (
        farm_id, duty_id, scheduled_for_date, status,
        related_bird_id, notes
      ) VALUES (
        v_duty.farm_id, v_duty.id, CURRENT_DATE, 'pending',
        NEW.id, 'Auto-created: Bird recovered from illness'
      );
    END LOOP;
  END IF;
  
  RETURN NEW;
END;
$$;

-- Create trigger on farm_birds for health changes
DROP TRIGGER IF EXISTS trigger_bird_health_change ON public.farm_birds;
CREATE TRIGGER trigger_bird_health_change
  AFTER UPDATE OF health_status ON public.farm_birds
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_bird_health_change();

-- Create function to handle incubation batch creation
CREATE OR REPLACE FUNCTION public.handle_incubation_batch_created()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_duty RECORD;
  v_day_offset INTEGER;
  v_scheduled_date DATE;
  v_incubation_days INTEGER;
BEGIN
  -- Calculate incubation period (default 21 days for chickens)
  v_incubation_days := COALESCE(
    (SELECT incubation_period_days FROM public.incubators WHERE id = NEW.incubator_id),
    21
  );
  
  -- Find all farm duties with INCUBATION_BATCH_CREATED trigger
  FOR v_duty IN 
    SELECT id, trigger_duration_days, farm_id
    FROM public.farm_duties
    WHERE farm_id = NEW.farm_id
      AND trigger_event = 'INCUBATION_BATCH_CREATED'
      AND is_active = TRUE
  LOOP
    -- Use duty's duration or incubation period
    FOR v_day_offset IN 0..(COALESCE(v_duty.trigger_duration_days, v_incubation_days) - 1) LOOP
      v_scheduled_date := NEW.start_date::DATE + v_day_offset;
      
      INSERT INTO public.duty_instances (
        farm_id, duty_id, scheduled_for_date, status,
        related_batch_id, related_incubator_id, notes
      ) VALUES (
        v_duty.farm_id, v_duty.id, v_scheduled_date, 'pending',
        NEW.id, NEW.incubator_id, 'Auto-created: Incubation batch started'
      );
    END LOOP;
  END LOOP;
  
  RETURN NEW;
END;
$$;

-- Create trigger on incubation_batches for new batches
DROP TRIGGER IF EXISTS trigger_incubation_batch_created ON public.incubation_batches;
CREATE TRIGGER trigger_incubation_batch_created
  AFTER INSERT ON public.incubation_batches
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_incubation_batch_created();

-- Create function to handle brooder batch creation
CREATE OR REPLACE FUNCTION public.handle_brooder_batch_started()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_duty RECORD;
  v_day_offset INTEGER;
  v_scheduled_date DATE;
  v_brooding_days INTEGER;
BEGIN
  -- Default brooding period is 6 weeks (42 days)
  v_brooding_days := 42;
  
  -- Find all farm duties with BROODER_BATCH_STARTED trigger
  FOR v_duty IN 
    SELECT id, trigger_duration_days, farm_id
    FROM public.farm_duties
    WHERE farm_id = NEW.farm_id
      AND trigger_event = 'BROODER_BATCH_STARTED'
      AND is_active = TRUE
  LOOP
    -- Use duty's duration or default brooding period
    FOR v_day_offset IN 0..(COALESCE(v_duty.trigger_duration_days, v_brooding_days) - 1) LOOP
      v_scheduled_date := NEW.start_date::DATE + v_day_offset;
      
      INSERT INTO public.duty_instances (
        farm_id, duty_id, scheduled_for_date, status,
        related_brooder_id, notes
      ) VALUES (
        v_duty.farm_id, v_duty.id, v_scheduled_date, 'pending',
        NEW.brooder_id, 'Auto-created: Brooder batch started'
      );
    END LOOP;
  END LOOP;
  
  RETURN NEW;
END;
$$;

-- Create trigger on brooder_batches for new batches
DROP TRIGGER IF EXISTS trigger_brooder_batch_started ON public.brooder_batches;
CREATE TRIGGER trigger_brooder_batch_started
  AFTER INSERT ON public.brooder_batches
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_brooder_batch_started();