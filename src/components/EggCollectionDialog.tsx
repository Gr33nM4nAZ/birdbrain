import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useCartonEggs } from '@/hooks/useCartonEggs';
import { useElevenLabsVoice } from '@/hooks/useElevenLabsVoice';
import { useEggVoiceCommands } from '@/hooks/useEggVoiceCommands';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { useToast } from '@/hooks/use-toast';
import { EggIcon } from '@/components/EggIcon';
import { Badge } from '@/components/ui/badge';
import { X, ChevronDown, ChevronRight, PlusCircle, Check, Package, Loader2, Mic, MicOff, Trash2, CheckCircle2, ShoppingCart, FlameKindling, Home } from 'lucide-react';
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

// Carton interface with destination
interface Carton {
  id: string;
  carton_number: string;
  capacity_eggs: number;
  destination?: 'sale' | 'incubation' | 'farm_consumption';
  is_for_incubation?: boolean;
}

// Staged egg (not yet saved to DB) - destination inherited from carton
interface StagedEgg {
  id: string;
  shell_color: string;
  egg_size: string;
  weight_g: number | null;
  slot_number: number;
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

// Get color stats from staged eggs
const getColorStats = (eggs: StagedEgg[]) => {
  const stats: Record<string, number> = {};
  eggs.forEach(egg => {
    stats[egg.shell_color] = (stats[egg.shell_color] || 0) + 1;
  });
  return Object.entries(stats)
    .sort((a, b) => b[1] - a[1])
    .map(([color, count]) => ({ color, count }));
};

// Get purpose badge for carton destination
const getPurposeBadge = (destination?: string) => {
  switch (destination) {
    case 'incubation':
      return { icon: FlameKindling, label: 'Hatch', color: 'text-orange-500' };
    case 'farm_consumption':
      return { icon: Home, label: 'Home', color: 'text-blue-500' };
    default:
      return { icon: ShoppingCart, label: 'Sale', color: 'text-green-500' };
  }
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
  
  // State for staged eggs (local before confirmation)
  const [stagedEggs, setStagedEggs] = useState<StagedEgg[]>([]);
  const [savedEggsCount, setSavedEggsCount] = useState(0);
  const [selectedColor, setSelectedColor] = useState<string | null>(null); // Sticky color mode
  const [activeCartonId, setActiveCartonId] = useState<string>('');
  const [activeCarton, setActiveCarton] = useState<Carton | null>(null);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showAllColors, setShowAllColors] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  
  // Advanced options
  const [eggSize, setEggSize] = useState('Large');
  const [weightG, setWeightG] = useState('');

  // Get eggs for the active carton from shared hook (already saved)
  const cartonEggs = activeCartonId ? getCartonEggs(activeCartonId) : [];

  // Voice commands hook
  const { parseTranscript } = useEggVoiceCommands(SHELL_COLORS.slice(0, 6));

  // Voice transcript buffer for debounced processing
  const transcriptBufferRef = useRef<string[]>([]);
  const processTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Voice input handler with debounce
  const handleVoiceTranscript = useCallback((text: string) => {
    transcriptBufferRef.current.push(text);
    
    if (processTimeoutRef.current) {
      clearTimeout(processTimeoutRef.current);
    }
    
    processTimeoutRef.current = setTimeout(() => {
      const fullTranscript = transcriptBufferRef.current.join(' ');
      transcriptBufferRef.current = [];
      
      const commands = parseTranscript(fullTranscript);
      if (commands.length > 0) {
        let totalStaged = 0;
        for (const cmd of commands) {
          // Handle set_carton command
          if (cmd.action === 'set_carton' && cmd.carton) {
            const matchedCarton = cartons.find(c => 
              c.carton_number.toLowerCase().includes(cmd.carton!.toLowerCase()) ||
              c.carton_number.endsWith(cmd.carton!)
            );
            if (matchedCarton) {
              setActiveCartonId(matchedCarton.id);
              toast({ title: `Switched to ${matchedCarton.carton_number}` });
            }
          }
          // Handle egg collection
          if (cmd.action === 'collect' && cmd.color) {
            for (let i = 0; i < cmd.count; i++) {
              stageEggRef.current?.(cmd.color);
              totalStaged++;
            }
          }
        }
        if (totalStaged > 0) {
          toast({
            title: `Voice: ${totalStaged} egg${totalStaged > 1 ? 's' : ''} staged`,
            description: 'Tap "Confirm & Add" to save',
          });
        }
      }
    }, 1500);
  }, [parseTranscript, toast, cartons]);

  const {
    isListening,
    isConnecting,
    startListening,
    stopListening,
    partialTranscript,
  } = useElevenLabsVoice({
    onTranscript: handleVoiceTranscript,
    onError: (error) => toast({ variant: 'destructive', title: 'Voice Error', description: error }),
  });

  // Ref for voice handler
  const stageEggRef = useRef<((color: string) => void) | null>(null);

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (processTimeoutRef.current) {
        clearTimeout(processTimeoutRef.current);
      }
    };
  }, []);

  // Reset state when dialog opens/closes
  useEffect(() => {
    if (open) {
      setStagedEggs([]);
      setSavedEggsCount(0);
      setSelectedColor(null);
      setShowAdvanced(false);
      setShowAllColors(false);
      setEggSize('Large');
      setWeightG('');
      // Refresh eggs data
      refetchEggs();
      // Auto-select first available carton
      if (cartons.length > 0 && !activeCartonId) {
        setActiveCartonId(cartons[0].id);
        setActiveCarton(cartons[0] as Carton);
      }
    }
  }, [open, cartons, refetchEggs]);

  // Update active carton when selection changes
  useEffect(() => {
    if (activeCartonId && activeCartonId !== 'new') {
      const carton = cartons.find(c => c.id === activeCartonId) as Carton | undefined;
      setActiveCarton(carton || null);
    } else {
      setActiveCarton(null);
    }
  }, [activeCartonId, cartons]);

  // Find next empty slot (considering both saved eggs and staged eggs)
  const findNextEmptySlot = useCallback((): number | null => {
    if (!activeCarton) return null;
    const usedSlots = new Set([
      ...cartonEggs.map(e => e.carton_slot_number).filter(Boolean),
      ...stagedEggs.map(e => e.slot_number),
    ]);
    for (let i = 1; i <= activeCarton.capacity_eggs; i++) {
      if (!usedSlots.has(i)) return i;
    }
    return null;
  }, [activeCarton, cartonEggs, stagedEggs]);

  // Create new carton - inherit destination from current carton
  const handleCreateCarton = async () => {
    if (!farmId) return;
    
    const nextNumber = generateNextCartonNumber(cartons);
    const destination = activeCarton?.destination || 'sale';
    
    const { data: newCarton, error } = await supabase
      .from('cartons')
      .insert({
        farm_id: farmId,
        carton_number: nextNumber,
        capacity_eggs: 12,
        status: 'open',
        destination: destination,
        is_for_incubation: destination === 'incubation',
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

  // Stage egg locally (NOT saved to DB yet) - destination comes from carton
  const stageEgg = (color: string) => {
    if (!activeCarton) {
      toast({ variant: 'destructive', title: 'Error', description: 'Please select a carton first' });
      return;
    }

    const targetSlot = findNextEmptySlot();
    if (!targetSlot) {
      toast({ variant: 'destructive', title: 'Carton full', description: 'No empty slots available' });
      return;
    }

    const stagedEgg: StagedEgg = {
      id: crypto.randomUUID(),
      shell_color: color,
      egg_size: eggSize,
      weight_g: weightG ? parseFloat(weightG) : null,
      slot_number: targetSlot,
    };

    setStagedEggs(prev => [...prev, stagedEgg]);
  };

  // Assign ref for voice handler
  stageEggRef.current = stageEgg;

  // Remove staged egg
  const removeStagedEgg = (stagedId: string) => {
    setStagedEggs(prev => prev.filter(e => e.id !== stagedId));
  };

  // Clear all staged eggs
  const clearStagedEggs = () => {
    setStagedEggs([]);
  };

  // Confirm and save staged eggs to database - destination from carton
  const confirmAndSaveEggs = async () => {
    if (!activeCarton || !selectedBox || !user || !farmId || stagedEggs.length === 0) {
      toast({ variant: 'destructive', title: 'Error', description: 'Missing required data' });
      return;
    }

    setIsSaving(true);

    // Get destination from active carton (single source of truth)
    const cartonDestination = activeCarton.destination || 'sale';

    try {
      // Create collection log
      const { data: collectionLog } = await supabase
        .from('egg_collection_logs')
        .insert({
          farm_id: farmId,
          collected_by_user_id: user.id,
          total_eggs_collected: stagedEggs.length,
          related_housing_id: selectedBox.housing_id,
          related_nesting_box_id: selectedBox.id
        })
        .select()
        .single();

      // Prepare eggs for bulk insert - inherit destination from carton
      const eggsToInsert = stagedEggs.map(staged => ({
        farm_id: farmId,
        nesting_box_id: selectedBox.id,
        carton_id: activeCarton.id,
        shell_color: staged.shell_color,
        egg_size: staged.egg_size,
        carton_slot_number: staged.slot_number,
        laid_date: new Date().toISOString().split('T')[0],
        status: cartonDestination === 'farm_consumption' ? 'farm_consumption' : 'in_carton',
        is_for_incubation: cartonDestination === 'incubation',
        weight_g: staged.weight_g,
        collection_log_id: collectionLog?.id || null
      }));

      const { data: newEggs, error } = await supabase
        .from('eggs')
        .insert(eggsToInsert)
        .select();

      if (error) throw error;

      // Update counts
      setSavedEggsCount(prev => prev + newEggs.length);
      setStagedEggs([]);
      
      // Refresh shared egg data
      await refetchEggs();
      
      toast({
        title: `${newEggs.length} eggs saved!`,
        description: `Added to ${activeCarton.carton_number}`,
      });
      
      // Check if carton is now full
      const newCount = cartonEggs.length + newEggs.length;
      if (newCount >= activeCarton.capacity_eggs) {
        triggerConfetti();
        toast({ title: '🎉 Carton full!', description: 'Great job filling this carton!' });
      }
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Error', description: error.message });
    } finally {
      setIsSaving(false);
    }
  };

  // Remove saved egg from carton
  const removeEgg = async (eggId: string, slotNumber: number) => {
    setIsLoading(true);
    try {
      const { error } = await supabase.from('eggs').delete().eq('id', eggId);
      if (error) throw error;

      setSavedEggsCount(prev => Math.max(0, prev - 1));
      
      // Refresh shared egg data
      await refetchEggs();
      
      toast({ title: `Egg removed from slot ${slotNumber}` });
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Error', description: error.message });
    } finally {
      setIsLoading(false);
    }
  };

  // Handle color button click (toggle sticky mode)
  const handleColorClick = (color: string) => {
    if (selectedColor === color) {
      setSelectedColor(null); // Deselect
    } else {
      setSelectedColor(color); // Select this color
    }
  };

  // Handle slot click
  const handleSlotClick = (egg: any, slotNumber: number, isStaged: boolean, stagedEgg?: StagedEgg) => {
    if (egg) {
      // Remove saved egg
      removeEgg(egg.id, slotNumber);
    } else if (isStaged && stagedEgg) {
      // Remove staged egg
      removeStagedEgg(stagedEgg.id);
    } else if (selectedColor) {
      // Sticky mode: stage egg of selected color
      stageEgg(selectedColor);
    }
  };

  // Handle closing dialog
  const handleClose = () => {
    if (stagedEggs.length > 0) {
      const confirmed = window.confirm(`You have ${stagedEggs.length} unsaved eggs. Close anyway?`);
      if (!confirmed) return;
    }
    if (savedEggsCount > 0) {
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

  const eggCount = cartonEggs.length + stagedEggs.length;
  const capacity = activeCarton?.capacity_eggs || 12;
  const colorStats = getColorStats(stagedEggs);
  const purposeBadge = getPurposeBadge(activeCarton?.destination);

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-md sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between">
            <span>Collect Eggs from {selectedBox?.name_or_number}</span>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Session summary - saved eggs */}
          {savedEggsCount > 0 && (
            <div className="bg-primary/10 text-primary text-sm px-3 py-2 rounded-lg">
              <div className="flex items-center gap-2 font-medium">
                <Check className="h-4 w-4" />
                {savedEggsCount} egg{savedEggsCount !== 1 ? 's' : ''} saved this session
              </div>
            </div>
          )}

          {/* Staged eggs preview - confirmation before saving */}
          {stagedEggs.length > 0 && (
            <div className="bg-amber-50 dark:bg-amber-900/20 border-2 border-amber-400 rounded-lg p-3 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-medium text-sm flex items-center gap-2">
                  📋 Ready to Add ({stagedEggs.length})
                </span>
                <Button 
                  variant="ghost" 
                  size="sm"
                  onClick={clearStagedEggs}
                  className="h-7 text-xs text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="h-3 w-3 mr-1" />
                  Clear
                </Button>
              </div>
              
              {/* Context: Target carton and its purpose */}
              <div className="flex items-center gap-2 text-sm bg-muted/50 rounded-md px-3 py-2">
                <Package className="h-4 w-4 text-muted-foreground" />
                <span className="font-medium">{activeCarton?.carton_number}</span>
                <Badge variant="outline" className="text-xs">
                  {activeCarton?.destination === 'incubation' && <FlameKindling className="h-3 w-3 mr-1 text-orange-500" />}
                  {activeCarton?.destination === 'farm_consumption' && <Home className="h-3 w-3 mr-1 text-blue-500" />}
                  {(!activeCarton?.destination || activeCarton?.destination === 'sale') && <ShoppingCart className="h-3 w-3 mr-1 text-green-500" />}
                  {purposeBadge.label}
                </Badge>
              </div>
              
              {/* Color summary */}
              <div className="flex flex-wrap gap-1">
                {colorStats.map(({ color, count }) => (
                  <Badge key={color} variant="secondary" className="text-xs">
                    <EggIcon color={color} size="xs" />
                    <span className="ml-1">{count} {color}</span>
                  </Badge>
                ))}
              </div>
              
              {/* Individual staged eggs */}
              <div className="flex flex-wrap gap-1">
                {stagedEggs.map((egg) => (
                  <button
                    key={egg.id}
                    onClick={() => removeStagedEgg(egg.id)}
                    className="flex items-center gap-1 px-2 py-1 bg-background rounded-full text-xs border hover:bg-destructive/10 hover:border-destructive/30 transition-colors group"
                    title="Tap to remove"
                  >
                    <EggIcon color={egg.shell_color} size="xs" />
                    <span>{egg.shell_color}</span>
                    <X className="h-3 w-3 text-muted-foreground group-hover:text-destructive" />
                  </button>
                ))}
              </div>

              {/* Confirm button */}
              <Button 
                onClick={confirmAndSaveEggs}
                disabled={isSaving}
                className="w-full bg-amber-500 hover:bg-amber-600 text-white"
              >
                {isSaving ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 mr-2" />
                )}
                Confirm & Add to {activeCarton?.carton_number}
              </Button>
            </div>
          )}

          {/* Carton selection with purpose badges */}
          <div className="flex gap-2">
            <div className="flex-1">
              <Label className="text-xs text-muted-foreground mb-1 block">Carton</Label>
              <Select value={activeCartonId} onValueChange={setActiveCartonId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select carton" />
                </SelectTrigger>
                <SelectContent>
                  {cartons.map(c => {
                    const count = getCartonCount(c.id);
                    const badge = getPurposeBadge(c.destination);
                    return (
                      <SelectItem key={c.id} value={c.id}>
                        <div className="flex items-center gap-2">
                          <Package className="h-3 w-3" />
                          {c.carton_number} ({count}/{c.capacity_eggs})
                          <badge.icon className={cn("h-3 w-3", badge.color)} />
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
                <span className="flex items-center gap-2">
                  {selectedColor 
                    ? `Tap slots to add ${selectedColor} eggs` 
                    : 'Select a color below, then tap slots'}
                  <Badge variant="outline" className="text-xs">
                    <purposeBadge.icon className={cn("h-3 w-3 mr-1", purposeBadge.color)} />
                    {purposeBadge.label}
                  </Badge>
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
                  const savedEgg = cartonEggs.find(e => e.carton_slot_number === slotNumber);
                  const stagedEgg = stagedEggs.find(e => e.slot_number === slotNumber);
                  const hasEgg = savedEgg || stagedEgg;

                  return (
                    <button
                      key={index}
                      type="button"
                      disabled={isLoading || isSaving}
                      onClick={() => handleSlotClick(savedEgg, slotNumber, !!stagedEgg, stagedEgg)}
                      className={cn(
                        "aspect-square rounded-lg flex items-center justify-center transition-all duration-200",
                        "focus:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                        savedEgg 
                          ? "bg-background border hover:bg-destructive/10 hover:border-destructive/30"
                          : stagedEgg
                            ? "bg-amber-100 dark:bg-amber-900/30 border-2 border-amber-400 border-dashed hover:bg-destructive/10"
                            : selectedColor
                              ? "bg-background/80 border border-dashed border-muted-foreground/40 hover:bg-primary/10 hover:border-primary/50"
                              : "bg-background/50 border border-dashed border-muted-foreground/30 hover:bg-muted"
                      )}
                      title={savedEgg ? `${savedEgg.shell_color} egg - Click to remove` : stagedEgg ? `${stagedEgg.shell_color} (staged) - Click to remove` : `Slot ${slotNumber}`}
                    >
                      {savedEgg ? (
                        <div className="relative group">
                          <EggIcon color={savedEgg.shell_color} size="md" />
                          <X className="absolute -top-1 -right-1 h-3 w-3 text-destructive opacity-0 group-hover:opacity-100 transition-opacity" />
                        </div>
                      ) : stagedEgg ? (
                        <div className="relative group opacity-70">
                          <EggIcon color={stagedEgg.shell_color} size="md" />
                          <div className="absolute -top-1 -right-1 h-3 w-3 bg-amber-400 rounded-full flex items-center justify-center">
                            <span className="text-[8px] text-white font-bold">?</span>
                          </div>
                          <X className="absolute inset-0 m-auto h-4 w-4 text-destructive opacity-0 group-hover:opacity-100 transition-opacity" />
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

          {/* Color buttons with voice */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-xs text-muted-foreground">Egg Color</Label>
              <div className="flex items-center gap-2">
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
                <Button
                  variant={isListening ? "destructive" : "outline"}
                  size="sm"
                  className={cn("h-6 px-2 gap-1", isListening && "animate-pulse")}
                  onClick={isListening ? stopListening : startListening}
                  disabled={isConnecting}
                >
                  {isConnecting ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : isListening ? (
                    <MicOff className="h-3 w-3" />
                  ) : (
                    <Mic className="h-3 w-3" />
                  )}
                  <span className="text-xs">{isListening ? 'Stop' : 'Voice'}</span>
                </Button>
              </div>
            </div>
            
            {/* Partial transcript */}
            {partialTranscript && (
              <div className="p-2 bg-primary/10 rounded-md text-xs animate-pulse">
                🎤 {partialTranscript}...
              </div>
            )}
            
            <div className="flex flex-wrap gap-2">
              {(showAllColors ? SHELL_COLORS : SHELL_COLORS.slice(0, 6)).map(color => (
                <button
                  key={color}
                  type="button"
                  disabled={isLoading || isSaving}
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

          {/* Advanced options - removed Egg Destination selector */}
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
            </CollapsibleContent>
          </Collapsible>

          {/* Done button */}
          <Button onClick={handleClose} className="w-full">
            Done {savedEggsCount > 0 && `(${savedEggsCount} saved)`}
            {stagedEggs.length > 0 && ` · ${stagedEggs.length} staged`}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
