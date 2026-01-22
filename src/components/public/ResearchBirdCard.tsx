import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { Egg, Crown, Star, Sparkles, Award, Calendar } from "lucide-react";

interface ResearchBirdCardProps {
  bird: {
    id: string;
    display_name: string | null;
    public_slug: string;
    sex: string | null;
    hatch_date: string | null;
    eggs_total_lifetime: number | null;
    health_status: string | null;
    farm_breeds?: {
      local_name: string | null;
      global_breeds?: {
        common_name: string;
        species_group: string;
        egg_shell_color: string | null;
        conservation_status: string | null;
      } | null;
    } | null;
    bird_profile_media?: {
      id: string;
      storage_url: string;
      is_primary: boolean | null;
    }[];
    farms?: {
      farm_name: string;
    } | null;
  };
  className?: string;
}

const speciesEmojis: Record<string, string> = {
  Chicken: "🐔",
  Duck: "🦆",
  Goose: "🪿",
  Turkey: "🦃",
  Quail: "🐦",
  "Guinea Fowl": "🐓",
  Peafowl: "🦚",
  Pheasant: "🐦",
};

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
  "Multi-color": "bg-gradient-to-r from-amber-300 via-blue-300 to-green-300",
};

function getRarityBadge(conservationStatus: string | null) {
  switch (conservationStatus) {
    case "Critical":
      return { label: "Legendary", icon: Crown, color: "text-yellow-400", bgColor: "bg-yellow-500/20" };
    case "Threatened":
      return { label: "Epic", icon: Sparkles, color: "text-purple-400", bgColor: "bg-purple-500/20" };
    case "Watch":
      return { label: "Rare", icon: Star, color: "text-blue-400", bgColor: "bg-blue-500/20" };
    case "Recovering":
      return { label: "Uncommon", icon: Award, color: "text-emerald-400", bgColor: "bg-emerald-500/20" };
    default:
      return null;
  }
}

function formatAge(hatchDate: string | null): string | null {
  if (!hatchDate) return null;
  const birth = new Date(hatchDate);
  const now = new Date();
  const months = Math.floor((now.getTime() - birth.getTime()) / (1000 * 60 * 60 * 24 * 30.44));
  
  if (months < 1) return "< 1 month";
  if (months < 12) return `${months} month${months === 1 ? "" : "s"}`;
  
  const years = Math.floor(months / 12);
  const remainingMonths = months % 12;
  if (remainingMonths === 0) return `${years} year${years === 1 ? "" : "s"}`;
  return `${years}y ${remainingMonths}m`;
}

function getSexDisplay(sex: string | null) {
  switch (sex) {
    case "Male":
      return { icon: "♂", label: "Male", color: "text-blue-500" };
    case "Female":
      return { icon: "♀", label: "Female", color: "text-pink-500" };
    default:
      return { icon: "?", label: "Unsexed", color: "text-muted-foreground" };
  }
}

export function ResearchBirdCard({ bird, className }: ResearchBirdCardProps) {
  const globalBreed = bird.farm_breeds?.global_breeds;
  const speciesGroup = globalBreed?.species_group || "Chicken";
  const primaryPhoto = bird.bird_profile_media?.find((m) => m.is_primary)?.storage_url ||
    bird.bird_profile_media?.[0]?.storage_url;
  const gradient = speciesGradients[speciesGroup] || "from-gray-400 to-gray-600";
  const emoji = speciesEmojis[speciesGroup] || "🐔";
  const rarity = getRarityBadge(globalBreed?.conservation_status || null);
  const age = formatAge(bird.hatch_date);
  const sexInfo = getSexDisplay(bird.sex);
  const eggColor = globalBreed?.egg_shell_color
    ? eggColorMap[globalBreed.egg_shell_color] || "bg-gray-300"
    : null;

  const breedName = bird.farm_breeds?.local_name || globalBreed?.common_name || "Unknown Breed";

  return (
    <Link
      to={`/birds/${bird.public_slug}`}
      className={cn(
        "group block cursor-pointer rounded-2xl bg-card border border-border overflow-hidden transition-all duration-300 hover:shadow-xl hover:border-primary/30 hover:-translate-y-1",
        className
      )}
    >
      {/* Image Section */}
      <div className="relative h-44 overflow-hidden">
        {primaryPhoto ? (
          <img
            src={primaryPhoto}
            alt={bird.display_name || breedName}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
        ) : (
          <div className={cn("w-full h-full bg-gradient-to-br flex items-center justify-center", gradient)}>
            <span className="text-6xl opacity-80">{emoji}</span>
          </div>
        )}

        {/* Species Badge */}
        <Badge className="absolute top-3 left-3 bg-black/50 backdrop-blur-sm text-white border-0">
          {emoji} {speciesGroup}
        </Badge>

        {/* Sex Badge */}
        <Badge
          className={cn(
            "absolute top-3 right-3 bg-black/50 backdrop-blur-sm border-0",
            sexInfo.color
          )}
        >
          {sexInfo.icon} {sexInfo.label}
        </Badge>

        {/* Rarity Badge */}
        {rarity && (
          <Badge
            className={cn(
              "absolute bottom-3 left-3 border-0",
              rarity.bgColor,
              rarity.color
            )}
          >
            <rarity.icon className="h-3 w-3 mr-1" />
            {rarity.label}
          </Badge>
        )}
      </div>

      {/* Content Section */}
      <div className="p-4">
        <h3 className="font-heading text-lg font-semibold text-foreground mb-1 group-hover:text-primary transition-colors truncate">
          {bird.display_name || breedName}
        </h3>

        <p className="text-sm text-muted-foreground mb-3 truncate">{breedName}</p>

        {/* Stats Row */}
        <div className="flex items-center gap-4 flex-wrap">
          {age && (
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Calendar className="h-3.5 w-3.5" />
              {age}
            </div>
          )}

          {bird.sex === "Female" && bird.eggs_total_lifetime != null && bird.eggs_total_lifetime > 0 && (
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Egg className="h-3.5 w-3.5" />
              {bird.eggs_total_lifetime} eggs
            </div>
          )}

          {eggColor && globalBreed?.egg_shell_color && (
            <div className="flex items-center gap-1.5">
              <div className={cn("w-4 h-5 rounded-full border", eggColor)} />
              <span className="text-xs text-muted-foreground">{globalBreed.egg_shell_color}</span>
            </div>
          )}
        </div>

        {/* Farm Name */}
        {bird.farms?.farm_name && (
          <p className="mt-3 text-xs text-muted-foreground truncate">
            From: {bird.farms.farm_name}
          </p>
        )}
      </div>
    </Link>
  );
}
