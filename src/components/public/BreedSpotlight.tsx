import { useState, useEffect } from "react";
import { ChevronLeft, ChevronRight, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { BreedCard } from "./BreedCard";

interface Breed {
  id: string;
  common_name: string;
  species_group: string;
  primary_purpose: string | null;
  egg_shell_color: string | null;
  eggs_per_year_estimate: number | null;
  temperament_summary: string | null;
  beginner_friendly: boolean | null;
  image_url: string | null;
  verified_image_url: string | null;
}

interface BreedSpotlightProps {
  breeds: Breed[];
  onBreedClick?: (breed: Breed) => void;
  className?: string;
}

export function BreedSpotlight({ breeds, onBreedClick, className }: BreedSpotlightProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isAutoPlaying, setIsAutoPlaying] = useState(true);

  // Auto-advance carousel
  useEffect(() => {
    if (!isAutoPlaying || breeds.length <= 1) return;
    
    const interval = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % breeds.length);
    }, 5000);

    return () => clearInterval(interval);
  }, [isAutoPlaying, breeds.length]);

  const goToPrev = () => {
    setIsAutoPlaying(false);
    setCurrentIndex((prev) => (prev - 1 + breeds.length) % breeds.length);
  };

  const goToNext = () => {
    setIsAutoPlaying(false);
    setCurrentIndex((prev) => (prev + 1) % breeds.length);
  };

  if (breeds.length === 0) return null;

  // Show 3 breeds at a time on desktop
  const visibleBreeds = [];
  for (let i = 0; i < Math.min(3, breeds.length); i++) {
    visibleBreeds.push(breeds[(currentIndex + i) % breeds.length]);
  }

  return (
    <div className={cn("relative", className)}>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-amber-500" />
          <h2 className="font-heading text-2xl font-bold">Featured Breeds</h2>
        </div>
        
        {/* Navigation Controls */}
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            onClick={goToPrev}
            className="h-8 w-8 rounded-full"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={goToNext}
            className="h-8 w-8 rounded-full"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Carousel */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {visibleBreeds.map((breed, idx) => (
          <div
            key={`${breed.id}-${idx}`}
            className="animate-fade-in"
          >
            <BreedCard
              breed={breed}
              onClick={() => onBreedClick?.(breed)}
            />
          </div>
        ))}
      </div>

      {/* Dots Indicator */}
      <div className="flex justify-center gap-2 mt-6">
        {breeds.map((_, idx) => (
          <button
            key={idx}
            onClick={() => {
              setIsAutoPlaying(false);
              setCurrentIndex(idx);
            }}
            className={cn(
              "w-2 h-2 rounded-full transition-all",
              idx === currentIndex
                ? "bg-primary w-4"
                : "bg-muted-foreground/30 hover:bg-muted-foreground/50"
            )}
          />
        ))}
      </div>
    </div>
  );
}
