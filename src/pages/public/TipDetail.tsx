import { useState, useEffect } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { PublicNav } from "@/components/public/PublicNav";
import { TipCard } from "@/components/public/TipCard";
import { ArticleJsonLd } from "@/components/seo/JsonLd";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { 
  Loader2, 
  ChevronLeft, 
  Heart, 
  Share2, 
  ThumbsUp,
  Clock,
  Eye
} from "lucide-react";
import { toast } from "sonner";

interface Tip {
  id: string;
  title: string;
  slug: string;
  summary: string;
  content_markdown: string;
  category: string;
  species_tags: string[] | null;
  symptom_tags: string[] | null;
  featured_image_url: string | null;
  is_featured: boolean | null;
  helpful_count: number | null;
  view_count: number | null;
  created_at: string;
}

const categoryLabels: Record<string, string> = {
  HEALTH: "Health",
  BEHAVIOR: "Behavior",
  EGG_ISSUES: "Egg Issues",
  HOUSING: "Housing",
  FEEDING: "Feeding",
  INCUBATION: "Incubation",
  PREDATORS: "Predators",
  WEATHER: "Weather",
  GENERAL: "General",
};

const speciesEmoji: Record<string, string> = {
  Chicken: "🐔",
  Duck: "🦆",
  Goose: "🪿",
  Turkey: "🦃",
  Quail: "🐦",
  "Guinea Fowl": "🐓",
};

export default function TipDetail() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const [tip, setTip] = useState<Tip | null>(null);
  const [relatedTips, setRelatedTips] = useState<Tip[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasVoted, setHasVoted] = useState(false);

  useEffect(() => {
    const fetchTip = async () => {
      if (!slug) return;

      const { data, error } = await supabase
        .from("poultry_tips")
        .select("*")
        .eq("slug", slug)
        .eq("is_published", true)
        .single();

      if (error || !data) {
        console.error("Error fetching tip:", error);
        navigate("/tips");
        return;
      }

      setTip(data);

      // Increment view count (fire and forget)
      supabase
        .from("poultry_tips")
        .update({ view_count: (data.view_count || 0) + 1 })
        .eq("id", data.id)
        .then();

      // Fetch related tips (same category, different tip)
      const { data: related } = await supabase
        .from("poultry_tips")
        .select("*")
        .eq("category", data.category)
        .eq("is_published", true)
        .neq("id", data.id)
        .limit(3);

      setRelatedTips(related || []);
      setLoading(false);
    };

    fetchTip();
  }, [slug, navigate]);

  const handleHelpful = async () => {
    if (!tip || hasVoted) return;

    const { error } = await supabase
      .from("poultry_tips")
      .update({ helpful_count: (tip.helpful_count || 0) + 1 })
      .eq("id", tip.id);

    if (!error) {
      setTip({ ...tip, helpful_count: (tip.helpful_count || 0) + 1 });
      setHasVoted(true);
      toast.success("Thanks for your feedback!");
    }
  };

  const handleShare = async () => {
    const url = window.location.href;
    if (navigator.share) {
      await navigator.share({
        title: tip?.title,
        text: tip?.summary,
        url,
      });
    } else {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied to clipboard!");
    }
  };

  // Simple markdown to HTML (basic support)
  const renderMarkdown = (md: string) => {
    let html = md
      .replace(/^### (.*$)/gim, '<h3 class="text-xl font-semibold mt-6 mb-3">$1</h3>')
      .replace(/^## (.*$)/gim, '<h2 class="text-2xl font-semibold mt-8 mb-4">$1</h2>')
      .replace(/^# (.*$)/gim, '<h1 class="text-3xl font-bold mt-8 mb-4">$1</h1>')
      .replace(/\*\*(.*)\*\*/gim, '<strong>$1</strong>')
      .replace(/\*(.*)\*/gim, '<em>$1</em>')
      .replace(/^\- (.*$)/gim, '<li class="ml-4">$1</li>')
      .replace(/^\d+\. (.*$)/gim, '<li class="ml-4 list-decimal">$1</li>')
      .replace(/\n/gim, '<br />');
    
    // Wrap consecutive li items in ul
    html = html.replace(/(<li.*<\/li>)(<br \/>)?(<li)/g, '$1$3');
    
    return html;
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

  if (!tip) {
    return null;
  }

  return (
    <div className="min-h-screen bg-background">
      <PublicNav />
      
      <ArticleJsonLd
        title={tip.title}
        description={tip.summary}
        url={`https://birdbrain.site/tips/${tip.slug}`}
        imageUrl={tip.featured_image_url}
        datePublished={tip.created_at}
      />
      
      <main className="container mx-auto px-4 py-8 max-w-4xl">
        {/* Breadcrumb */}
        <nav className="mb-6">
          <Link 
            to="/tips" 
            className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            <ChevronLeft className="h-4 w-4 mr-1" />
            Back to Tips
          </Link>
        </nav>

        {/* Hero Image */}
        {tip.featured_image_url && (
          <div className="aspect-video w-full overflow-hidden rounded-lg mb-8 bg-muted">
            <img 
              src={tip.featured_image_url} 
              alt={tip.title}
              className="w-full h-full object-cover"
            />
          </div>
        )}

        {/* Header */}
        <header className="mb-8">
          <div className="flex flex-wrap items-center gap-2 mb-4">
            <Badge variant="secondary">
              {categoryLabels[tip.category] || tip.category}
            </Badge>
            {tip.species_tags?.map((species) => (
              <span key={species} className="text-lg" title={species}>
                {speciesEmoji[species] || "🐦"}
              </span>
            ))}
          </div>
          
          <h1 className="text-4xl font-bold mb-4">{tip.title}</h1>
          
          <p className="text-xl text-muted-foreground mb-4">{tip.summary}</p>
          
          <div className="flex items-center gap-4 text-sm text-muted-foreground">
            <span className="flex items-center gap-1">
              <Eye className="h-4 w-4" />
              {tip.view_count || 0} views
            </span>
            <span className="flex items-center gap-1">
              <Heart className="h-4 w-4" />
              {tip.helpful_count || 0} found helpful
            </span>
            <span className="flex items-center gap-1">
              <Clock className="h-4 w-4" />
              {new Date(tip.created_at).toLocaleDateString()}
            </span>
          </div>
        </header>

        {/* Symptom Tags */}
        {tip.symptom_tags && tip.symptom_tags.length > 0 && (
          <div className="mb-8">
            <h4 className="text-sm font-medium text-muted-foreground mb-2">Related Symptoms</h4>
            <div className="flex flex-wrap gap-2">
              {tip.symptom_tags.map((tag) => (
                <Badge key={tag} variant="outline">{tag}</Badge>
              ))}
            </div>
          </div>
        )}

        <Separator className="my-8" />

        {/* Content */}
        <article 
          className="prose prose-lg dark:prose-invert max-w-none"
          dangerouslySetInnerHTML={{ __html: renderMarkdown(tip.content_markdown) }}
        />

        <Separator className="my-8" />

        {/* Actions */}
        <div className="flex items-center gap-4">
          <Button 
            variant={hasVoted ? "secondary" : "default"}
            onClick={handleHelpful}
            disabled={hasVoted}
          >
            <ThumbsUp className="h-4 w-4 mr-2" />
            {hasVoted ? "Thanks!" : "Was this helpful?"}
          </Button>
          <Button variant="outline" onClick={handleShare}>
            <Share2 className="h-4 w-4 mr-2" />
            Share
          </Button>
        </div>

        {/* Related Tips */}
        {relatedTips.length > 0 && (
          <section className="mt-16">
            <h2 className="text-2xl font-semibold mb-6">Related Tips</h2>
            <div className="grid gap-6 md:grid-cols-3">
              {relatedTips.map((relatedTip) => (
                <TipCard
                  key={relatedTip.id}
                  tip={relatedTip}
                  onClick={() => navigate(`/tips/${relatedTip.slug}`)}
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
