CREATE OR REPLACE FUNCTION public.handle_new_farm()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_housing_id UUID;
  v_flock_id UUID;
  v_egg_template_id UUID := '3f15c1ed-72ed-409a-a362-6fbd71db3d7e';
  v_feed_template_id UUID := 'c803ba25-704c-4695-badc-db0c7827381c';
  v_health_template_id UUID := 'd711aa39-f480-4377-9c81-23864af8c2de';
  v_age_check_template_id UUID := 'a1b2c3d4-5678-90ab-cdef-111111111111';
BEGIN
    INSERT INTO public.farm_users (farm_id, user_id, role, is_active)
    VALUES (NEW.id, NEW.owner_user_id, 'owner', TRUE);

    INSERT INTO public.housing (farm_id, created_by_user_id, name, type, current_status)
    VALUES (NEW.id, NEW.owner_user_id, 'Main Coop', 'coop', 'in use')
    RETURNING id INTO v_housing_id;

    INSERT INTO public.nesting_boxes (farm_id, housing_id, box_label, created_by_user_id)
    VALUES (NEW.id, v_housing_id, 'Box A1', NEW.owner_user_id);

    INSERT INTO public.flocks (farm_id, created_by_user_id, name, purpose)
    VALUES (NEW.id, NEW.owner_user_id, 'Starter Flock', 'Production')
    RETURNING id INTO v_flock_id;

    INSERT INTO public.farm_duties (
      farm_id, created_by_user_id, template_id, duty_category,
      description, is_recurring, recurrence_pattern, checklist,
      related_asset_type, point_value, estimated_duration_minutes, is_active
    )
    SELECT
      NEW.id, NEW.owner_user_id, v_egg_template_id, gdt.duty_category,
      gdt.description, TRUE, gdt.default_frequency, gdt.default_checklist,
      gdt.related_asset_type, gdt.default_point_value, gdt.estimated_duration_minutes, TRUE
    FROM public.global_duty_templates gdt
    WHERE gdt.id = v_egg_template_id;

    INSERT INTO public.farm_duties (
      farm_id, created_by_user_id, template_id, duty_category,
      description, is_recurring, recurrence_pattern, checklist,
      related_asset_type, point_value, estimated_duration_minutes, is_active
    )
    SELECT
      NEW.id, NEW.owner_user_id, v_feed_template_id, gdt.duty_category,
      gdt.description, TRUE, gdt.default_frequency, gdt.default_checklist,
      gdt.related_asset_type, gdt.default_point_value, gdt.estimated_duration_minutes, TRUE
    FROM public.global_duty_templates gdt
    WHERE gdt.id = v_feed_template_id;

    INSERT INTO public.farm_duties (
      farm_id, created_by_user_id, template_id, duty_category,
      description, is_recurring, recurrence_pattern, checklist,
      related_asset_type, point_value, estimated_duration_minutes, is_active
    )
    SELECT
      NEW.id, NEW.owner_user_id, v_health_template_id, gdt.duty_category,
      gdt.description, TRUE, gdt.default_frequency, gdt.default_checklist,
      gdt.related_asset_type, gdt.default_point_value, gdt.estimated_duration_minutes, TRUE
    FROM public.global_duty_templates gdt
    WHERE gdt.id = v_health_template_id;

    INSERT INTO public.farm_duties (
      farm_id, created_by_user_id, template_id, duty_category,
      description, is_recurring, checklist,
      related_asset_type, point_value, estimated_duration_minutes, is_active,
      trigger_event, custom_name
    )
    SELECT
      NEW.id, NEW.owner_user_id, v_age_check_template_id, gdt.duty_category,
      gdt.description, FALSE, gdt.default_checklist,
      gdt.related_asset_type, gdt.default_point_value, gdt.estimated_duration_minutes, TRUE,
      'CHICK_GRADUATED', gdt.template_name
    FROM public.global_duty_templates gdt
    WHERE gdt.id = v_age_check_template_id;

    RETURN NEW;
END;
$function$;