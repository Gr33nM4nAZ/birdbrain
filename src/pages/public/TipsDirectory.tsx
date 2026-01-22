import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { PublicNav } from "@/components/public/PublicNav";
import { TipFilters } from "@/components/public/TipFilters";
import { TipCard } from "@/components/public/TipCard";
import { CollectionPageJsonLd } from "@/components/seo/JsonLd";
import { Loader2, Lightbulb, BookOpen } from "lucide-react";

interface Tip {
  id: string;
  title: string;
  slug: string;
  summary: string;
  category: string;
  species_tags: string[] | null;
  symptom_tags: string[] | null;
  featured_image_url: string | null;
  is_featured: boolean | null;
  helpful_count: number | null;
  view_count: number | null;
}

export default function TipsDirectory() {
  const navigate = useNavigate();
  const [tips, setTips] = useState<Tip[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Filter state
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedSpecies, setSelectedSpecies] = useState<string | null>(null);

  useEffect(() => {
    const fetchTips = async () => {
      const { data, error } = await supabase
        .from("poultry_tips")
        .select("*")
        .eq("is_published", true)
        .order("is_featured", { ascending: false })
        .order("helpful_count", { ascending: false });

      if (error) {
        console.error("Error fetching tips:", error);
      } else {
        setTips(data || []);
      }
      setLoading(false);
    };

    fetchTips();
  }, []);

  const filteredTips = useMemo(() => {
    let result = tips;

    // Search filter
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      result = result.filter(
        (tip) =>
          tip.title.toLowerCase().includes(query) ||
          tip.summary.toLowerCase().includes(query) ||
          tip.symptom_tags?.some((tag) => tag.toLowerCase().includes(query))
      );
    }

    // Category filter
    if (selectedCategory) {
      result = result.filter((tip) => tip.category === selectedCategory);
    }

    // Species filter
    if (selectedSpecies) {
      result = result.filter((tip) => tip.species_tags?.includes(selectedSpecies));
    }

    return result;
  }, [tips, searchQuery, selectedCategory, selectedSpecies]);

  const featuredTips = filteredTips.filter((tip) => tip.is_featured);
  const regularTips = filteredTips.filter((tip) => !tip.is_featured);

  return (
    <div className="min-h-screen bg-background">
      <PublicNav />
      
      <CollectionPageJsonLd
        name="Tips & Troubleshooting - BirdBrain"
        description="Expert advice and solutions for common poultry issues. From health concerns to egg production, find the answers you need."
        url="https://birdbrain.site/tips"
      />
      
      <main className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-primary/10 mb-4">
            <Lightbulb className="h-8 w-8 text-primary" />
          </div>
          <h1 className="text-4xl font-bold mb-2">Tips & Troubleshooting</h1>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            Expert advice and solutions for common poultry issues. From health concerns to egg production, 
            find the answers you need to keep your flock happy and healthy.
          </p>
        </div>

        {/* Filters */}
        <div className="max-w-4xl mx-auto mb-8">
          <TipFilters
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            selectedCategory={selectedCategory}
            onCategoryChange={setSelectedCategory}
            selectedSpecies={selectedSpecies}
            onSpeciesChange={setSelectedSpecies}
            totalResults={filteredTips.length}
          />
        </div>

        {/* Loading State */}
        {loading && (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        )}

        {/* Empty State */}
        {!loading && filteredTips.length === 0 && (
          <div className="text-center py-20">
            <BookOpen className="h-16 w-16 mx-auto text-muted-foreground/50 mb-4" />
            <h3 className="text-xl font-semibold mb-2">No tips found</h3>
            <p className="text-muted-foreground">
              {tips.length === 0
                ? "Check back soon for helpful tips and troubleshooting guides!"
                : "Try adjusting your search or filters."}
            </p>
          </div>
        )}

        {/* Featured Tips */}
        {!loading && featuredTips.length > 0 && (
          <section className="mb-12">
            <h2 className="text-2xl font-semibold mb-4 flex items-center gap-2">
              <span className="text-2xl">⭐</span> Featured Tips
            </h2>
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {featuredTips.map((tip) => (
                <TipCard
                  key={tip.id}
                  tip={tip}
                  onClick={() => navigate(`/tips/${tip.slug}`)}
                />
              ))}
            </div>
          </section>
        )}

        {/* Regular Tips */}
        {!loading && regularTips.length > 0 && (
          <section>
            {featuredTips.length > 0 && (
              <h2 className="text-2xl font-semibold mb-4">All Tips</h2>
            )}
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {regularTips.map((tip) => (
                <TipCard
                  key={tip.id}
                  tip={tip}
                  onClick={() => navigate(`/tips/${tip.slug}`)}
                />
              ))}
            </div>
          </section>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t mt-16 py-8">
        <div className="container mx-auto px-4 text-center text-sm text-muted-foreground">
          <p>© {new Date().getFullYear()} BirdBrain. Helping you raise happy, healthy birds.</p>
        </div>
      </footer>
    </div>
  );
}
