-- MODULE 1: BIRDBRAIN CORE ASSETS, BREED DATA, AND MEDIA (THE FOUNDATION)

-- 1. User Profiles (linked to auth.users)
CREATE TABLE public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email VARCHAR(255) NOT NULL,
    full_name VARCHAR(255),
    avatar_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own profile" ON public.profiles
    FOR SELECT USING (auth.uid() = id);

CREATE POLICY "Users can update their own profile" ON public.profiles
    FOR UPDATE USING (auth.uid() = id);

CREATE POLICY "Users can insert their own profile" ON public.profiles
    FOR INSERT WITH CHECK (auth.uid() = id);

-- Function to handle new user creation
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
    INSERT INTO public.profiles (id, email, full_name)
    VALUES (new.id, new.email, new.raw_user_meta_data ->> 'full_name');
    RETURN new;
END;
$$;

CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 2. Farms Table
CREATE TABLE public.farms (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    farm_name VARCHAR(255) NOT NULL,
    description TEXT,
    location TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE public.farms ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own farms" ON public.farms
    FOR SELECT USING (auth.uid() = owner_user_id);

CREATE POLICY "Users can create farms" ON public.farms
    FOR INSERT WITH CHECK (auth.uid() = owner_user_id);

CREATE POLICY "Users can update their own farms" ON public.farms
    FOR UPDATE USING (auth.uid() = owner_user_id);

CREATE POLICY "Users can delete their own farms" ON public.farms
    FOR DELETE USING (auth.uid() = owner_user_id);

-- 3. Global Breeds Catalog (read-only for all authenticated users)
CREATE TABLE public.global_breeds (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    -- Core Identity
    common_name VARCHAR(100) NOT NULL UNIQUE,
    scientific_name VARCHAR(100),
    species_group VARCHAR(50) NOT NULL,
    registry_standard VARCHAR(100),
    origin_region VARCHAR(100),
    primary_purpose VARCHAR(100),
    conservation_status VARCHAR(50),
    -- Appearance and Morphology
    standard_size_class VARCHAR(50),
    recognized_color_varieties TEXT,
    avg_male_weight_kg NUMERIC(5, 2),
    avg_female_weight_kg NUMERIC(5, 2),
    body_shape_notes TEXT,
    -- Production Traits
    egg_production_category VARCHAR(50),
    eggs_per_year_estimate INTEGER,
    egg_size VARCHAR(50),
    egg_shell_color VARCHAR(100),
    age_at_first_lay_weeks INTEGER,
    broodiness_tendency VARCHAR(50),
    growth_rate_category VARCHAR(50),
    typical_processing_age_weeks INTEGER,
    incubation_period_days INTEGER,
    -- Temperament and Management
    temperament_summary TEXT,
    beginner_friendly BOOLEAN DEFAULT FALSE,
    child_friendly BOOLEAN DEFAULT FALSE,
    confinement_tolerance VARCHAR(50),
    foraging_ability VARCHAR(50),
    noise_level VARCHAR(50),
    flight_ability VARCHAR(50),
    recommended_min_space_sqft_per_bird NUMERIC(5, 2),
    -- Climate and Environment
    heat_tolerance VARCHAR(50),
    cold_tolerance VARCHAR(50),
    humidity_sensitivity VARCHAR(50),
    ideal_climate_notes TEXT,
    -- Health and Care
    general_hardiness VARCHAR(50),
    known_health_issues TEXT,
    common_behavior_problems TEXT,
    diet_notes TEXT,
    enrichment_requirements TEXT,
    -- Breeding and Lineage
    fertility_tendency VARCHAR(50),
    hatchability_tendency VARCHAR(50),
    ideal_male_to_female_ratio VARCHAR(50),
    parenting_behavior VARCHAR(50),
    strain_type VARCHAR(50),
    -- Social and Community Metadata
    default_tags TEXT,
    avg_user_rating_temperament NUMERIC(2, 1),
    avg_user_rating_hardiness NUMERIC(2, 1),
    avg_user_rating_productivity NUMERIC(2, 1),
    tips_count INTEGER DEFAULT 0,
    image_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE public.global_breeds ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view global breeds" ON public.global_breeds
    FOR SELECT TO authenticated USING (true);

-- 4. Farm Breeds (farm-specific customizations)
CREATE TABLE public.farm_breeds (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    farm_id UUID NOT NULL REFERENCES public.farms(id) ON DELETE CASCADE,
    global_breed_id UUID REFERENCES public.global_breeds(id) ON DELETE SET NULL,
    local_name VARCHAR(100),
    notes TEXT,
    is_custom BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (farm_id, global_breed_id),
    UNIQUE (farm_id, local_name)
);

ALTER TABLE public.farm_breeds ENABLE ROW LEVEL SECURITY;

-- Helper function to check farm ownership
CREATE OR REPLACE FUNCTION public.user_owns_farm(farm_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.farms
        WHERE id = farm_id AND owner_user_id = auth.uid()
    )
$$;

CREATE POLICY "Users can view breeds from their farms" ON public.farm_breeds
    FOR SELECT USING (public.user_owns_farm(farm_id));

CREATE POLICY "Users can create breeds for their farms" ON public.farm_breeds
    FOR INSERT WITH CHECK (public.user_owns_farm(farm_id));

CREATE POLICY "Users can update breeds from their farms" ON public.farm_breeds
    FOR UPDATE USING (public.user_owns_farm(farm_id));

CREATE POLICY "Users can delete breeds from their farms" ON public.farm_breeds
    FOR DELETE USING (public.user_owns_farm(farm_id));

-- 5. Housing
CREATE TABLE public.housing (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    farm_id UUID NOT NULL REFERENCES public.farms(id) ON DELETE CASCADE,
    created_by_user_id UUID NOT NULL REFERENCES auth.users(id),
    name VARCHAR(100) NOT NULL,
    type VARCHAR(50) NOT NULL,
    location_description TEXT,
    capacity_notes TEXT,
    current_status VARCHAR(50) NOT NULL DEFAULT 'in use',
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE public.housing ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view housing from their farms" ON public.housing
    FOR SELECT USING (public.user_owns_farm(farm_id));

CREATE POLICY "Users can create housing for their farms" ON public.housing
    FOR INSERT WITH CHECK (public.user_owns_farm(farm_id));

CREATE POLICY "Users can update housing from their farms" ON public.housing
    FOR UPDATE USING (public.user_owns_farm(farm_id));

CREATE POLICY "Users can delete housing from their farms" ON public.housing
    FOR DELETE USING (public.user_owns_farm(farm_id));

-- 6. Flocks
CREATE TABLE public.flocks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    farm_id UUID NOT NULL REFERENCES public.farms(id) ON DELETE CASCADE,
    created_by_user_id UUID NOT NULL REFERENCES auth.users(id),
    name VARCHAR(100) NOT NULL,
    purpose VARCHAR(50),
    primary_species_group VARCHAR(50),
    housing_id UUID REFERENCES public.housing(id) ON DELETE SET NULL,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE public.flocks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view flocks from their farms" ON public.flocks
    FOR SELECT USING (public.user_owns_farm(farm_id));

CREATE POLICY "Users can create flocks for their farms" ON public.flocks
    FOR INSERT WITH CHECK (public.user_owns_farm(farm_id));

CREATE POLICY "Users can update flocks from their farms" ON public.flocks
    FOR UPDATE USING (public.user_owns_farm(farm_id));

CREATE POLICY "Users can delete flocks from their farms" ON public.flocks
    FOR DELETE USING (public.user_owns_farm(farm_id));

-- 7. Nesting Boxes
CREATE TABLE public.nesting_boxes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    housing_id UUID NOT NULL REFERENCES public.housing(id) ON DELETE CASCADE,
    farm_id UUID NOT NULL REFERENCES public.farms(id) ON DELETE CASCADE,
    name_or_number VARCHAR(50) NOT NULL,
    location_description TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE public.nesting_boxes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view nesting boxes from their farms" ON public.nesting_boxes
    FOR SELECT USING (public.user_owns_farm(farm_id));

CREATE POLICY "Users can create nesting boxes for their farms" ON public.nesting_boxes
    FOR INSERT WITH CHECK (public.user_owns_farm(farm_id));

CREATE POLICY "Users can update nesting boxes from their farms" ON public.nesting_boxes
    FOR UPDATE USING (public.user_owns_farm(farm_id));

CREATE POLICY "Users can delete nesting boxes from their farms" ON public.nesting_boxes
    FOR DELETE USING (public.user_owns_farm(farm_id));

-- 8. Cartons
CREATE TABLE public.cartons (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    farm_id UUID NOT NULL REFERENCES public.farms(id) ON DELETE CASCADE,
    carton_number VARCHAR(50) NOT NULL,
    capacity_eggs INTEGER NOT NULL,
    location_description TEXT,
    status VARCHAR(50) NOT NULL DEFAULT 'open',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (farm_id, carton_number)
);

ALTER TABLE public.cartons ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view cartons from their farms" ON public.cartons
    FOR SELECT USING (public.user_owns_farm(farm_id));

CREATE POLICY "Users can create cartons for their farms" ON public.cartons
    FOR INSERT WITH CHECK (public.user_owns_farm(farm_id));

CREATE POLICY "Users can update cartons from their farms" ON public.cartons
    FOR UPDATE USING (public.user_owns_farm(farm_id));

CREATE POLICY "Users can delete cartons from their farms" ON public.cartons
    FOR DELETE USING (public.user_owns_farm(farm_id));

-- 9. Farm Birds (Individual Bird Tracking)
CREATE TABLE public.farm_birds (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    farm_id UUID NOT NULL REFERENCES public.farms(id) ON DELETE CASCADE,
    created_by_user_id UUID NOT NULL REFERENCES auth.users(id),
    local_bird_id VARCHAR(50) NOT NULL,
    display_name VARCHAR(100),
    species_group VARCHAR(50) NOT NULL,
    farm_breed_id UUID NOT NULL REFERENCES public.farm_breeds(id) ON DELETE RESTRICT,
    sex VARCHAR(20) NOT NULL,
    color_description VARCHAR(255),
    hatch_date DATE,
    hatch_source_type VARCHAR(50),
    hatch_source_details TEXT,
    current_status VARCHAR(50) NOT NULL DEFAULT 'active',
    status_date DATE,
    location_id UUID REFERENCES public.housing(id) ON DELETE SET NULL,
    flock_id UUID REFERENCES public.flocks(id) ON DELETE SET NULL,
    leg_band_id VARCHAR(50),
    pedigree_sire_bird_id UUID REFERENCES public.farm_birds(id) ON DELETE SET NULL,
    pedigree_dam_bird_id UUID REFERENCES public.farm_birds(id) ON DELETE SET NULL,
    is_layer BOOLEAN NOT NULL DEFAULT FALSE,
    lay_status VARCHAR(50),
    eggs_total_lifetime INTEGER DEFAULT 0,
    eggs_this_cycle INTEGER DEFAULT 0,
    last_egg_date DATE,
    avg_egg_weight_g NUMERIC(5, 2),
    target_use VARCHAR(50),
    current_weight_kg NUMERIC(5, 2),
    last_weighed_date DATE,
    growth_rate_notes TEXT,
    health_status VARCHAR(50) DEFAULT 'healthy',
    last_health_check_date DATE,
    last_health_note TEXT,
    vaccination_status TEXT,
    last_treatment_date DATE,
    flagged_for_culling BOOLEAN DEFAULT FALSE,
    purchase_price NUMERIC(10, 2),
    purchase_date DATE,
    sale_price NUMERIC(10, 2),
    sale_date DATE,
    carcass_weight_kg NUMERIC(5, 2),
    disposal_reason VARCHAR(50),
    notes TEXT,
    is_archived BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (farm_id, local_bird_id)
);

ALTER TABLE public.farm_birds ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view birds from their farms" ON public.farm_birds
    FOR SELECT USING (public.user_owns_farm(farm_id));

CREATE POLICY "Users can create birds for their farms" ON public.farm_birds
    FOR INSERT WITH CHECK (public.user_owns_farm(farm_id));

CREATE POLICY "Users can update birds from their farms" ON public.farm_birds
    FOR UPDATE USING (public.user_owns_farm(farm_id));

CREATE POLICY "Users can delete birds from their farms" ON public.farm_birds
    FOR DELETE USING (public.user_owns_farm(farm_id));

-- 10. Media Tables
CREATE TABLE public.bird_profile_media (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    bird_id UUID NOT NULL REFERENCES public.farm_birds(id) ON DELETE CASCADE,
    farm_id UUID NOT NULL REFERENCES public.farms(id) ON DELETE CASCADE,
    uploaded_by_user_id UUID NOT NULL REFERENCES auth.users(id),
    media_type VARCHAR(20) NOT NULL DEFAULT 'photo',
    storage_url TEXT NOT NULL,
    is_primary BOOLEAN NOT NULL DEFAULT FALSE,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE public.bird_profile_media ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view media from their farms" ON public.bird_profile_media
    FOR SELECT USING (public.user_owns_farm(farm_id));

CREATE POLICY "Users can create media for their farms" ON public.bird_profile_media
    FOR INSERT WITH CHECK (public.user_owns_farm(farm_id));

CREATE POLICY "Users can update media from their farms" ON public.bird_profile_media
    FOR UPDATE USING (public.user_owns_farm(farm_id));

CREATE POLICY "Users can delete media from their farms" ON public.bird_profile_media
    FOR DELETE USING (public.user_owns_farm(farm_id));

CREATE TABLE public.bird_gallery_media (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    bird_id UUID NOT NULL REFERENCES public.farm_birds(id) ON DELETE CASCADE,
    farm_id UUID NOT NULL REFERENCES public.farms(id) ON DELETE CASCADE,
    uploaded_by_user_id UUID NOT NULL REFERENCES auth.users(id),
    media_type VARCHAR(20) NOT NULL,
    storage_url_or_link TEXT NOT NULL,
    source_context VARCHAR(50),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE public.bird_gallery_media ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view gallery media from their farms" ON public.bird_gallery_media
    FOR SELECT USING (public.user_owns_farm(farm_id));

CREATE POLICY "Users can create gallery media for their farms" ON public.bird_gallery_media
    FOR INSERT WITH CHECK (public.user_owns_farm(farm_id));

CREATE POLICY "Users can update gallery media from their farms" ON public.bird_gallery_media
    FOR UPDATE USING (public.user_owns_farm(farm_id));

CREATE POLICY "Users can delete gallery media from their farms" ON public.bird_gallery_media
    FOR DELETE USING (public.user_owns_farm(farm_id));

CREATE TABLE public.bird_diary_entries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    bird_id UUID NOT NULL REFERENCES public.farm_birds(id) ON DELETE CASCADE,
    farm_id UUID NOT NULL REFERENCES public.farms(id) ON DELETE CASCADE,
    created_by_user_id UUID NOT NULL REFERENCES auth.users(id),
    entry_date DATE NOT NULL,
    title VARCHAR(255),
    body_text TEXT,
    visibility VARCHAR(20) NOT NULL DEFAULT 'private',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE public.bird_diary_entries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view diary entries from their farms" ON public.bird_diary_entries
    FOR SELECT USING (public.user_owns_farm(farm_id));

CREATE POLICY "Users can create diary entries for their farms" ON public.bird_diary_entries
    FOR INSERT WITH CHECK (public.user_owns_farm(farm_id));

CREATE POLICY "Users can update diary entries from their farms" ON public.bird_diary_entries
    FOR UPDATE USING (public.user_owns_farm(farm_id));

CREATE POLICY "Users can delete diary entries from their farms" ON public.bird_diary_entries
    FOR DELETE USING (public.user_owns_farm(farm_id));

CREATE TABLE public.bird_diary_media (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    diary_entry_id UUID NOT NULL REFERENCES public.bird_diary_entries(id) ON DELETE CASCADE,
    bird_id UUID NOT NULL REFERENCES public.farm_birds(id) ON DELETE CASCADE,
    farm_id UUID NOT NULL REFERENCES public.farms(id) ON DELETE CASCADE,
    media_type VARCHAR(20) NOT NULL,
    storage_url_or_link TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE public.bird_diary_media ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view diary media from their farms" ON public.bird_diary_media
    FOR SELECT USING (public.user_owns_farm(farm_id));

CREATE POLICY "Users can create diary media for their farms" ON public.bird_diary_media
    FOR INSERT WITH CHECK (public.user_owns_farm(farm_id));

CREATE POLICY "Users can update diary media from their farms" ON public.bird_diary_media
    FOR UPDATE USING (public.user_owns_farm(farm_id));

CREATE POLICY "Users can delete diary media from their farms" ON public.bird_diary_media
    FOR DELETE USING (public.user_owns_farm(farm_id));

-- Updated at trigger function
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Add triggers for updated_at
CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_farms_updated_at BEFORE UPDATE ON public.farms
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_global_breeds_updated_at BEFORE UPDATE ON public.global_breeds
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_farm_breeds_updated_at BEFORE UPDATE ON public.farm_breeds
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_housing_updated_at BEFORE UPDATE ON public.housing
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_flocks_updated_at BEFORE UPDATE ON public.flocks
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_nesting_boxes_updated_at BEFORE UPDATE ON public.nesting_boxes
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_cartons_updated_at BEFORE UPDATE ON public.cartons
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_farm_birds_updated_at BEFORE UPDATE ON public.farm_birds
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_bird_diary_entries_updated_at BEFORE UPDATE ON public.bird_diary_entries
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();