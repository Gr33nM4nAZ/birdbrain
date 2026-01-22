import { useState, useEffect } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { PublicNav } from "@/components/public/PublicNav";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { Loader2, ArrowLeft, Egg, Heart, Thermometer, Baby, Scale, Clock, Volume2, MapPin, Feather, Shield, Users, Share2 } from "lucide-react";
import { toast } from "sonner";

interface Breed {
  id: string;
  common_name: string;
  slug: string;
  scientific_name: string | null;
  species_group: string;
  registry_standard: string | null;
  origin_region: string | null;
  primary_purpose: string | null;
  conservation_status: string | null;
  standard_size_class: string | null;
  recognized_color_varieties: string | null;
  avg_male_weight_kg: number | null;
  avg_female_weight_kg: number | null;
  body_shape_notes: string | null;
  egg_production_category: string | null;
  eggs_per_year_estimate: number | null;
  egg_size: string | null;
  egg_shell_color: string | null;
  age_at_first_lay_weeks: number | null;
  broodiness_tendency: string | null;
  growth_rate_category: string | null;
  typical_processing_age_weeks: number | null;
  incubation_period_days: number | null;
  temperament_summary: string | null;
  beginner_friendly: boolean | null;
  child_friendly: boolean | null;
  confinement_tolerance: string | null;
  foraging_ability: string | null;
  noise_level: string | null;
  flight_ability: string | null;
  recommended_min_space_sqft_per_bird: number | null;
  heat_tolerance: string | null;
  cold_tolerance: string | null;
  humidity_sensitivity: string | null;
  ideal_climate_notes: string | null;
  general_hardiness: string | null;
  known_health_issues: string | null;
  common_behavior_problems: string | null;
  diet_notes: string | null;
  enrichment_requirements: string | null;
  fertility_tendency: string | null;
  hatchability_tendency: string | null;
  ideal_male_to_female_ratio: string | null;
  parenting_behavior: string | null;
  strain_type: string | null;
  default_tags: string | null;
  image_url: string | null;
  verified_image_url: string | null;
}

const speciesGradients: Record<string, string> = {
  Chicken: "from-amber-400 to-orange-500",
  Duck: "from-emerald-400 to-teal-500",
  Goose: "from-slate-300 to-slate-500",
  Turkey: "from-amber-600 to-red-600",
  Quail: "from-amber-300 to-yellow-500",
  "Guinea Fowl": "from-slate-500 to-slate-700",
  Peafowl: "from-blue-400 to-indigo-600",
  Pheasant: "from-orange-400 to-red-500",
};

const speciesEmoji: Record<string, string> = {
  Chicken: "🐔",
  Duck: "🦆",
  Goose: "🪿",
  Turkey: "🦃",
  Quail: "🐦",
  "Guinea Fowl": "🐓",
  Peafowl: "🦚",
  Pheasant: "🐦",
};

function InfoRow({ label, value, icon: Icon }: { label: string; value: string | number | null | undefined; icon?: any }) {
  if (!value) return null;
  return (
    <div className="flex items-start gap-3 py-2">
      {Icon && <Icon className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />}
      <div>
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-sm font-medium">{value}</p>
      </div>
    </div>
  );
}

export default function BreedDetail() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const [breed, setBreed] = useState<Breed | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchBreed = async () => {
      if (!slug) return;
      
      const { data, error } = await supabase
        .from("global_breeds")
        .select("*")
        .eq("slug", slug)
        .single();

      if (error || !data) {
        navigate("/encyclopedia");
        return;
      }

      setBreed(data);
      setLoading(false);
    };

    fetchBreed();
  }, [slug, navigate]);

  const handleShare = async () => {
    const url = `https://birdbrain.site/breeds/${breed?.slug}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: `${breed?.common_name} - BirdBrain`, url });
      } catch {
        // User cancelled
      }
    } else {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied to clipboard!");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <PublicNav />
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </div>
    );
  }

  if (!breed) return null;

  const imageUrl = breed.verified_image_url || breed.image_url;
  const gradient = speciesGradients[breed.species_group] || "from-gray-400 to-gray-600";
  const kgToLbs = (kg: number | null) => kg ? `${(kg * 2.205).toFixed(1)} lbs` : null;

  // JSON-LD structured data for this breed page
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    "name": `${breed.common_name} - Breed Guide`,
    "url": `https://birdbrain.site/breeds/${breed.slug}`,
    "description": breed.temperament_summary || `Learn about ${breed.common_name}, a ${breed.species_group} breed.`,
    "mainEntity": {
      "@type": "Thing",
      "name": breed.common_name,
      "alternateName": breed.scientific_name,
      "description": breed.temperament_summary,
      "image": imageUrl,
    },
    "isPartOf": {
      "@type": "WebSite",
      "name": "BirdBrain",
      "url": "https://birdbrain.site"
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <PublicNav />

      {/* JSON-LD for SEO */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Breadcrumb */}
      <div className="container mx-auto px-4 py-4">
        <Link
          to="/encyclopedia"
          className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Encyclopedia
        </Link>
      </div>

      {/* Hero Header */}
      <div className="relative h-64 md:h-80 overflow-hidden">
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={breed.common_name}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className={cn("w-full h-full bg-gradient-to-br flex items-center justify-center", gradient)}>
            <span className="text-9xl opacity-80">
              {speciesEmoji[breed.species_group] || "🐦"}
            </span>
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/30 to-transparent" />
        <div className="absolute bottom-6 left-0 right-0 container mx-auto px-4">
          <div className="flex flex-wrap gap-2 mb-3">
            <Badge className="bg-black/50 backdrop-blur-sm text-white border-0">
              {breed.species_group}
            </Badge>
            {breed.primary_purpose && (
              <Badge variant="secondary">{breed.primary_purpose}</Badge>
            )}
            {breed.beginner_friendly && (
              <Badge className="bg-emerald-500/90 text-white border-0">
                <Baby className="h-3 w-3 mr-1" />
                Beginner Friendly
              </Badge>
            )}
          </div>
          <h1 className="text-3xl md:text-4xl font-bold text-white mb-1">
            {breed.common_name}
          </h1>
          {breed.scientific_name && (
            <p className="text-white/70 italic">{breed.scientific_name}</p>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="container mx-auto px-4 py-8">
        <div className="flex justify-end mb-4">
          <Button variant="outline" size="sm" onClick={handleShare}>
            <Share2 className="h-4 w-4 mr-2" />
            Share
          </Button>
        </div>

        <Tabs defaultValue="overview" className="max-w-4xl mx-auto">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="eggs">Eggs</TabsTrigger>
            <TabsTrigger value="temperament">Temperament</TabsTrigger>
            <TabsTrigger value="care">Care</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="mt-6 space-y-4">
            {breed.temperament_summary && (
              <p className="text-muted-foreground">{breed.temperament_summary}</p>
            )}
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              <InfoRow label="Origin" value={breed.origin_region} icon={MapPin} />
              <InfoRow label="Size Class" value={breed.standard_size_class} icon={Scale} />
              <InfoRow label="Male Weight" value={kgToLbs(breed.avg_male_weight_kg)} icon={Scale} />
              <InfoRow label="Female Weight" value={kgToLbs(breed.avg_female_weight_kg)} icon={Scale} />
              <InfoRow label="Conservation Status" value={breed.conservation_status} icon={Shield} />
              <InfoRow label="Registry" value={breed.registry_standard} />
              <InfoRow label="Strain Type" value={breed.strain_type} />
              <InfoRow label="Color Varieties" value={breed.recognized_color_varieties} icon={Feather} />
            </div>
            {breed.body_shape_notes && (
              <div className="pt-2">
                <p className="text-xs text-muted-foreground mb-1">Body Shape</p>
                <p className="text-sm">{breed.body_shape_notes}</p>
              </div>
            )}
          </TabsContent>

          <TabsContent value="eggs" className="mt-6">
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              <InfoRow label="Production Category" value={breed.egg_production_category} icon={Egg} />
              <InfoRow label="Eggs per Year" value={breed.eggs_per_year_estimate} icon={Egg} />
              <InfoRow label="Egg Size" value={breed.egg_size} />
              <InfoRow label="Shell Color" value={breed.egg_shell_color} />
              <InfoRow label="First Lay Age" value={breed.age_at_first_lay_weeks ? `${breed.age_at_first_lay_weeks} weeks` : null} icon={Clock} />
              <InfoRow label="Broodiness" value={breed.broodiness_tendency} icon={Heart} />
              <InfoRow label="Incubation Period" value={breed.incubation_period_days ? `${breed.incubation_period_days} days` : null} icon={Clock} />
              <InfoRow label="Fertility Tendency" value={breed.fertility_tendency} />
              <InfoRow label="Hatchability" value={breed.hatchability_tendency} />
              <InfoRow label="Male:Female Ratio" value={breed.ideal_male_to_female_ratio} icon={Users} />
              <InfoRow label="Parenting Behavior" value={breed.parenting_behavior} />
            </div>
          </TabsContent>

          <TabsContent value="temperament" className="mt-6">
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              <InfoRow label="Beginner Friendly" value={breed.beginner_friendly ? "Yes" : "No"} icon={Baby} />
              <InfoRow label="Child Friendly" value={breed.child_friendly ? "Yes" : "No"} icon={Baby} />
              <InfoRow label="Noise Level" value={breed.noise_level} icon={Volume2} />
              <InfoRow label="Flight Ability" value={breed.flight_ability} />
              <InfoRow label="Confinement Tolerance" value={breed.confinement_tolerance} />
              <InfoRow label="Foraging Ability" value={breed.foraging_ability} />
            </div>
            {breed.common_behavior_problems && (
              <div className="pt-4">
                <p className="text-xs text-muted-foreground mb-1">Common Behavior Issues</p>
                <p className="text-sm">{breed.common_behavior_problems}</p>
              </div>
            )}
          </TabsContent>

          <TabsContent value="care" className="mt-6">
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              <InfoRow label="Space Required" value={breed.recommended_min_space_sqft_per_bird ? `${breed.recommended_min_space_sqft_per_bird} sq ft/bird` : null} />
              <InfoRow label="Heat Tolerance" value={breed.heat_tolerance} icon={Thermometer} />
              <InfoRow label="Cold Tolerance" value={breed.cold_tolerance} icon={Thermometer} />
              <InfoRow label="Humidity Sensitivity" value={breed.humidity_sensitivity} />
              <InfoRow label="General Hardiness" value={breed.general_hardiness} icon={Shield} />
              <InfoRow label="Growth Rate" value={breed.growth_rate_category} />
              <InfoRow label="Processing Age" value={breed.typical_processing_age_weeks ? `${breed.typical_processing_age_weeks} weeks` : null} />
            </div>
            {breed.ideal_climate_notes && (
              <div className="pt-4">
                <p className="text-xs text-muted-foreground mb-1">Climate Notes</p>
                <p className="text-sm">{breed.ideal_climate_notes}</p>
              </div>
            )}
            {breed.known_health_issues && (
              <div className="pt-4">
                <p className="text-xs text-muted-foreground mb-1">Known Health Issues</p>
                <p className="text-sm">{breed.known_health_issues}</p>
              </div>
            )}
            {breed.diet_notes && (
              <div className="pt-4">
                <p className="text-xs text-muted-foreground mb-1">Diet Notes</p>
                <p className="text-sm">{breed.diet_notes}</p>
              </div>
            )}
            {breed.enrichment_requirements && (
              <div className="pt-4">
                <p className="text-xs text-muted-foreground mb-1">Enrichment Requirements</p>
                <p className="text-sm">{breed.enrichment_requirements}</p>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>

      {/* Footer */}
      <footer className="border-t mt-16 py-8">
        <div className="container mx-auto px-4 text-center text-sm text-muted-foreground">
          <p>© {new Date().getFullYear()} BirdBrain. Your complete poultry companion.</p>
        </div>
      </footer>
    </div>
  );
}
