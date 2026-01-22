import { useState } from "react";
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
import { Search, Filter, X, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

interface ResearchBirdFiltersProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  selectedSpecies: string | null;
  onSpeciesChange: (species: string | null) => void;
  selectedBreed: string | null;
  onBreedChange: (breed: string | null) => void;
  selectedEggColor: string | null;
  onEggColorChange: (color: string | null) => void;
  selectedSex: string | null;
  onSexChange: (sex: string | null) => void;
  sortBy: string;
  onSortChange: (sort: string) => void;
  totalResults: number;
  availableBreeds: { id: string; name: string }[];
}

const speciesOptions = [
  { value: "all", label: "All Species" },
  { value: "Chicken", label: "🐔 Chicken" },
  { value: "Duck", label: "🦆 Duck" },
  { value: "Goose", label: "🪿 Goose" },
  { value: "Turkey", label: "🦃 Turkey" },
  { value: "Quail", label: "🐦 Quail" },
  { value: "Guinea Fowl", label: "🐓 Guinea Fowl" },
  { value: "Peafowl", label: "🦚 Peafowl" },
  { value: "Pheasant", label: "🐦 Pheasant" },
];

const eggColorOptions = [
  { value: "all", label: "All Egg Colors" },
  { value: "White", label: "White" },
  { value: "Brown", label: "Brown" },
  { value: "Light Brown", label: "Light Brown" },
  { value: "Dark Brown", label: "Dark Brown" },
  { value: "Dark Chocolate", label: "Dark Chocolate" },
  { value: "Blue", label: "Blue" },
  { value: "Green", label: "Green" },
  { value: "Cream", label: "Cream" },
  { value: "Cream/White", label: "Cream/White" },
  { value: "Cream/Speckled", label: "Cream/Speckled" },
  { value: "Speckled", label: "Speckled" },
  { value: "Bluish/White", label: "Bluish/White" },
  { value: "Medium Brown", label: "Medium Brown" },
  { value: "Pinkish Brown", label: "Pinkish Brown" },
  { value: "Dark Terra Cotta", label: "Dark Terra Cotta" },
  { value: "Multi-color", label: "Multi-color" },
];

const sexOptions = [
  { value: "all", label: "All" },
  { value: "Male", label: "♂ Male" },
  { value: "Female", label: "♀ Female" },
  { value: "Unsexed", label: "Unsexed" },
];

const sortOptions = [
  { value: "name", label: "Name A-Z" },
  { value: "eggs", label: "Eggs Laid (High to Low)" },
  { value: "age", label: "Age (Oldest First)" },
];

export function ResearchBirdFilters({
  searchQuery,
  onSearchChange,
  selectedSpecies,
  onSpeciesChange,
  selectedBreed,
  onBreedChange,
  selectedEggColor,
  onEggColorChange,
  selectedSex,
  onSexChange,
  sortBy,
  onSortChange,
  totalResults,
  availableBreeds,
}: ResearchBirdFiltersProps) {
  const [showFilters, setShowFilters] = useState(false);

  const activeFilterCount = [
    selectedSpecies,
    selectedBreed,
    selectedEggColor,
    selectedSex,
  ].filter(Boolean).length;

  const clearAllFilters = () => {
    onSearchChange("");
    onSpeciesChange(null);
    onBreedChange(null);
    onEggColorChange(null);
    onSexChange(null);
    onSortChange("name");
  };

  return (
    <div className="space-y-4">
      {/* Search and Filter Toggle Row */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search birds by name, breed, or farm..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="pl-10 pr-10"
          />
          {searchQuery && (
            <Button
              variant="ghost"
              size="icon"
              className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7"
              onClick={() => onSearchChange("")}
            >
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>

        <Button
          variant="outline"
          onClick={() => setShowFilters(!showFilters)}
          className="flex items-center gap-2"
        >
          <Filter className="h-4 w-4" />
          Filters
          {activeFilterCount > 0 && (
            <Badge variant="secondary" className="ml-1 h-5 px-1.5">
              {activeFilterCount}
            </Badge>
          )}
          <ChevronDown
            className={cn(
              "h-4 w-4 transition-transform",
              showFilters && "rotate-180"
            )}
          />
        </Button>
      </div>

      {/* Expandable Filter Panel */}
      {showFilters && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 p-4 bg-muted/30 rounded-lg border">
          <Select
            value={selectedSpecies || "all"}
            onValueChange={(v) => onSpeciesChange(v === "all" ? null : v)}
          >
            <SelectTrigger>
              <SelectValue placeholder="Species" />
            </SelectTrigger>
            <SelectContent>
              {speciesOptions.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={selectedBreed || "all"}
            onValueChange={(v) => onBreedChange(v === "all" ? null : v)}
          >
            <SelectTrigger>
              <SelectValue placeholder="Breed" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Breeds</SelectItem>
              {availableBreeds.map((breed) => (
                <SelectItem key={breed.id} value={breed.id}>
                  {breed.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={selectedEggColor || "all"}
            onValueChange={(v) => onEggColorChange(v === "all" ? null : v)}
          >
            <SelectTrigger>
              <SelectValue placeholder="Egg Color" />
            </SelectTrigger>
            <SelectContent>
              {eggColorOptions.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={selectedSex || "all"}
            onValueChange={(v) => onSexChange(v === "all" ? null : v)}
          >
            <SelectTrigger>
              <SelectValue placeholder="Sex" />
            </SelectTrigger>
            <SelectContent>
              {sexOptions.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={sortBy} onValueChange={onSortChange}>
            <SelectTrigger>
              <SelectValue placeholder="Sort by" />
            </SelectTrigger>
            <SelectContent>
              {sortOptions.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {/* Results Count & Clear */}
      <div className="flex items-center justify-between text-sm">
        <span className="text-muted-foreground">
          {totalResults} {totalResults === 1 ? "bird" : "birds"} found
        </span>
        {(activeFilterCount > 0 || searchQuery) && (
          <Button
            variant="ghost"
            size="sm"
            onClick={clearAllFilters}
            className="text-muted-foreground hover:text-foreground"
          >
            Clear filters
          </Button>
        )}
      </div>
    </div>
  );
}
