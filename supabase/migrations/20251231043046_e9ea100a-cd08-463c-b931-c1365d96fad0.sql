-- Create sale_items table for multi-item sales
CREATE TABLE public.sale_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  farm_id UUID NOT NULL REFERENCES public.farms(id) ON DELETE CASCADE,
  sale_id UUID NOT NULL REFERENCES public.sales_log(id) ON DELETE CASCADE,
  item_type VARCHAR NOT NULL,
  item_description TEXT,
  related_bird_id UUID REFERENCES public.farm_birds(id) ON DELETE SET NULL,
  related_carton_id UUID REFERENCES public.cartons(id) ON DELETE SET NULL,
  quantity INTEGER NOT NULL DEFAULT 1,
  price_per_unit NUMERIC(10,2) NOT NULL,
  line_total NUMERIC(10,2) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Add is_multi_item flag to sales_log
ALTER TABLE public.sales_log ADD COLUMN is_multi_item BOOLEAN DEFAULT false;

-- Enable RLS on sale_items
ALTER TABLE public.sale_items ENABLE ROW LEVEL SECURITY;

-- RLS policies for sale_items
CREATE POLICY "Users can view sale items from their farms"
ON public.sale_items FOR SELECT
USING (user_has_farm_access(farm_id));

CREATE POLICY "Users can create sale items for their farms"
ON public.sale_items FOR INSERT
WITH CHECK (user_owns_farm(farm_id));

CREATE POLICY "Users can update sale items from their farms"
ON public.sale_items FOR UPDATE
USING (user_owns_farm(farm_id));

CREATE POLICY "Users can delete sale items from their farms"
ON public.sale_items FOR DELETE
USING (user_owns_farm(farm_id));