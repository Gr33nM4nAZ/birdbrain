-- Add traceability columns to existing eggs table
ALTER TABLE public.eggs
ADD COLUMN IF NOT EXISTS guessed_farm_breed_id UUID REFERENCES public.farm_breeds(id),
ADD COLUMN IF NOT EXISTS guessed_bird_id UUID REFERENCES public.farm_birds(id),
ADD COLUMN IF NOT EXISTS carton_slot_number INTEGER,
ADD COLUMN IF NOT EXISTS incubation_batch_id UUID;

COMMENT ON COLUMN public.eggs.guessed_farm_breed_id IS 'System-guessed breed based on shell color and location';
COMMENT ON COLUMN public.eggs.guessed_bird_id IS 'System-guessed bird if only one bird in location lays this color';
COMMENT ON COLUMN public.eggs.carton_slot_number IS 'Slot position within the carton';
COMMENT ON COLUMN public.eggs.incubation_batch_id IS 'Link to incubation batch (no FK constraint per spec)';

-- Add Mad-Lib columns to existing social_share_templates table
ALTER TABLE public.social_share_templates
ADD COLUMN IF NOT EXISTS template_type VARCHAR(50),
ADD COLUMN IF NOT EXISTS template_text TEXT,
ADD COLUMN IF NOT EXISTS required_fields JSONB DEFAULT '[]',
ADD COLUMN IF NOT EXISTS farm_id UUID REFERENCES public.farms(id) ON DELETE CASCADE;

-- Update existing templates with Mad-Lib text
UPDATE public.social_share_templates 
SET template_type = 'first_egg',
    template_text = 'It''s a big day on the farm! [FARM_NAME]''s [BIRD_NAME] just laid her first [EGG_COLOR] egg! She''s a [BREED_NAME] and we''re so proud! #FirstEgg #BirdBrainFarmHub',
    required_fields = '["farm_name", "bird_name", "egg_color", "breed_name"]'::jsonb
WHERE template_key = 'bird_trading_card';

UPDATE public.social_share_templates 
SET template_type = 'hatch_reveal',
    template_text = 'They''re here! [TOTAL_HATCHED] little [BREED_NAME] babies just hatched! [HATCH_RATE]% hatch rate. #HatchDay #BirdBrainFarmHub',
    required_fields = '["total_hatched", "breed_name", "hatch_rate"]'::jsonb
WHERE template_key = 'hatch_announcement';

UPDATE public.social_share_templates 
SET template_type = 'for_sale',
    template_text = 'Ready for a new home! We have [QUANTITY] [BREED_NAME] chicks for sale at $[PRICE] each. They hatch on [HATCH_DATE]! DM us to reserve yours! #ChicksForSale',
    required_fields = '["quantity", "breed_name", "price", "hatch_date"]'::jsonb
WHERE template_key = 'sale_listing';

UPDATE public.social_share_templates 
SET template_type = 'new_bird',
    template_text = 'Welcome to the flock! Meet [BIRD_NAME], our newest [BREED_NAME]! Can''t wait to see what this [COLOR_DESCRIPTION] beauty brings to our farm! #NewBird #BirdBrainFarmHub',
    required_fields = '["bird_name", "breed_name", "color_description"]'::jsonb
WHERE template_key = 'farm_stats';

-- Insert first_egg template if it doesn't exist
INSERT INTO public.social_share_templates (template_key, template_name, template_type, template_text, required_fields, description, sort_order)
SELECT 'first_egg_celebration', 'First Egg Celebration', 'first_egg', 
       'It''s a big day on the farm! [FARM_NAME]''s [BIRD_NAME] just laid her first [EGG_COLOR] egg! She''s a [BREED_NAME] and we''re so proud! #FirstEgg #BirdBrainFarmHub',
       '["farm_name", "bird_name", "egg_color", "breed_name"]'::jsonb,
       'Celebrate when a bird lays her first egg', 5
WHERE NOT EXISTS (SELECT 1 FROM public.social_share_templates WHERE template_key = 'first_egg_celebration');

-- Insert new_bird template if it doesn't exist
INSERT INTO public.social_share_templates (template_key, template_name, template_type, template_text, required_fields, description, sort_order)
SELECT 'new_bird_welcome', 'New Bird Welcome', 'new_bird',
       'Welcome to the flock! Meet [BIRD_NAME], our newest [BREED_NAME]! Can''t wait to see what this [COLOR_DESCRIPTION] beauty brings to our farm! #NewBird #BirdBrainFarmHub',
       '["bird_name", "breed_name", "color_description"]'::jsonb,
       'Welcome a new bird to the farm', 6
WHERE NOT EXISTS (SELECT 1 FROM public.social_share_templates WHERE template_key = 'new_bird_welcome');