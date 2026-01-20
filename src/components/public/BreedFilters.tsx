import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Search, X, SlidersHorizontal } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useState } from "react";

interface BreedFiltersProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  selectedSpecies: string | null;
  onSpeciesChange: (species: string | null) => void;
  selectedPurpose: string | null;
  onPurposeChange: (purpose: string | null) => void;
  beginnerOnly: boolean;
  onBeginnerOnlyChange: (value: boolean) => void;
  sortBy: string;
  onSortChange: (sort: string) => void;
  totalResults: number;
}

const speciesOptions = [
  { value: "Chicken", label: "🐔 Chickens" },
  { value: "Duck", label: "🦆 Ducks" },
  { value: "Goose", label: "🪿 Geese" },
  { value: "Turkey", label: "🦃 Turkeys" },
  { value: "Quail", label: "🐦 Quail" },
  { value: "Guinea Fowl", label: "🐓 Guinea Fowl" },
  { value: "Peafowl", label: "🦚 Peafowl" },
  { value: "Pheasant", label: "🐦 Pheasants" },
];

const purposeOptions = [
  { value: "Eggs", label: "Egg Layer" },
  { value: "Meat", label: "Meat Bird" },
  { value: "Dual", label: "Dual Purpose" },
  { value: "Ornamental", label: "Ornamental" },
  { value: "Pet", label: "Pet" },
];

const sortOptions = [
  { value: "name", label: "Name (A-Z)" },
  { value: "eggs", label: "Eggs per Year" },
  { value: "beginner", label: "Beginner Friendly First" },
];

export function BreedFilters({
  searchQuery,
  onSearchChange,
  selectedSpecies,
  onSpeciesChange,
  selectedPurpose,
  onPurposeChange,
  beginnerOnly,
  onBeginnerOnlyChange,
  sortBy,
  onSortChange,
  totalResults,
}: BreedFiltersProps) {
  const [showFilters, setShowFilters] = useState(false);
  
  const activeFilterCount = [
    selectedSpecies,
    selectedPurpose,
    beginnerOnly ? "beginner" : null,
  ].filter(Boolean).length;

  const clearAllFilters = () => {
    onSearchChange("");
    onSpeciesChange(null);
    onPurposeChange(null);
    onBeginnerOnlyChange(false);
    onSortChange("name");
  };

  return (
    <div className="space-y-4">
      {/* Search Bar */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search breeds..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="pl-10"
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
          variant={showFilters ? "secondary" : "outline"}
          onClick={() => setShowFilters(!showFilters)}
          className="gap-2"
        >
          <SlidersHorizontal className="h-4 w-4" />
          Filters
          {activeFilterCount > 0 && (
            <Badge className="ml-1 h-5 w-5 p-0 flex items-center justify-center text-xs">
              {activeFilterCount}
            </Badge>
          )}
        </Button>
      </div>

      {/* Expandable Filters */}
      <div
        className={cn(
          "grid gap-4 overflow-hidden transition-all duration-300",
          showFilters ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
        )}
      >
        <div className="min-h-0">
          <div className="flex flex-wrap gap-4 p-4 bg-muted/50 rounded-xl">
            {/* Species Filter */}
            <div className="flex-1 min-w-[200px]">
              <Label className="text-xs text-muted-foreground mb-1.5 block">Species</Label>
              <Select
                value={selectedSpecies || "all"}
                onValueChange={(v) => onSpeciesChange(v === "all" ? null : v)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="All Species" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Species</SelectItem>
                  {speciesOptions.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Purpose Filter */}
            <div className="flex-1 min-w-[200px]">
              <Label className="text-xs text-muted-foreground mb-1.5 block">Purpose</Label>
              <Select
                value={selectedPurpose || "all"}
                onValueChange={(v) => onPurposeChange(v === "all" ? null : v)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="All Purposes" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Purposes</SelectItem>
                  {purposeOptions.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Sort */}
            <div className="flex-1 min-w-[200px]">
              <Label className="text-xs text-muted-foreground mb-1.5 block">Sort By</Label>
              <Select value={sortBy} onValueChange={onSortChange}>
                <SelectTrigger>
                  <SelectValue />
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

            {/* Beginner Toggle */}
            <div className="flex items-end gap-2 pb-2">
              <Switch
                id="beginner-only"
                checked={beginnerOnly}
                onCheckedChange={onBeginnerOnlyChange}
              />
              <Label htmlFor="beginner-only" className="text-sm cursor-pointer">
                Beginner Friendly
              </Label>
            </div>
          </div>
        </div>
      </div>

      {/* Results Count & Clear */}
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          Showing <span className="font-medium text-foreground">{totalResults}</span> breeds
        </p>
        {activeFilterCount > 0 && (
          <Button variant="ghost" size="sm" onClick={clearAllFilters}>
            <X className="h-3 w-3 mr-1" />
            Clear filters
          </Button>
        )}
      </div>
    </div>
  );
}
