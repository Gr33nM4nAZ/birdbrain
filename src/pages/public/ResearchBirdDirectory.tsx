import { useState, useEffect, useMemo } from "react";
import { PublicNav } from "@/components/public/PublicNav";
import { ResearchBirdFilters } from "@/components/public/ResearchBirdFilters";
import { ResearchBirdCard } from "@/components/public/ResearchBirdCard";
import { CollectionPageJsonLd } from "@/components/seo/JsonLd";
import { supabase } from "@/integrations/supabase/client";
import { Loader2, Bird, BookOpen, Lightbulb } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";

interface PublicBird {
  id: string;
  display_name: string | null;
  public_slug: string;
  sex: string | null;
  hatch_date: string | null;
  eggs_total_lifetime: number | null;
  health_status: string | null;
  farm_breeds: {
    id: string;
    local_name: string | null;
    global_breeds: {
      id: string;
      common_name: string;
      species_group: string;
      egg_shell_color: string | null;
      conservation_status: string | null;
    } | null;
  } | null;
  bird_profile_media: {
    id: string;
    storage_url: string;
    is_primary: boolean | null;
  }[];
  farms: {
    farm_name: string;
  } | null;
}

export default function ResearchBirdDirectory() {
  const [birds, setBirds] = useState<PublicBird[]>([]);
  const [loading, setLoading] = useState(true);

  // Filter state
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSpecies, setSelectedSpecies] = useState<string | null>(null);
  const [selectedBreed, setSelectedBreed] = useState<string | null>(null);
  const [selectedEggColor, setSelectedEggColor] = useState<string | null>(null);
  const [selectedSex, setSelectedSex] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState("name");

  useEffect(() => {
    async function fetchBirds() {
      const { data, error } = await supabase
        .from("farm_birds")
        .select(`
          id,
          display_name,
          public_slug,
          sex,
          hatch_date,
          eggs_total_lifetime,
          health_status,
          farm_breeds (
            id,
            local_name,
            global_breeds (
              id,
              common_name,
              species_group,
              egg_shell_color,
              conservation_status
            )
          ),
          bird_profile_media (
            id,
            storage_url,
            is_primary
          ),
          farms (
            farm_name
          )
        `)
        .eq("is_public_indexable", true)
        .eq("is_publicly_shareable", true)
        .not("public_slug", "is", null);

      if (error) {
        console.error("Error fetching birds:", error);
      } else {
        setBirds((data as PublicBird[]) || []);
      }
      setLoading(false);
    }

    fetchBirds();
  }, []);

  // Extract unique breeds for the breed filter dropdown
  const availableBreeds = useMemo(() => {
    const breedMap = new Map<string, string>();
    birds.forEach((bird) => {
      const gb = bird.farm_breeds?.global_breeds;
      if (gb) {
        breedMap.set(gb.id, gb.common_name);
      }
    });
    return Array.from(breedMap.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [birds]);

  // Filter and sort birds
  const filteredBirds = useMemo(() => {
    let result = [...birds];

    // Text search
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      result = result.filter((bird) => {
        const name = bird.display_name?.toLowerCase() || "";
        const breedName = bird.farm_breeds?.global_breeds?.common_name.toLowerCase() || "";
        const localName = bird.farm_breeds?.local_name?.toLowerCase() || "";
        const farmName = bird.farms?.farm_name.toLowerCase() || "";
        return (
          name.includes(q) ||
          breedName.includes(q) ||
          localName.includes(q) ||
          farmName.includes(q)
        );
      });
    }

    // Species filter
    if (selectedSpecies) {
      result = result.filter(
        (bird) => bird.farm_breeds?.global_breeds?.species_group === selectedSpecies
      );
    }

    // Breed filter (by global_breed id)
    if (selectedBreed) {
      result = result.filter(
        (bird) => bird.farm_breeds?.global_breeds?.id === selectedBreed
      );
    }

    // Egg color filter
    if (selectedEggColor) {
      result = result.filter(
        (bird) => bird.farm_breeds?.global_breeds?.egg_shell_color === selectedEggColor
      );
    }

    // Sex filter
    if (selectedSex) {
      result = result.filter((bird) => bird.sex === selectedSex);
    }

    // Sorting
    result.sort((a, b) => {
      switch (sortBy) {
        case "eggs":
          return (b.eggs_total_lifetime || 0) - (a.eggs_total_lifetime || 0);
        case "age":
          if (!a.hatch_date) return 1;
          if (!b.hatch_date) return -1;
          return new Date(a.hatch_date).getTime() - new Date(b.hatch_date).getTime();
        case "name":
        default:
          const nameA = a.display_name || a.farm_breeds?.global_breeds?.common_name || "";
          const nameB = b.display_name || b.farm_breeds?.global_breeds?.common_name || "";
          return nameA.localeCompare(nameB);
      }
    });

    return result;
  }, [birds, searchQuery, selectedSpecies, selectedBreed, selectedEggColor, selectedSex, sortBy]);

  return (
    <div className="min-h-screen bg-background">
      <PublicNav />

      <CollectionPageJsonLd
        name="Bird Research Database - BirdBrain"
        description="Browse verified bird profiles from farms worldwide. Filter by breed, species, egg color, and more. Opt-in data for researchers and breeders."
        url="https://birdbrain.site/research/birds"
      />

      {/* Hero Section */}
      <section className="relative pt-24 pb-12 px-4 bg-gradient-to-b from-primary/5 to-background">
        <div className="container mx-auto max-w-6xl text-center">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 text-primary text-sm font-medium mb-6">
            <Bird className="h-4 w-4" />
            Research Database
          </div>
          <h1 className="text-4xl md:text-5xl font-heading font-bold text-foreground mb-4">
            Bird Research Profiles
          </h1>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            Explore real poultry data contributed by farms for research and educational purposes.
            All profiles shown here are voluntarily shared by their owners.
          </p>
        </div>
      </section>

      {/* Main Content */}
      <section className="py-8 px-4">
        <div className="container mx-auto max-w-6xl">
          <ResearchBirdFilters
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            selectedSpecies={selectedSpecies}
            onSpeciesChange={setSelectedSpecies}
            selectedBreed={selectedBreed}
            onBreedChange={setSelectedBreed}
            selectedEggColor={selectedEggColor}
            onEggColorChange={setSelectedEggColor}
            selectedSex={selectedSex}
            onSexChange={setSelectedSex}
            sortBy={sortBy}
            onSortChange={setSortBy}
            totalResults={filteredBirds.length}
            availableBreeds={availableBreeds}
          />

          {/* Loading State */}
          {loading && (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          )}

          {/* Empty State */}
          {!loading && filteredBirds.length === 0 && (
            <div className="text-center py-20">
              <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-muted flex items-center justify-center">
                <Bird className="h-10 w-10 text-muted-foreground" />
              </div>
              <h2 className="text-xl font-semibold text-foreground mb-2">
                {birds.length === 0
                  ? "The research database is growing!"
                  : "No birds match your filters"}
              </h2>
              <p className="text-muted-foreground max-w-md mx-auto mb-6">
                {birds.length === 0
                  ? "Bird profiles appear here when farm owners opt-in to share their data for research purposes."
                  : "Try adjusting your search or filters to find more results."}
              </p>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                <Button asChild variant="outline">
                  <Link to="/encyclopedia">
                    <BookOpen className="h-4 w-4 mr-2" />
                    Browse Breed Encyclopedia
                  </Link>
                </Button>
                <Button asChild variant="outline">
                  <Link to="/tips">
                    <Lightbulb className="h-4 w-4 mr-2" />
                    Read Poultry Tips
                  </Link>
                </Button>
              </div>
            </div>
          )}

          {/* Bird Grid */}
          {!loading && filteredBirds.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 mt-8">
              {filteredBirds.map((bird) => (
                <ResearchBirdCard key={bird.id} bird={bird} />
              ))}
            </div>
          )}

          {/* Privacy Note */}
          <p className="text-xs text-muted-foreground text-center mt-12">
            All birds shown here are voluntarily shared by their owners for research and educational purposes.
          </p>
        </div>
      </section>
    </div>
  );
}
