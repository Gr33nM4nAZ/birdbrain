import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useCartonEggs } from '@/hooks/useCartonEggs';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { useToast } from '@/hooks/use-toast';
import { EggIcon } from '@/components/EggIcon';
import { X, ChevronDown, ChevronRight, PlusCircle, Check, Package, Undo2, ShoppingCart, FlameKindling, Home } from 'lucide-react';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { cn } from '@/lib/utils';
import confetti from 'canvas-confetti';

interface EggCollectionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selectedBox: any;
  farmId: string;
  cartons: any[];
  onSuccess: () => void;
}

const SHELL_COLORS = ['White', 'Cream', 'Brown', 'Light Brown', 'Dark Brown', 'Blue', 'Blue-Green', 'Green', 'Olive', 'Pink-Tinted', 'Speckled'];
const EGG_SIZES = ['Small', 'Medium', 'Large', 'Extra Large', 'Jumbo'];

// Generate the next carton number
const generateNextCartonNumber = (existingCartons: any[]) => {
  if (existingCartons.length === 0) return 'CRT-001';
  const numbers = existingCartons
    .map(c => {
      const match = c.carton_number?.match(/CRT-(\d+)/);
      return match ? parseInt(match[1], 10) : 0;
    })
    .filter(n => !isNaN(n));
  const maxNumber = numbers.length > 0 ? Math.max(...numbers) : 0;
  return `CRT-${String(maxNumber + 1).padStart(3, '0')}`;
};

// Get color stats from session eggs
const getColorStats = (eggs: any[]) => {
  const stats: Record<string, number> = {};
  eggs.forEach(egg => {
    stats[egg.shell_color] = (stats[egg.shell_color] || 0) + 1;
  });
  return Object.entries(stats)
    .sort((a, b) => b[1] - a[1])
    .map(([color, count]) => ({ color, count }));
};

export function EggCollectionDialog({ 
  open, 
  onOpenChange, 
  selectedBox, 
  farmId, 
  cartons,
  onSuccess 
}: EggCollectionDialogProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  
  // Single source of truth for all egg data
  const { getCartonEggs, getCartonCount, refetch: refetchEggs } = useCartonEggs(farmId);
  
  // State for bulk collection
  const [sessionEggs, setSessionEggs] = useState<any[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);
  const [selectedColor, setSelectedColor] = useState<string | null>(null); // Sticky color mode
  const [activeCartonId, setActiveCartonId] = useState<string>('');
  const [activeCarton, setActiveCarton] = useState<any>(null);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showAllColors, setShowAllColors] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [lastEgg, setLastEgg] = useState<any>(null); // For undo
  const [animatingSlot, setAnimatingSlot] = useState<number | null>(null); // For bounce animation
  
  // Advanced options
  const [eggSize, setEggSize] = useState('Large');
  const [weightG, setWeightG] = useState('');
  
  // Egg destination: 'sale' | 'incubation' | 'farm_consumption'
  type EggDestination = 'sale' | 'incubation' | 'farm_consumption';
  const [eggDestination, setEggDestination] = useState<EggDestination>('sale');
  // Derive incubation flag from destination
  const markForIncubation = eggDestination === 'incubation';

  // Get eggs for the active carton from shared hook
  const cartonEggs = activeCartonId ? getCartonEggs(activeCartonId) : [];

  // Reset state when dialog opens/closes
  useEffect(() => {
    if (open) {
      setSessionEggs([]);
      setSelectedSlot(null);
      setSelectedColor(null);
      setShowAdvanced(false);
      setShowAllColors(false);
      setEggSize('Large');
      setWeightG('');
      setEggDestination('sale');
      setLastEgg(null);
      // Refresh eggs data
      refetchEggs();
      // Auto-select first available carton
      if (cartons.length > 0 && !activeCartonId) {
        setActiveCartonId(cartons[0].id);
        setActiveCarton(cartons[0]);
      }
    }
  }, [open, cartons, refetchEggs]);

  // Update active carton when selection changes
  useEffect(() => {
    if (activeCartonId && activeCartonId !== 'new') {
      const carton = cartons.find(c => c.id === activeCartonId);
      setActiveCarton(carton);
    } else {
      setActiveCarton(null);
    }
  }, [activeCartonId, cartons]);

  // Find next empty slot
  const findNextEmptySlot = useCallback((): number | null => {
    if (!activeCarton) return null;
    const usedSlots = new Set(cartonEggs.map(e => e.carton_slot_number).filter(Boolean));
    for (let i = 1; i <= activeCarton.capacity_eggs; i++) {
      if (!usedSlots.has(i)) return i;
    }
    return null;
  }, [activeCarton, cartonEggs]);

  // Create new carton
  const handleCreateCarton = async () => {
    if (!farmId) return;
    
    const nextNumber = generateNextCartonNumber(cartons);
    const { data: newCarton, error } = await supabase
      .from('cartons')
      .insert({
        farm_id: farmId,
        carton_number: nextNumber,
        capacity_eggs: 12,
        status: 'open'
      })
      .select()
      .single();
    
    if (error) {
      toast({ variant: 'destructive', title: 'Error creating carton', description: error.message });
      return;
    }
    
    toast({ title: `Created ${nextNumber}` });
    onSuccess(); // Refresh cartons list
    setActiveCartonId(newCarton.id);
  };

  // Trigger confetti for full carton
  const triggerConfetti = () => {
    confetti({
      particleCount: 80,
      spread: 60,
      origin: { y: 0.7 },
      colors: ['#8B4513', '#DEB887', '#FFFEF0', '#87CEEB', '#90EE90']
    });
  };

  // Collect egg to specific slot
  const collectEggToSlot = async (color: string, slotNumber?: number) => {
    if (!activeCarton || !selectedBox || !user || !farmId) {
      toast({ variant: 'destructive', title: 'Error', description: 'Please select a carton first' });
      return;
    }

    const targetSlot = slotNumber ?? selectedSlot ?? findNextEmptySlot();
    if (!targetSlot) {
      toast({ variant: 'destructive', title: 'Carton full', description: 'No empty slots available' });
      return;
    }

    // Check if slot is already taken
    const slotTaken = cartonEggs.some(e => e.carton_slot_number === targetSlot);
    if (slotTaken) {
      toast({ variant: 'destructive', title: 'Slot occupied', description: `Slot ${targetSlot} already has an egg` });
      return;
    }

    setIsLoading(true);
    
    try {
      // Create collection log
      const { data: collectionLog } = await supabase
        .from('egg_collection_logs')
        .insert({
          farm_id: farmId,
          collected_by_user_id: user.id,
          total_eggs_collected: 1,
          related_housing_id: selectedBox.housing_id,
          related_nesting_box_id: selectedBox.id
        })
        .select()
        .single();

      // Insert egg with slot number
      const { data, error } = await supabase.from('eggs').insert({
        farm_id: farmId,
        nesting_box_id: selectedBox.id,
        carton_id: activeCarton.id,
        shell_color: color,
        egg_size: eggSize,
        carton_slot_number: targetSlot,
        laid_date: new Date().toISOString().split('T')[0],
        status: eggDestination === 'farm_consumption' ? 'farm_consumption' : 'in_carton',
        is_for_incubation: markForIncubation,
        weight_g: weightG ? parseFloat(weightG) : null,
        collection_log_id: collectionLog?.id || null
      }).select().single();

      if (error) throw error;

      // Animate the slot
      setAnimatingSlot(targetSlot);
      setTimeout(() => setAnimatingSlot(null), 300);

      // Update session eggs (local for this collection session)
      setSessionEggs(prev => [...prev, data]);
      setLastEgg(data);
      setSelectedSlot(null);
      
      // Refresh shared egg data
      await refetchEggs();
      
      // Check if carton is now full
      const newCount = cartonEggs.length + 1;
      if (newCount >= activeCarton.capacity_eggs) {
        triggerConfetti();
        toast({ title: '🎉 Carton full!', description: 'Great job filling this carton!' });
      }
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Error', description: error.message });
    } finally {
      setIsLoading(false);
    }
  };

  // Remove egg from carton
  const removeEgg = async (eggId: string, slotNumber: number) => {
    setIsLoading(true);
    try {
      const { error } = await supabase.from('eggs').delete().eq('id', eggId);
      if (error) throw error;

      setSessionEggs(prev => prev.filter(e => e.id !== eggId));
      if (lastEgg?.id === eggId) setLastEgg(null);
      
      // Refresh shared egg data
      await refetchEggs();
      
      toast({ title: `Egg removed from slot ${slotNumber}` });
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Error', description: error.message });
    } finally {
      setIsLoading(false);
    }
  };

  // Undo last egg
  const undoLastEgg = async () => {
    if (!lastEgg) return;
    await removeEgg(lastEgg.id, lastEgg.carton_slot_number);
    setLastEgg(null);
  };

  // Handle color button click (toggle sticky mode)
  const handleColorClick = (color: string) => {
    if (selectedColor === color) {
      setSelectedColor(null); // Deselect
    } else {
      setSelectedColor(color); // Select this color
      setSelectedSlot(null); // Clear slot selection when switching to sticky mode
    }
  };

  // Handle slot click
  const handleSlotClick = (egg: any, slotNumber: number) => {
    if (egg) {
      // Remove egg if slot has one
      removeEgg(egg.id, slotNumber);
    } else if (selectedColor) {
      // Sticky mode: add egg of selected color
      collectEggToSlot(selectedColor, slotNumber);
    } else {
      // No color selected: toggle slot selection
      setSelectedSlot(selectedSlot === slotNumber ? null : slotNumber);
    }
  };

  // Handle closing dialog
  const handleClose = () => {
    if (sessionEggs.length > 0) {
      onSuccess(); // Refresh data
    }
    onOpenChange(false);
  };

  // Calculate grid columns based on carton capacity
  const getGridCols = () => {
    if (!activeCarton) return 6;
    if (activeCarton.capacity_eggs <= 6) return 3;
    if (activeCarton.capacity_eggs <= 12) return 4;
    if (activeCarton.capacity_eggs <= 18) return 6;
    return 6;
  };

  const eggCount = cartonEggs.length;
  const capacity = activeCarton?.capacity_eggs || 12;
  const colorStats = getColorStats(sessionEggs);

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-md sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between">
            <span>Collect Eggs from {selectedBox?.name_or_number}</span>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Session summary with color breakdown */}
          {sessionEggs.length > 0 && (
            <div className="bg-primary/10 text-primary text-sm px-3 py-2 rounded-lg space-y-1">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-medium">
                  <Check className="h-4 w-4" />
                  {sessionEggs.length} egg{sessionEggs.length !== 1 ? 's' : ''} collected
                </div>
                {lastEgg && (
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    className="h-7 px-2 text-xs hover:bg-primary/20"
                    onClick={undoLastEgg}
                    disabled={isLoading}
                  >
                    <Undo2 className="h-3 w-3 mr-1" />
                    Undo
                  </Button>
                )}
              </div>
              {colorStats.length > 0 && (
                <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs opacity-80">
                  {colorStats.map(({ color, count }) => (
                    <span key={color} className="flex items-center gap-1">
                      <EggIcon color={color} size="xs" />
                      {count} {color}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Carton selection */}
          <div className="flex gap-2">
            <div className="flex-1">
              <Label className="text-xs text-muted-foreground mb-1 block">Carton</Label>
              <Select value={activeCartonId} onValueChange={setActiveCartonId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select carton" />
                </SelectTrigger>
                <SelectContent>
                  {cartons.map(c => {
                    // Use shared hook for count - single source of truth
                    const count = getCartonCount(c.id);
                    return (
                      <SelectItem key={c.id} value={c.id}>
                        <div className="flex items-center gap-2">
                          <Package className="h-3 w-3" />
                          {c.carton_number} ({count}/{c.capacity_eggs})
                        </div>
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-end">
              <Button variant="outline" size="icon" onClick={handleCreateCarton} title="Create new carton">
                <PlusCircle className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Visual carton grid */}
          {activeCarton && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>
                  {selectedColor 
                    ? `Tap slots to add ${selectedColor} eggs` 
                    : 'Select a color below, then tap slots'}
                </span>
                <span className="font-medium">{eggCount}/{capacity}</span>
              </div>
              
              <div 
                className={cn(
                  "grid gap-2 p-3 bg-muted/30 rounded-lg border",
                  selectedColor && "border-primary/30 bg-primary/5"
                )}
                style={{ gridTemplateColumns: `repeat(${getGridCols()}, minmax(0, 1fr))` }}
              >
                {Array.from({ length: capacity }).map((_, index) => {
                  const slotNumber = index + 1;
                  const egg = cartonEggs.find(e => e.carton_slot_number === slotNumber);
                  const isSelected = selectedSlot === slotNumber;
                  const isAnimating = animatingSlot === slotNumber;

                  return (
                    <button
                      key={index}
                      type="button"
                      disabled={isLoading}
                      onClick={() => handleSlotClick(egg, slotNumber)}
                      className={cn(
                        "aspect-square rounded-lg flex items-center justify-center transition-all duration-200",
                        "focus:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                        egg 
                          ? "bg-background border hover:bg-destructive/10 hover:border-destructive/30"
                          : isSelected
                            ? "bg-primary/20 border-primary border-2"
                            : selectedColor
                              ? "bg-background/80 border border-dashed border-muted-foreground/40 hover:bg-primary/10 hover:border-primary/50"
                              : "bg-background/50 border border-dashed border-muted-foreground/30 hover:bg-muted",
                        isAnimating && "animate-bounce"
                      )}
                      title={egg ? `${egg.shell_color} egg - Click to remove` : `Slot ${slotNumber}`}
                    >
                      {egg ? (
                        <div className="relative group">
                          <EggIcon color={egg.shell_color} size="md" />
                          <X className="absolute -top-1 -right-1 h-3 w-3 text-destructive opacity-0 group-hover:opacity-100 transition-opacity" />
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground/50">{slotNumber}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Color buttons */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-xs text-muted-foreground">Egg Color</Label>
              {selectedColor && (
                <Button 
                  variant="ghost" 
                  size="sm" 
                  className="h-6 px-2 text-xs"
                  onClick={() => setSelectedColor(null)}
                >
                  Clear selection
                </Button>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {(showAllColors ? SHELL_COLORS : SHELL_COLORS.slice(0, 6)).map(color => (
                <button
                  key={color}
                  type="button"
                  disabled={isLoading}
                  onClick={() => handleColorClick(color)}
                  className={cn(
                    "flex items-center gap-1.5 px-2 py-1.5 rounded-full text-xs transition-all",
                    "border focus:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                    selectedColor === color
                      ? "bg-primary/20 border-primary text-primary font-medium ring-2 ring-primary/30"
                      : "bg-background hover:bg-muted border-muted-foreground/20"
                  )}
                >
                  <EggIcon color={color} size="sm" />
                  <span>{color}</span>
                  {selectedColor === color && <Check className="h-3 w-3" />}
                </button>
              ))}
            </div>
            {!showAllColors && (
              <Button
                variant="ghost"
                size="sm"
                className="text-xs text-muted-foreground"
                onClick={() => setShowAllColors(true)}
              >
                Show all colors...
              </Button>
            )}
          </div>

          {/* Advanced options */}
          <Collapsible open={showAdvanced} onOpenChange={setShowAdvanced}>
            <CollapsibleTrigger asChild>
              <Button variant="ghost" size="sm" className="w-full justify-between text-xs text-muted-foreground">
                Advanced options
                {showAdvanced ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent className="space-y-3 pt-2">
              <div>
                <Label className="text-xs">Size</Label>
                <Select value={eggSize} onValueChange={setEggSize}>
                  <SelectTrigger className="h-8 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {EGG_SIZES.map(size => (
                      <SelectItem key={size} value={size}>{size}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">Weight (g)</Label>
                <Input 
                  type="number" 
                  value={weightG} 
                  onChange={(e) => setWeightG(e.target.value)}
                  placeholder="Optional"
                  className="h-8 text-sm"
                />
              </div>
              {/* Egg destination selector */}
              <div className="space-y-2">
                <Label className="text-xs">Egg Destination</Label>
                <ToggleGroup 
                  type="single" 
                  value={eggDestination} 
                  onValueChange={(v) => v && setEggDestination(v as EggDestination)}
                  className="w-full grid grid-cols-3"
                >
                  <ToggleGroupItem 
                    value="sale" 
                    className="flex-1 gap-1 text-xs data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
                  >
                    <ShoppingCart className="h-3 w-3" />
                    Sale
                  </ToggleGroupItem>
                  <ToggleGroupItem 
                    value="incubation" 
                    className="flex-1 gap-1 text-xs data-[state=on]:bg-amber-500 data-[state=on]:text-white"
                  >
                    <FlameKindling className="h-3 w-3" />
                    Hatch
                  </ToggleGroupItem>
                  <ToggleGroupItem 
                    value="farm_consumption" 
                    className="flex-1 gap-1 text-xs data-[state=on]:bg-emerald-600 data-[state=on]:text-white"
                  >
                    <Home className="h-3 w-3" />
                    Home
                  </ToggleGroupItem>
                </ToggleGroup>
              </div>
            </CollapsibleContent>
          </Collapsible>

          {/* Done button */}
          <Button onClick={handleClose} className="w-full">
            Done {sessionEggs.length > 0 && `(${sessionEggs.length} collected)`}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
