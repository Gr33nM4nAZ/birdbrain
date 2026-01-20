import { useState, useEffect, useMemo } from "react";
import { PublicNav } from "@/components/public/PublicNav";
import { BreedCard } from "@/components/public/BreedCard";
import { BreedFilters } from "@/components/public/BreedFilters";
import { BreedDetailModal } from "@/components/public/BreedDetailModal";
import { supabase } from "@/integrations/supabase/client";
import { Loader2 } from "lucide-react";

export default function BreedEncyclopedia() {
  const [breeds, setBreeds] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedBreed, setSelectedBreed] = useState<any>(null);

  // Filter state
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSpecies, setSelectedSpecies] = useState<string | null>(null);
  const [selectedPurpose, setSelectedPurpose] = useState<string | null>(null);
  const [beginnerOnly, setBeginnerOnly] = useState(false);
  const [sortBy, setSortBy] = useState("name");

  useEffect(() => {
    const fetchBreeds = async () => {
      const { data, error } = await supabase
        .from("global_breeds")
        .select("*")
        .order("common_name");

      if (data) setBreeds(data);
      setLoading(false);
    };
    fetchBreeds();
  }, []);

  const filteredBreeds = useMemo(() => {
    let result = [...breeds];

    // Search filter
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      result = result.filter(
        (b) =>
          b.common_name?.toLowerCase().includes(query) ||
          b.species_group?.toLowerCase().includes(query) ||
          b.primary_purpose?.toLowerCase().includes(query) ||
          b.temperament_summary?.toLowerCase().includes(query)
      );
    }

    // Species filter
    if (selectedSpecies) {
      result = result.filter((b) => b.species_group === selectedSpecies);
    }

    // Purpose filter
    if (selectedPurpose) {
      result = result.filter((b) =>
        b.primary_purpose?.toLowerCase().includes(selectedPurpose.toLowerCase())
      );
    }

    // Beginner friendly filter
    if (beginnerOnly) {
      result = result.filter((b) => b.beginner_friendly === true);
    }

    // Sorting
    result.sort((a, b) => {
      if (sortBy === "name") {
        return (a.common_name || "").localeCompare(b.common_name || "");
      }
      if (sortBy === "eggs") {
        return (b.eggs_per_year_estimate || 0) - (a.eggs_per_year_estimate || 0);
      }
      if (sortBy === "beginner") {
        return (b.beginner_friendly ? 1 : 0) - (a.beginner_friendly ? 1 : 0);
      }
      return 0;
    });

    return result;
  }, [breeds, searchQuery, selectedSpecies, selectedPurpose, beginnerOnly, sortBy]);

  return (
    <div className="min-h-screen bg-background">
      <PublicNav />

      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="font-heading text-4xl font-bold mb-4">
            Breed Encyclopedia
          </h1>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            Explore our comprehensive database of poultry breeds. Learn about egg production, temperament, care requirements, and more.
          </p>
        </div>

        {/* Filters */}
        <div className="mb-8">
          <BreedFilters
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            selectedSpecies={selectedSpecies}
            onSpeciesChange={setSelectedSpecies}
            selectedPurpose={selectedPurpose}
            onPurposeChange={setSelectedPurpose}
            beginnerOnly={beginnerOnly}
            onBeginnerOnlyChange={setBeginnerOnly}
            sortBy={sortBy}
            onSortChange={setSortBy}
            totalResults={filteredBreeds.length}
          />
        </div>

        {/* Results Grid */}
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : filteredBreeds.length === 0 ? (
          <div className="text-center py-20">
            <p className="text-muted-foreground">No breeds found matching your criteria.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {filteredBreeds.map((breed) => (
              <BreedCard
                key={breed.id}
                breed={breed}
                onClick={() => setSelectedBreed(breed)}
              />
            ))}
          </div>
        )}
      </div>

      <BreedDetailModal
        breed={selectedBreed}
        open={!!selectedBreed}
        onOpenChange={(open) => !open && setSelectedBreed(null)}
      />
    </div>
  );
}
