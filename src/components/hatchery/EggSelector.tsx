import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useFarm } from '@/hooks/useFarm';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

import { ScrollArea } from '@/components/ui/scroll-area';
import { EggIcon } from '@/components/EggIcon';
import { Package, FlameKindling, Egg, Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';

interface EggWithDetails {
  id: string;
  shell_color: string;
  laid_date: string;
  bird_id: string | null;
  carton_id: string;
  is_for_incubation: boolean;
  bird?: {
    display_name: string | null;
    leg_band_id: string | null;
    farm_breed_id: string;
    farm_breed?: {
      id: string;
      local_name: string | null;
      global_breed?: {
        common_name: string;
      } | null;
    };
  } | null;
}

interface CartonWithEggs {
  id: string;
  carton_number: string;
  is_for_incubation: boolean;
  eggs: EggWithDetails[];
}

interface EggSelectorProps {
  onSelectionChange: (eggs: EggWithDetails[]) => void;
  selectedEggs: EggWithDetails[];
}

export function EggSelector({ onSelectionChange, selectedEggs }: EggSelectorProps) {
  const { currentFarm } = useFarm();
  const [cartons, setCartons] = useState<CartonWithEggs[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchCartons = async () => {
      if (!currentFarm) return;

      // Fetch cartons with eggs that are available for incubation
      const { data: cartonsData } = await supabase
        .from('cartons')
        .select('id, carton_number, is_for_incubation')
        .eq('farm_id', currentFarm.id)
        .in('status', ['open', 'full'])
        .order('carton_number');

      if (!cartonsData) {
        setLoading(false);
        return;
      }

      // Fetch eggs with bird info for each carton
      // Use bird_id hint to resolve ambiguity (eggs has both bird_id and guessed_bird_id referencing farm_birds)
      const { data: eggsData } = await supabase
        .from('eggs')
        .select(`
          id, shell_color, laid_date, bird_id, carton_id, is_for_incubation,
          bird:farm_birds!eggs_bird_id_fkey(
            display_name, leg_band_id, farm_breed_id,
            farm_breed:farm_breeds(id, local_name, global_breed:global_breeds(common_name))
          )
        `)
        .eq('farm_id', currentFarm.id)
        .eq('status', 'in_carton')
        .in('carton_id', cartonsData.map(c => c.id));

      // Group eggs by carton
      const cartonsWithEggs: CartonWithEggs[] = cartonsData.map(carton => ({
        ...carton,
        eggs: (eggsData || []).filter(e => e.carton_id === carton.id) as EggWithDetails[],
      })).filter(c => c.eggs.length > 0);

      setCartons(cartonsWithEggs);
      setLoading(false);
    };

    fetchCartons();
  }, [currentFarm]);

  const toggleEgg = (egg: EggWithDetails) => {
    const isSelected = selectedEggs.some(e => e.id === egg.id);
    if (isSelected) {
      onSelectionChange(selectedEggs.filter(e => e.id !== egg.id));
    } else {
      onSelectionChange([...selectedEggs, egg]);
    }
  };

  const toggleCarton = (carton: CartonWithEggs) => {
    const cartonEggIds = carton.eggs.map(e => e.id);
    const allSelected = carton.eggs.every(e => selectedEggs.some(se => se.id === e.id));
    
    if (allSelected) {
      // Deselect all from this carton
      onSelectionChange(selectedEggs.filter(e => !cartonEggIds.includes(e.id)));
    } else {
      // Select all from this carton
      const newEggs = carton.eggs.filter(e => !selectedEggs.some(se => se.id === e.id));
      onSelectionChange([...selectedEggs, ...newEggs]);
    }
  };

  const getBirdName = (egg: EggWithDetails): string => {
    if (!egg.bird) return 'Unknown';
    if (egg.bird.display_name) return egg.bird.display_name;
    if (egg.bird.leg_band_id) return egg.bird.leg_band_id;
    return egg.bird.farm_breed?.local_name || egg.bird.farm_breed?.global_breed?.common_name || 'Unknown';
  };

  const getBreedName = (egg: EggWithDetails): string => {
    if (!egg.bird?.farm_breed) return 'Unknown Breed';
    return egg.bird.farm_breed.local_name || egg.bird.farm_breed.global_breed?.common_name || 'Unknown Breed';
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="py-8 text-center">
          <div className="animate-pulse">Loading eggs...</div>
        </CardContent>
      </Card>
    );
  }

  if (cartons.length === 0) {
    return (
      <Card>
        <CardContent className="py-8 text-center">
          <Egg className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
          <p className="text-muted-foreground">No eggs available for incubation</p>
          <p className="text-sm text-muted-foreground mt-1">
            Collect eggs first using the egg collection duty
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Selection Summary */}
      {selectedEggs.length > 0 && (
        <div className="flex items-center justify-between p-3 bg-primary/10 rounded-lg">
          <div className="flex items-center gap-2">
            <Check className="h-4 w-4 text-primary" />
            <span className="font-medium">{selectedEggs.length} eggs selected</span>
          </div>
          <Button type="button" variant="ghost" size="sm" onClick={() => onSelectionChange([])}>
            Clear
          </Button>
        </div>
      )}

      <ScrollArea className="h-[400px]">
        <div className="space-y-4 pr-4">
          {cartons.map(carton => {
            const cartonSelected = carton.eggs.every(e => selectedEggs.some(se => se.id === e.id));
            const someSelected = carton.eggs.some(e => selectedEggs.some(se => se.id === e.id));

            return (
              <Card key={carton.id} className={cn(
                "transition-all",
                someSelected && "ring-2 ring-primary/50"
              )}>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <CardTitle className="font-heading text-base flex items-center gap-2">
                      <Package className="h-4 w-4" />
                      {carton.carton_number}
                      {carton.is_for_incubation && (
                        <Badge variant="secondary" className="text-xs">
                          <FlameKindling className="h-3 w-3 mr-1" />
                          Incubation
                        </Badge>
                      )}
                    </CardTitle>
                    <Button
                      type="button"
                      variant={cartonSelected ? "default" : "outline"}
                      size="sm"
                      onClick={() => toggleCarton(carton)}
                    >
                      {cartonSelected ? 'Deselect All' : 'Select All'}
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {carton.eggs.map(egg => {
                      const isSelected = selectedEggs.some(e => e.id === egg.id);
                      return (
                        <div
                          key={egg.id}
                          className={cn(
                            "flex items-center gap-2 p-2 rounded-lg border cursor-pointer transition-all",
                            isSelected 
                              ? "bg-primary/10 border-primary" 
                              : "hover:bg-muted/50 border-border"
                          )}
                          onClick={() => toggleEgg(egg)}
                        >
                          <div className={cn(
                            "h-4 w-4 rounded-sm border flex items-center justify-center shrink-0",
                            isSelected 
                              ? "bg-primary border-primary text-primary-foreground" 
                              : "border-muted-foreground/50"
                          )}>
                            {isSelected && <Check className="h-3 w-3" />}
                          </div>
                          <EggIcon color={egg.shell_color} size="md" />
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-medium truncate">
                              {egg.bird_id ? getBirdName(egg) : egg.shell_color}
                            </p>
                            <p className="text-[10px] text-muted-foreground">
                              {egg.bird_id ? getBreedName(egg) : format(new Date(egg.laid_date), 'MMM d')}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </ScrollArea>
    </div>
  );
}
