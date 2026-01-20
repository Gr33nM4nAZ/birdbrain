import { cn } from "@/lib/utils";

interface CartoonBirdProps {
  species: "chicken" | "duck" | "goose" | "turkey" | "quail" | "guinea" | "peafowl" | "pheasant";
  className?: string;
  size?: "sm" | "md" | "lg" | "xl";
}

const speciesEmojis: Record<CartoonBirdProps["species"], string> = {
  chicken: "🐔",
  duck: "🦆",
  goose: "🪿",
  turkey: "🦃",
  quail: "🐦",
  guinea: "🐓",
  peafowl: "🦚",
  pheasant: "🐦",
};

const speciesColors: Record<CartoonBirdProps["species"], string> = {
  chicken: "from-amber-400 to-orange-500",
  duck: "from-emerald-400 to-teal-500",
  goose: "from-slate-300 to-slate-400",
  turkey: "from-amber-600 to-red-700",
  quail: "from-amber-300 to-amber-500",
  guinea: "from-slate-500 to-slate-700",
  peafowl: "from-blue-400 to-indigo-600",
  pheasant: "from-orange-400 to-red-500",
};

const sizeClasses: Record<NonNullable<CartoonBirdProps["size"]>, string> = {
  sm: "w-12 h-12 text-2xl",
  md: "w-20 h-20 text-4xl",
  lg: "w-32 h-32 text-6xl",
  xl: "w-48 h-48 text-8xl",
};

export function CartoonBird({ species, className, size = "md" }: CartoonBirdProps) {
  return (
    <div
      className={cn(
        "rounded-full flex items-center justify-center bg-gradient-to-br shadow-lg",
        speciesColors[species],
        sizeClasses[size],
        className
      )}
    >
      <span className="drop-shadow-md transform hover:scale-110 transition-transform cursor-default">
        {speciesEmojis[species]}
      </span>
    </div>
  );
}

export function CartoonBirdRow({ className }: { className?: string }) {
  const birds: CartoonBirdProps["species"][] = ["chicken", "duck", "goose", "turkey", "quail"];
  
  return (
    <div className={cn("flex items-center justify-center gap-4", className)}>
      {birds.map((species) => (
        <CartoonBird key={species} species={species} size="lg" />
      ))}
    </div>
  );
}
