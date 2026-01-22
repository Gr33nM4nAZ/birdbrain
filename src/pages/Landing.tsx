import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { PublicNav } from "@/components/public/PublicNav";
import { FeatureCard } from "@/components/public/FeatureCard";
import { CartoonBirdRow } from "@/components/public/CartoonBird";
import { BreedSpotlight } from "@/components/public/BreedSpotlight";
import { BreedDetailModal } from "@/components/public/BreedDetailModal";
import { OrganizationJsonLd } from "@/components/seo/JsonLd";
import { supabase } from "@/integrations/supabase/client";
import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useNavigate } from "react-router-dom";
import {
  Egg,
  Bird,
  ClipboardList,
  Users,
  BarChart3,
  Heart,
  ArrowRight,
} from "lucide-react";

export default function Landing() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [featuredBreeds, setFeaturedBreeds] = useState<any[]>([]);
  const [selectedBreed, setSelectedBreed] = useState<any>(null);
  const [breedCount, setBreedCount] = useState(0);

  // Redirect logged-in users to dashboard
  useEffect(() => {
    if (!loading && user) {
      navigate("/dashboard");
    }
  }, [user, loading, navigate]);

  useEffect(() => {
    const fetchBreeds = async () => {
      const { data, count } = await supabase
        .from("global_breeds")
        .select("*", { count: "exact" })
        .order("is_featured", { ascending: false })
        .limit(6);
      
      if (data) setFeaturedBreeds(data);
      if (count) setBreedCount(count);
    };
    fetchBreeds();
  }, []);

  if (loading) return null;
  if (user) return null;

  const features = [
    { icon: Bird, title: "Breed Management", description: "Track individual birds with detailed profiles, health records, and lineage." },
    { icon: Egg, title: "Egg Collection", description: "Log daily egg production by color, size, and source with smart tracking." },
    { icon: ClipboardList, title: "Farm Duties", description: "Create checklists, assign tasks, and never miss a feeding or health check." },
    { icon: Users, title: "Team Collaboration", description: "Invite family or farmhands with role-based permissions." },
    { icon: BarChart3, title: "Analytics", description: "Visualize production trends, expenses, and flock performance over time." },
    { icon: Heart, title: "Incubation Tracking", description: "Monitor hatching batches with countdown timers and hatch rate predictions." },
  ];

  return (
    <div className="min-h-screen bg-background">
      <PublicNav />
      <OrganizationJsonLd />

      {/* Hero Section */}
      <section className="relative overflow-hidden py-20 md:py-32">
        <div className="absolute inset-0 bg-gradient-to-b from-farm-sage/30 to-transparent dark:from-primary/10" />
        <div className="container mx-auto px-4 relative">
          <div className="text-center max-w-3xl mx-auto">
            <CartoonBirdRow className="mb-8" />
            <h1 className="font-heading text-4xl md:text-6xl font-bold text-foreground mb-6">
              Your Complete{" "}
              <span className="bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
                Poultry Farm
              </span>{" "}
              Companion
            </h1>
            <p className="text-xl text-muted-foreground mb-8 max-w-2xl mx-auto">
              Track your flock, manage eggs, organize duties, and grow your farm with the most comprehensive poultry management platform.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Button size="lg" asChild className="bg-primary hover:bg-primary/90 text-lg px-8">
                <Link to="/apply">Apply for Founding Testers <ArrowRight className="ml-2 h-5 w-5" /></Link>
              </Button>
              <Button size="lg" variant="outline" asChild className="text-lg px-8">
                <Link to="/auth?tab=signup">Start Free</Link>
              </Button>
            </div>
            <p className="text-sm text-muted-foreground mt-4 max-w-lg mx-auto">
              Free accounts include basic bird tracking.{" "}
              <Link to="/founding-testers" className="text-primary hover:underline">Founding Testers</Link>
              {" "}get lifetime full access to all premium features.
            </p>
          </div>
        </div>
      </section>

      {/* Stats Bar */}
      <section className="py-8 border-y bg-muted/30">
        <div className="container mx-auto px-4">
          <div className="flex flex-wrap justify-center gap-8 md:gap-16 text-center">
            <div>
              <p className="text-3xl font-bold text-primary">{breedCount}+</p>
              <p className="text-sm text-muted-foreground">Breeds in Database</p>
            </div>
            <div>
              <p className="text-3xl font-bold text-primary">8</p>
              <p className="text-sm text-muted-foreground">Species Supported</p>
            </div>
            <div>
              <p className="text-3xl font-bold text-primary">100%</p>
              <p className="text-sm text-muted-foreground">Free to Browse</p>
            </div>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section className="py-20">
        <div className="container mx-auto px-4">
          <div className="text-center mb-12">
            <h2 className="font-heading text-3xl font-bold mb-4">Everything You Need</h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              From backyard coops to commercial operations, BirdBrain scales with your farm.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((feature) => (
              <FeatureCard key={feature.title} {...feature} />
            ))}
          </div>
        </div>
      </section>

      {/* Featured Breeds */}
      {featuredBreeds.length > 0 && (
        <section className="py-20 bg-muted/30">
          <div className="container mx-auto px-4">
            <BreedSpotlight
              breeds={featuredBreeds}
              onBreedClick={setSelectedBreed}
            />
            <div className="text-center mt-8">
              <Button variant="outline" asChild>
                <Link to="/encyclopedia">View All Breeds <ArrowRight className="ml-2 h-4 w-4" /></Link>
              </Button>
            </div>
          </div>
        </section>
      )}

      {/* CTA Section */}
      <section className="py-20">
        <div className="container mx-auto px-4">
          <div className="bg-gradient-to-r from-primary to-farm-green-light rounded-3xl p-8 md:p-12 text-center text-primary-foreground">
            <h2 className="font-heading text-3xl md:text-4xl font-bold mb-4">
              Join Our Founding Members
            </h2>
            <p className="text-lg text-primary-foreground/90 mb-8 max-w-2xl mx-auto">
              We're handpicking our first 33 testers. Apply now for lifetime premium access and help shape the future of BirdBrain.
            </p>
            <Button size="lg" variant="secondary" asChild className="text-lg px-8">
              <Link to="/apply">Apply for Founding Testers</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 border-t">
        <div className="container mx-auto px-4 text-center text-sm text-muted-foreground">
          <div className="flex flex-wrap justify-center gap-4 mb-4">
            <Link to="/terms" className="hover:text-foreground transition-colors">Terms of Service</Link>
            <span>•</span>
            <Link to="/privacy" className="hover:text-foreground transition-colors">Privacy Policy</Link>
          </div>
          <p>© {new Date().getFullYear()} BirdBrain. Built for farmers, by farmers.</p>
        </div>
      </footer>

      <BreedDetailModal
        breed={selectedBreed}
        open={!!selectedBreed}
        onOpenChange={(open) => !open && setSelectedBreed(null)}
      />
    </div>
  );
}
