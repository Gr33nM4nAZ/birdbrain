import { useState } from "react";
import { Search, Filter, X, ChevronDown } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

interface TipFiltersProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  selectedCategory: string | null;
  onCategoryChange: (category: string | null) => void;
  selectedSpecies: string | null;
  onSpeciesChange: (species: string | null) => void;
  totalResults: number;
}

const categoryOptions = [
  { value: "HEALTH", label: "Health" },
  { value: "BEHAVIOR", label: "Behavior" },
  { value: "EGG_ISSUES", label: "Egg Issues" },
  { value: "HOUSING", label: "Housing" },
  { value: "FEEDING", label: "Feeding" },
  { value: "INCUBATION", label: "Incubation" },
  { value: "PREDATORS", label: "Predators" },
  { value: "WEATHER", label: "Weather" },
  { value: "GENERAL", label: "General" },
];

const speciesOptions = [
  { value: "Chicken", label: "Chicken 🐔" },
  { value: "Duck", label: "Duck 🦆" },
  { value: "Goose", label: "Goose 🪿" },
  { value: "Turkey", label: "Turkey 🦃" },
  { value: "Quail", label: "Quail 🐦" },
  { value: "Guinea Fowl", label: "Guinea Fowl 🐓" },
];

export function TipFilters({
  searchQuery,
  onSearchChange,
  selectedCategory,
  onCategoryChange,
  selectedSpecies,
  onSpeciesChange,
  totalResults,
}: TipFiltersProps) {
  const [showFilters, setShowFilters] = useState(false);

  const activeFilterCount = [selectedCategory, selectedSpecies].filter(Boolean).length;

  const clearAllFilters = () => {
    onSearchChange("");
    onCategoryChange(null);
    onSpeciesChange(null);
  };

  return (
    <div className="space-y-4">
      {/* Search Bar */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search tips, symptoms, solutions..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="pl-10 pr-10"
          />
          {searchQuery && (
            <button
              onClick={() => onSearchChange("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <Button
          variant="outline"
          onClick={() => setShowFilters(!showFilters)}
          className={cn(
            "gap-2",
            activeFilterCount > 0 && "border-primary text-primary"
          )}
        >
          <Filter className="h-4 w-4" />
          Filters
          {activeFilterCount > 0 && (
            <Badge variant="secondary" className="ml-1 h-5 w-5 p-0 justify-center">
              {activeFilterCount}
            </Badge>
          )}
          <ChevronDown className={cn("h-4 w-4 transition-transform", showFilters && "rotate-180")} />
        </Button>
      </div>

      {/* Expandable Filters */}
      <div
        className={cn(
          "grid gap-4 overflow-hidden transition-all duration-300",
          showFilters ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
        )}
      >
        <div className="min-h-0 overflow-hidden">
          <div className="flex flex-wrap gap-4 pb-2">
            <div className="w-48">
              <label className="text-sm font-medium text-muted-foreground mb-1.5 block">Category</label>
              <Select
                value={selectedCategory || "all"}
                onValueChange={(value) => onCategoryChange(value === "all" ? null : value)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="All categories" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All categories</SelectItem>
                  {categoryOptions.map((cat) => (
                    <SelectItem key={cat.value} value={cat.value}>
                      {cat.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="w-48">
              <label className="text-sm font-medium text-muted-foreground mb-1.5 block">Species</label>
              <Select
                value={selectedSpecies || "all"}
                onValueChange={(value) => onSpeciesChange(value === "all" ? null : value)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="All species" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All species</SelectItem>
                  {speciesOptions.map((species) => (
                    <SelectItem key={species.value} value={species.value}>
                      {species.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {activeFilterCount > 0 && (
              <div className="flex items-end">
                <Button variant="ghost" size="sm" onClick={clearAllFilters} className="text-muted-foreground">
                  <X className="h-4 w-4 mr-1" />
                  Clear filters
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Results Count */}
      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>
          {totalResults} {totalResults === 1 ? "tip" : "tips"} found
        </span>
      </div>
    </div>
  );
}
