-- Table for physical feed and water stations on the farm
CREATE TABLE feed_water_stations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  farm_id UUID NOT NULL REFERENCES farms(id) ON DELETE CASCADE,
  station_type TEXT NOT NULL CHECK (station_type IN ('FEED', 'WATER')),
  name TEXT NOT NULL,
  location_description TEXT,
  housing_id UUID REFERENCES housing(id) ON DELETE SET NULL,
  notes TEXT,
  created_by_user_id UUID NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE feed_water_stations ENABLE ROW LEVEL SECURITY;

-- RLS policies (farm members can manage stations)
CREATE POLICY "Farm members can view stations"
  ON feed_water_stations FOR SELECT
  USING (public.user_has_farm_access(farm_id));

CREATE POLICY "Farm members can create stations"
  ON feed_water_stations FOR INSERT
  WITH CHECK (public.user_has_farm_access(farm_id));

CREATE POLICY "Farm members can update stations"
  ON feed_water_stations FOR UPDATE
  USING (public.user_has_farm_access(farm_id));

CREATE POLICY "Farm members can delete stations"
  ON feed_water_stations FOR DELETE
  USING (public.user_has_farm_access(farm_id));

-- Trigger for updated_at
CREATE TRIGGER update_feed_water_stations_updated_at
  BEFORE UPDATE ON feed_water_stations
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();