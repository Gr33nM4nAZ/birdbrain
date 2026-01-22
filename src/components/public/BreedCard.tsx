import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { Egg, Baby } from "lucide-react";

interface BreedCardProps {
  breed: {
    id: string;
    slug: string;
    common_name: string;
    species_group: string;
    primary_purpose: string | null;
    egg_shell_color: string | null;
    eggs_per_year_estimate: number | null;
    temperament_summary: string | null;
    beginner_friendly: boolean | null;
    image_url: string | null;
    verified_image_url: string | null;
  };
  onClick?: () => void;
  className?: string;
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

const eggColorMap: Record<string, string> = {
  White: "bg-white border-gray-200",
  Brown: "bg-amber-700",
  "Light Brown": "bg-amber-400",
  "Dark Brown": "bg-amber-900",
  "Dark Chocolate": "bg-amber-950",
  Blue: "bg-blue-400",
  Green: "bg-emerald-400",
  Cream: "bg-amber-100",
  "Cream/White": "bg-amber-50",
  "Cream/Speckled": "bg-amber-100",
  Speckled: "bg-amber-200",
  "Bluish/White": "bg-blue-100",
  "Medium Brown": "bg-amber-600",
  "Pinkish Brown": "bg-pink-200",
  "Dark Terra Cotta": "bg-orange-700",
  "Olive/Brown": "bg-olive-500",
  "Multi-color": "bg-gradient-to-r from-amber-300 via-blue-300 to-green-300",
  "Black/Green": "bg-emerald-900",
};

export function BreedCard({ breed, onClick, className }: BreedCardProps) {
  const imageUrl = breed.verified_image_url || breed.image_url;
  const gradient = speciesGradients[breed.species_group] || "from-gray-400 to-gray-600";
  const eggColor = breed.egg_shell_color ? eggColorMap[breed.egg_shell_color] || "bg-gray-300" : "bg-gray-300";

  const content = (
    <>
      {/* Image Section */}
      <div className="relative h-48 overflow-hidden">
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={breed.common_name}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
        ) : (
          <div className={cn("w-full h-full bg-gradient-to-br flex items-center justify-center", gradient)}>
            <span className="text-6xl opacity-80">
              {breed.species_group === "Chicken" && "🐔"}
              {breed.species_group === "Duck" && "🦆"}
              {breed.species_group === "Goose" && "🪿"}
              {breed.species_group === "Turkey" && "🦃"}
              {breed.species_group === "Quail" && "🐦"}
              {breed.species_group === "Guinea Fowl" && "🐓"}
              {breed.species_group === "Peafowl" && "🦚"}
              {breed.species_group === "Pheasant" && "🐦"}
            </span>
          </div>
        )}
        
        {/* Species Badge */}
        <Badge className="absolute top-3 left-3 bg-black/50 backdrop-blur-sm text-white border-0">
          {breed.species_group}
        </Badge>
        
        {/* Beginner Friendly Badge */}
        {breed.beginner_friendly && (
          <Badge className="absolute top-3 right-3 bg-emerald-500/90 text-white border-0">
            <Baby className="h-3 w-3 mr-1" />
            Beginner
          </Badge>
        )}
      </div>

      {/* Content Section */}
      <div className="p-4">
        <h3 className="font-heading text-lg font-semibold text-foreground mb-2 group-hover:text-primary transition-colors">
          {breed.common_name}
        </h3>

        {/* Quick Stats */}
        <div className="flex items-center gap-4 mb-3">
          {breed.egg_shell_color && (
            <div className="flex items-center gap-1.5">
              <div className={cn("w-4 h-5 rounded-full border", eggColor)} />
              <span className="text-xs text-muted-foreground">{breed.egg_shell_color}</span>
            </div>
          )}
          
          {breed.eggs_per_year_estimate && (
            <div className="flex items-center gap-1">
              <Egg className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="text-xs text-muted-foreground">{breed.eggs_per_year_estimate}/yr</span>
            </div>
          )}
        </div>

        {/* Purpose Badge */}
        {breed.primary_purpose && (
          <Badge variant="secondary" className="text-xs">
            {breed.primary_purpose}
          </Badge>
        )}

        {/* Temperament */}
        {breed.temperament_summary && (
          <p className="mt-3 text-xs text-muted-foreground line-clamp-2">
            {breed.temperament_summary}
          </p>
        )}
      </div>
    </>
  );

  const cardClasses = cn(
    "group block cursor-pointer rounded-2xl bg-card border border-border overflow-hidden transition-all duration-300 hover:shadow-xl hover:border-primary/30 hover:-translate-y-1",
    className
  );

  if (breed.slug) {
    return (
      <Link to={`/breeds/${breed.slug}`} onClick={onClick} className={cardClasses}>
        {content}
      </Link>
    );
  }

  return (
    <div onClick={onClick} className={cardClasses}>
      {content}
    </div>
  );
}
