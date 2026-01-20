import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { 
  Heart, 
  Egg, 
  Home, 
  Utensils, 
  ThermometerSun, 
  Shield, 
  CloudSun,
  Bird,
  HelpCircle,
  Eye
} from "lucide-react";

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

interface TipCardProps {
  tip: Tip;
  onClick?: () => void;
  className?: string;
}

const categoryConfig: Record<string, { icon: React.ElementType; color: string; label: string }> = {
  HEALTH: { icon: Heart, color: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400", label: "Health" },
  BEHAVIOR: { icon: Bird, color: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400", label: "Behavior" },
  EGG_ISSUES: { icon: Egg, color: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400", label: "Egg Issues" },
  HOUSING: { icon: Home, color: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400", label: "Housing" },
  FEEDING: { icon: Utensils, color: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400", label: "Feeding" },
  INCUBATION: { icon: ThermometerSun, color: "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400", label: "Incubation" },
  PREDATORS: { icon: Shield, color: "bg-slate-100 text-slate-700 dark:bg-slate-900/30 dark:text-slate-400", label: "Predators" },
  WEATHER: { icon: CloudSun, color: "bg-cyan-100 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-400", label: "Weather" },
  GENERAL: { icon: HelpCircle, color: "bg-gray-100 text-gray-700 dark:bg-gray-900/30 dark:text-gray-400", label: "General" },
};

const speciesEmoji: Record<string, string> = {
  Chicken: "🐔",
  Duck: "🦆",
  Goose: "🪿",
  Turkey: "🦃",
  Quail: "🐦",
  "Guinea Fowl": "🐓",
};

export function TipCard({ tip, onClick, className }: TipCardProps) {
  const config = categoryConfig[tip.category] || categoryConfig.GENERAL;
  const CategoryIcon = config.icon;

  return (
    <Card 
      className={`group cursor-pointer overflow-hidden transition-all hover:shadow-lg hover:-translate-y-1 ${className}`}
      onClick={onClick}
    >
      {tip.featured_image_url && (
        <div className="aspect-video w-full overflow-hidden bg-muted">
          <img 
            src={tip.featured_image_url} 
            alt={tip.title}
            className="w-full h-full object-cover transition-transform group-hover:scale-105"
          />
        </div>
      )}
      
      <CardHeader className="pb-2">
        <div className="flex items-start gap-2 flex-wrap mb-2">
          <Badge className={`${config.color} flex items-center gap-1`}>
            <CategoryIcon className="h-3 w-3" />
            {config.label}
          </Badge>
          {tip.is_featured && (
            <Badge variant="secondary" className="bg-primary/10 text-primary">
              Featured
            </Badge>
          )}
        </div>
        <h3 className="font-semibold text-lg leading-tight line-clamp-2 group-hover:text-primary transition-colors">
          {tip.title}
        </h3>
      </CardHeader>
      
      <CardContent className="pt-0">
        <p className="text-muted-foreground text-sm line-clamp-2 mb-3">
          {tip.summary}
        </p>
        
        <div className="flex items-center justify-between">
          {/* Species Tags */}
          <div className="flex items-center gap-1">
            {tip.species_tags?.slice(0, 4).map((species) => (
              <span key={species} className="text-base" title={species}>
                {speciesEmoji[species] || "🐦"}
              </span>
            ))}
          </div>
          
          {/* Stats */}
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            {(tip.helpful_count ?? 0) > 0 && (
              <span className="flex items-center gap-1">
                <Heart className="h-3 w-3 fill-current text-red-400" />
                {tip.helpful_count}
              </span>
            )}
            {(tip.view_count ?? 0) > 0 && (
              <span className="flex items-center gap-1">
                <Eye className="h-3 w-3" />
                {tip.view_count}
              </span>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
