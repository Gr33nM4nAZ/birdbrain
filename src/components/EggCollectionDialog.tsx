import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { useToast } from '@/hooks/use-toast';
import { EggIcon } from '@/components/EggIcon';
import { X, ChevronDown, ChevronRight, PlusCircle, Check, Package, Undo2 } from 'lucide-react';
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
  
  // State for bulk collection
  const [sessionEggs, setSessionEggs] = useState<any[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);
  const [selectedColor, setSelectedColor] = useState<string | null>(null); // Sticky color mode
  const [activeCartonId, setActiveCartonId] = useState<string>('');
  const [activeCarton, setActiveCarton] = useState<any>(null);
  const [cartonEggs, setCartonEggs] = useState<any[]>([]);
  const [cartonEggCounts, setCartonEggCounts] = useState<Record<string, number>>({}); // Single source of truth for counts
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showAllColors, setShowAllColors] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [lastEgg, setLastEgg] = useState<any>(null); // For undo
  const [animatingSlot, setAnimatingSlot] = useState<number | null>(null); // For bounce animation
  
  // Advanced options
  const [eggSize, setEggSize] = useState('Large');
  const [weightG, setWeightG] = useState('');
  const [markForIncubation, setMarkForIncubation] = useState(false);

  // Fetch egg counts for ALL cartons - single source of truth
  const fetchAllCartonCounts = useCallback(async () => {
    if (cartons.length === 0) return;
    
    const cartonIds = cartons.map(c => c.id);
    const { data } = await supabase
      .from('eggs')
      .select('carton_id')
      .in('carton_id', cartonIds)
      .eq('status', 'in_carton');
    
    const counts: Record<string, number> = {};
    cartonIds.forEach(id => { counts[id] = 0; }); // Initialize all to 0
    (data || []).forEach(egg => {
      counts[egg.carton_id] = (counts[egg.carton_id] || 0) + 1;
    });
    setCartonEggCounts(counts);
  }, [cartons]);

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
      setMarkForIncubation(false);
      setLastEgg(null);
      // Fetch counts for all cartons
      fetchAllCartonCounts();
      // Auto-select first available carton
      if (cartons.length > 0 && !activeCartonId) {
        setActiveCartonId(cartons[0].id);
      }
    }
  }, [open, cartons, fetchAllCartonCounts]);

  // Fetch eggs for selected carton and auto-assign missing slot numbers
  const fetchCartonEggs = useCallback(async (cartonId: string) => {
    if (!cartonId || cartonId === 'new') {
      setCartonEggs([]);
      setActiveCarton(null);
      return;
    }
    
    const carton = cartons.find(c => c.id === cartonId);
    setActiveCarton(carton);
    
    const { data } = await supabase
      .from('eggs')
      .select('*')
      .eq('carton_id', cartonId)
      .eq('status', 'in_carton')
      .order('carton_slot_number', { nullsFirst: false });
    
    if (!data) {
      setCartonEggs([]);
      return;
    }
    
    // Auto-assign slot numbers to eggs that don't have them
    const usedSlots = new Set(data.filter(e => e.carton_slot_number).map(e => e.carton_slot_number));
    let nextSlot = 1;
    const capacity = carton?.capacity_eggs || 12;
    
    const updatedEggs = await Promise.all(data.map(async (egg) => {
      if (egg.carton_slot_number) return egg;
      
      // Find next available slot
      while (usedSlots.has(nextSlot) && nextSlot <= capacity) nextSlot++;
      if (nextSlot > capacity) return egg; // No slots available
      
      usedSlots.add(nextSlot);
      
      // Update in database
      await supabase.from('eggs')
        .update({ carton_slot_number: nextSlot })
        .eq('id', egg.id);
      
      return { ...egg, carton_slot_number: nextSlot };
    }));
    
    setCartonEggs(updatedEggs);
    
    // Update count for this carton
    setCartonEggCounts(prev => ({
      ...prev,
      [cartonId]: updatedEggs.length
    }));
  }, [cartons]);

  // Fetch carton eggs when selection changes
  useEffect(() => {
    if (activeCartonId && activeCartonId !== 'new') {
      fetchCartonEggs(activeCartonId);
    } else {
      setCartonEggs([]);
      setActiveCarton(null);
    }
  }, [activeCartonId, fetchCartonEggs]);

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
        status: 'in_carton',
        is_for_incubation: markForIncubation,
        weight_g: weightG ? parseFloat(weightG) : null,
        collection_log_id: collectionLog?.id || null
      }).select().single();

      if (error) throw error;

      // Animate the slot
      setAnimatingSlot(targetSlot);
      setTimeout(() => setAnimatingSlot(null), 300);

      // Update local state
      setCartonEggs(prev => [...prev, data]);
      setSessionEggs(prev => [...prev, data]);
      setLastEgg(data);
      setSelectedSlot(null);
      
      // Update carton counts
      setCartonEggCounts(prev => ({
        ...prev,
        [activeCartonId]: (prev[activeCartonId] || 0) + 1
      }));
      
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

      setCartonEggs(prev => prev.filter(e => e.id !== eggId));
      setSessionEggs(prev => prev.filter(e => e.id !== eggId));
      if (lastEgg?.id === eggId) setLastEgg(null);
      
      // Update carton counts
      setCartonEggCounts(prev => ({
        ...prev,
        [activeCartonId]: Math.max(0, (prev[activeCartonId] || 0) - 1)
      }));
      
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
                    // Use live count for selected carton, cached count for others
                    const count = c.id === activeCartonId 
                      ? cartonEggs.length 
                      : (cartonEggCounts[c.id] || 0);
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
                        "aspect-square rounded-lg border-2 flex items-center justify-center transition-all",
                        "hover:border-primary/50 focus:outline-none focus:ring-2 focus:ring-primary/20",
                        egg 
                          ? "border-transparent bg-card group cursor-pointer" 
                          : "border-dashed border-muted-foreground/30",
                        isSelected && "ring-2 ring-primary border-primary bg-primary/5",
                        selectedColor && !egg && "hover:bg-primary/10 border-primary/20",
                        isLoading && "opacity-50 cursor-not-allowed",
                        isAnimating && "animate-scale-in"
                      )}
                      title={egg ? `Slot ${slotNumber}: ${egg.shell_color} - Click to remove` : selectedColor ? `Click to add ${selectedColor} egg` : `Slot ${slotNumber}`}
                    >
                      {egg ? (
                        <div className="relative">
                          <EggIcon color={egg.shell_color} size="lg" />
                          <div className="absolute inset-0 bg-black/50 rounded-lg opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                            <X className="h-4 w-4 text-white" />
                          </div>
                        </div>
                      ) : selectedColor ? (
                        <div className="opacity-25 hover:opacity-50 transition-opacity">
                          <EggIcon color={selectedColor} size="md" />
                        </div>
                      ) : (
                        <span className={cn(
                          "text-xs",
                          isSelected ? "text-primary font-medium" : "text-muted-foreground/50"
                        )}>
                          {slotNumber}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Quick color buttons */}
          {activeCarton && (
            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground">
                {selectedColor 
                  ? <span className="text-primary font-medium">🎯 {selectedColor} selected - tap slots above</span>
                  : selectedSlot 
                    ? `Add to slot ${selectedSlot}:` 
                    : 'Select a color:'}
              </Label>
              <div className="grid grid-cols-4 gap-2">
                {SHELL_COLORS.slice(0, showAllColors ? undefined : 8).map(color => {
                  const isActive = selectedColor === color;
                  return (
                    <Button
                      key={color}
                      variant="outline"
                      size="sm"
                      disabled={isLoading || eggCount >= capacity}
                      className={cn(
                        "h-14 flex flex-col items-center gap-1 transition-all",
                        isActive 
                          ? "ring-2 ring-primary bg-primary/10 border-primary shadow-md" 
                          : "hover:bg-primary/5 hover:border-primary/30"
                      )}
                      onClick={() => handleColorClick(color)}
                    >
                      <div className="relative">
                        <EggIcon color={color} size="md" />
                        {isActive && (
                          <div className="absolute -top-1 -right-1 bg-primary rounded-full p-0.5">
                            <Check className="h-2 w-2 text-primary-foreground" />
                          </div>
                        )}
                      </div>
                      <span className={cn(
                        "text-[10px] truncate w-full text-center",
                        isActive && "font-medium text-primary"
                      )}>{color}</span>
                    </Button>
                  );
                })}
              </div>
              {SHELL_COLORS.length > 8 && (
                <Button 
                  variant="ghost" 
                  size="sm" 
                  className="w-full text-xs"
                  onClick={() => setShowAllColors(!showAllColors)}
                >
                  {showAllColors ? 'Show less' : `Show all ${SHELL_COLORS.length} colors`}
                  <ChevronDown className={cn("h-3 w-3 ml-1 transition-transform", showAllColors && "rotate-180")} />
                </Button>
              )}
            </div>
          )}

          {/* Advanced options */}
          <Collapsible open={showAdvanced} onOpenChange={setShowAdvanced}>
            <CollapsibleTrigger asChild>
              <Button variant="ghost" size="sm" className="w-full justify-start text-muted-foreground">
                {showAdvanced ? <ChevronDown className="h-4 w-4 mr-2" /> : <ChevronRight className="h-4 w-4 mr-2" />}
                Advanced Options
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent className="space-y-3 pt-2">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs">Egg Size</Label>
                  <Select value={eggSize} onValueChange={setEggSize}>
                    <SelectTrigger className="h-9">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {EGG_SIZES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-xs">Weight (g)</Label>
                  <Input 
                    type="number"
                    step="0.1"
                    value={weightG}
                    onChange={(e) => setWeightG(e.target.value)}
                    placeholder="Optional"
                    className="h-9"
                  />
                </div>
              </div>
              <div className="flex items-center justify-between">
                <Label className="text-xs">Mark for Incubation</Label>
                <Switch 
                  checked={markForIncubation} 
                  onCheckedChange={setMarkForIncubation}
                />
              </div>
            </CollapsibleContent>
          </Collapsible>

          {/* Done button */}
          <Button className="w-full" onClick={handleClose}>
            Done
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}