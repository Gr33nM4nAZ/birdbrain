-- Create eggs table for tracking individual eggs with carton-first workflow
CREATE TABLE public.eggs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    farm_id UUID NOT NULL REFERENCES public.farms(id) ON DELETE CASCADE,
    bird_id UUID REFERENCES public.farm_birds(id) ON DELETE SET NULL,
    nesting_box_id UUID REFERENCES public.nesting_boxes(id) ON DELETE SET NULL,
    carton_id UUID NOT NULL REFERENCES public.cartons(id) ON DELETE CASCADE,
    shell_color VARCHAR(50) NOT NULL,
    egg_size VARCHAR(30),
    weight_g NUMERIC(5,2),
    laid_date DATE NOT NULL DEFAULT CURRENT_DATE,
    collected_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    status VARCHAR(30) NOT NULL DEFAULT 'in_carton',
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Enable RLS
ALTER TABLE public.eggs ENABLE ROW LEVEL SECURITY;

-- Create RLS policies using user_owns_farm function
CREATE POLICY "Users can view eggs from their farms"
ON public.eggs
FOR SELECT
USING (user_owns_farm(farm_id));

CREATE POLICY "Users can create eggs for their farms"
ON public.eggs
FOR INSERT
WITH CHECK (user_owns_farm(farm_id));

CREATE POLICY "Users can update eggs from their farms"
ON public.eggs
FOR UPDATE
USING (user_owns_farm(farm_id));

CREATE POLICY "Users can delete eggs from their farms"
ON public.eggs
FOR DELETE
USING (user_owns_farm(farm_id));

-- Add trigger for updated_at
CREATE TRIGGER update_eggs_updated_at
BEFORE UPDATE ON public.eggs
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Add index for common queries
CREATE INDEX idx_eggs_farm_id ON public.eggs(farm_id);
CREATE INDEX idx_eggs_carton_id ON public.eggs(carton_id);
CREATE INDEX idx_eggs_nesting_box_id ON public.eggs(nesting_box_id);
CREATE INDEX idx_eggs_laid_date ON public.eggs(laid_date);