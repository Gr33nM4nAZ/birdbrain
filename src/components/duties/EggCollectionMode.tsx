import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useFarm } from '@/hooks/useFarm';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import { useLocationBreedColors, getGuessedSource } from '@/hooks/useLocationBreedColors';
import { useElevenLabsVoice } from '@/hooks/useElevenLabsVoice';
import { useEggVoiceCommands } from '@/hooks/useEggVoiceCommands';
import { AppLayout } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { 
  ArrowLeft, Trophy, CheckCircle2, Egg, Plus, Package,
  Sparkles, MessageSquare, X, ChevronDown, Bird, FlameKindling,
  Mic, MicOff, Loader2, ShoppingCart, Home
} from 'lucide-react';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Link } from 'react-router-dom';
import { EggIcon } from '@/components/EggIcon';
import { PointsEarned } from '@/components/duties/PointsEarned';
import { ElevenLabsBadge } from '@/components/ElevenLabsBadge';
import confetti from 'canvas-confetti';
import { cn } from '@/lib/utils';

interface DutyDetail {
  id: string;
  duty_id: string;
  scheduled_for_date: string;
  status: string;
  notes: string | null;
  started_at: string | null;
  related_housing_id?: string | null;
  related_flock_id?: string | null;
  farm_duty: {
    custom_name: string | null;
    description: string | null;
    point_value: number | null;
    global_duty_template: {
      template_name: string;
    } | null;
  };
}

interface EggCollectionModeProps {
  duty: DutyDetail;
  housingId?: string | null;
  flockId?: string | null;
  onComplete: () => void;
}

interface NestingBox {
  id: string;
  name_or_number: string;
  housing_id: string;
  housing?: { name: string };
}

interface Carton {
  id: string;
  carton_number: string;
  capacity_eggs: number;
  is_for_incubation?: boolean;
}

interface CollectedEgg {
  id: string;
  shell_color: string;
  carton_id: string;
  nesting_box_id: string | null;
  bird_id: string | null;
  collected_at: string;
  guessed_farm_breed_id?: string | null;
  guessed_bird_id?: string | null;
  carton_slot_number?: number | null;
}

interface LayerBird {
  id: string;
  display_name: string | null;
  leg_band_id: string | null;
  farm_breed: {
    local_name: string | null;
    egg_shell_color: string | null;
    global_breed?: {
      common_name: string;
      egg_shell_color: string | null;
    } | null;
  };
}

// Fallback colors when no location-specific birds are found
const FALLBACK_COLORS = ['Brown', 'White', 'Cream', 'Blue', 'Green', 'Olive'];
const ALL_COLORS = ['White', 'Cream', 'Brown', 'Light Brown', 'Dark Brown', 'Blue', 'Blue-Green', 'Green', 'Olive', 'Pink-Tinted', 'Speckled'];

export function EggCollectionMode({ duty, housingId, flockId, onComplete }: EggCollectionModeProps) {
  const navigate = useNavigate();
  const { currentFarm } = useFarm();
  const { user } = useAuth();
  const { toast } = useToast();

  // Use the new hook for dynamic colors from location
  const { colorBreedMap, dynamicColors, loading: colorsLoading } = useLocationBreedColors(
    currentFarm?.id,
    housingId || duty.related_housing_id,
    flockId || duty.related_flock_id
  );

  const [nestingBoxes, setNestingBoxes] = useState<NestingBox[]>([]);
  const [cartons, setCartons] = useState<Carton[]>([]);
  const [eggs, setEggs] = useState<CollectedEgg[]>([]);
  const [sessionEggs, setSessionEggs] = useState<CollectedEgg[]>([]);
  const [selectedBox, setSelectedBox] = useState<NestingBox | null>(null);
  const [activeCarton, setActiveCarton] = useState<Carton | null>(null);
  const [notes, setNotes] = useState(duty.notes || '');
  const [showPointsAnimation, setShowPointsAnimation] = useState(false);
  const [showAllColors, setShowAllColors] = useState(false);
  const [animatingEgg, setAnimatingEgg] = useState<string | null>(null);
  const [streak, setStreak] = useState(0);
  const [lastCollectTime, setLastCollectTime] = useState<number | null>(null);
  
  // Advanced mode state
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [layerBirds, setLayerBirds] = useState<LayerBird[]>([]);
  const [selectedBird, setSelectedBird] = useState<LayerBird | null>(null);
  
  // Egg destination: 'sale' | 'incubation' | 'farm_consumption'
  type EggDestination = 'sale' | 'incubation' | 'farm_consumption';
  const [eggDestination, setEggDestination] = useState<EggDestination>('sale');
  
  // Derive incubation flag from destination
  const markForIncubation = eggDestination === 'incubation';
  
  // Egg size and weight for advanced options
  const [eggSize, setEggSize] = useState<string>('Large');
  const [weightG, setWeightG] = useState<string>('');

  const points = duty.farm_duty.point_value || 1;
  const name = duty.farm_duty.custom_name || duty.farm_duty.global_duty_template?.template_name || 'Egg Collection';

  // Determine which colors to show - DYNAMIC from location breeds, with fallback
  const displayColors = dynamicColors.length > 0 ? dynamicColors : FALLBACK_COLORS;
  const quickColors = showAllColors ? ALL_COLORS : displayColors.slice(0, 6);

  // Voice commands hook
  const { parseTranscript } = useEggVoiceCommands(quickColors);

  // Voice input with ElevenLabs - collectEgg is defined below so we use a ref pattern
  const handleVoiceTranscript = useCallback((text: string) => {
    const commands = parseTranscript(text);
    if (commands.length > 0) {
      // Process each command
      let totalCollected = 0;
      for (const cmd of commands) {
        if (cmd.action === 'collect' && cmd.color) {
          // Collect eggs based on count
          for (let i = 0; i < cmd.count; i++) {
            collectEggRef.current?.(cmd.color);
            totalCollected++;
          }
        }
      }
      if (totalCollected > 0) {
        toast({
          title: `Voice: ${totalCollected} egg${totalCollected > 1 ? 's' : ''} added`,
          description: commands.map(c => `${c.count} ${c.color}`).join(', '),
        });
      }
    }
  }, [parseTranscript, toast]);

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

  // Ref to allow collectEgg to be called from voice handler
  const collectEggRef = React.useRef<((color: string) => Promise<void>) | null>(null);

  // Fetch nesting boxes, cartons, today's eggs, and layer birds
  const fetchData = useCallback(async () => {
    if (!currentFarm) return;

    const today = new Date().toISOString().split('T')[0];

    const [boxRes, cartonRes, eggsRes, birdsRes] = await Promise.all([
      supabase
        .from('nesting_boxes')
        .select('*, housing(name)')
        .eq('farm_id', currentFarm.id)
        .eq('is_active', true),
      supabase
        .from('cartons')
        .select('*')
        .eq('farm_id', currentFarm.id)
        .eq('status', 'open')
        .order('carton_number'),
      supabase
        .from('eggs')
        .select('*')
        .eq('farm_id', currentFarm.id)
        .eq('laid_date', today),
      supabase
        .from('farm_birds')
        .select('id, display_name, leg_band_id, farm_breed:farm_breeds(local_name, egg_shell_color, global_breed:global_breeds(common_name, egg_shell_color))')
        .eq('farm_id', currentFarm.id)
        .eq('is_layer', true)
        .eq('current_status', 'active'),
    ]);

    setNestingBoxes(boxRes.data || []);
    setCartons(cartonRes.data || []);
    setEggs(eggsRes.data || []);
    setLayerBirds((birdsRes.data as any) || []);

    // Auto-select first open carton
    if (cartonRes.data && cartonRes.data.length > 0 && !activeCarton) {
      setActiveCarton(cartonRes.data[0]);
    }
  }, [currentFarm, activeCarton]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Auto-start duty if pending
  useEffect(() => {
    const startDuty = async () => {
      if (duty.status === 'pending') {
        await supabase
          .from('duty_instances')
          .update({
            status: 'in_progress',
            started_at: new Date().toISOString(),
          })
          .eq('id', duty.id);
      }
    };
    startDuty();
  }, [duty.id, duty.status]);

  // Generate next carton number
  const generateNextCartonNumber = () => {
    if (cartons.length === 0) return 'CRT-001';
    const numbers = cartons
      .map(c => {
        const match = c.carton_number?.match(/CRT-(\d+)/);
        return match ? parseInt(match[1], 10) : 0;
      })
      .filter(n => !isNaN(n));
    const maxNumber = numbers.length > 0 ? Math.max(...numbers) : 0;
    return `CRT-${String(maxNumber + 1).padStart(3, '0')}`;
  };

  // Create a new carton
  const createCarton = async () => {
    if (!currentFarm) return;
    
    const newNumber = generateNextCartonNumber();
    const { data, error } = await supabase
      .from('cartons')
      .insert({
        farm_id: currentFarm.id,
        carton_number: newNumber,
        capacity_eggs: 12,
        status: 'open',
        is_for_incubation: markForIncubation,
      })
      .select()
      .single();

    if (error) {
      toast({ variant: 'destructive', title: 'Error creating carton', description: error.message });
      return;
    }

    setCartons([...cartons, data]);
    setActiveCarton(data);
    toast({ title: `Created ${newNumber}` });
  };

  // Remove egg from carton (tap to remove)
  const removeEgg = async (eggId: string) => {
    const egg = eggs.find(e => e.id === eggId);
    if (!egg) return;

    // Check if egg was collected more than 30 seconds ago
    const eggAge = Date.now() - new Date(egg.collected_at).getTime();
    if (eggAge > 30000) {
      const confirmed = window.confirm('Remove this egg? It was collected over 30 seconds ago.');
      if (!confirmed) return;
    }

    const { error } = await supabase
      .from('eggs')
      .delete()
      .eq('id', eggId);

    if (error) {
      toast({ variant: 'destructive', title: 'Error removing egg', description: error.message });
      return;
    }

    setEggs(prev => prev.filter(e => e.id !== eggId));
    setSessionEggs(prev => prev.filter(e => e.id !== eggId));
    toast({ title: 'Egg removed', description: 'Tap a color to re-collect' });
  };

  // Get egg color from selected bird's breed
  const getBirdEggColor = (bird: LayerBird): string | null => {
    const farmBreed = bird.farm_breed;
    if (farmBreed?.egg_shell_color) return farmBreed.egg_shell_color;
    if (farmBreed?.global_breed?.egg_shell_color) return farmBreed.global_breed.egg_shell_color;
    return null;
  };

  // Quick collect egg with animation and GUESSED SOURCE LOGIC
  const collectEgg = async (color: string) => {
    if (!currentFarm || !user || !activeCarton) {
      if (!activeCarton) {
        toast({ variant: 'destructive', title: 'No carton selected', description: 'Create or select a carton first' });
      }
      return;
    }

    // Streak logic - if collected within 5 seconds, increase streak
    const now = Date.now();
    if (lastCollectTime && now - lastCollectTime < 5000) {
      setStreak(s => Math.min(s + 1, 10));
    } else {
      setStreak(1);
    }
    setLastCollectTime(now);

    // Trigger animation
    setAnimatingEgg(color);
    setTimeout(() => setAnimatingEgg(null), 500);

    // === GUESSED SOURCE LOGIC ===
    // If user manually selected a bird, use that. Otherwise, use the guessed source.
    let finalBirdId: string | null = selectedBird?.id || null;
    let guessedFarmBreedId: string | null = null;
    let guessedBirdId: string | null = null;

    if (!selectedBird && dynamicColors.length > 0) {
      // Auto-guess based on color and location
      const guessed = getGuessedSource(colorBreedMap, color);
      guessedFarmBreedId = guessed.guessedFarmBreedId;
      guessedBirdId = guessed.guessedBirdId;
      
      // If we have high confidence (single bird), use it as the actual bird_id
      if (guessedBirdId) {
        finalBirdId = guessedBirdId;
      }
    }

    // Get current carton slot number
    const currentSlotNumber = eggs.filter(e => e.carton_id === activeCarton.id).length + 1;

    // Create collection log
    const { data: collectionLog } = await supabase
      .from('egg_collection_logs')
      .insert({
        farm_id: currentFarm.id,
        collected_by_user_id: user.id,
        total_eggs_collected: 1,
        related_housing_id: selectedBox?.housing_id || null,
        related_nesting_box_id: selectedBox?.id || null,
        related_duty_instance_id: duty.id,
      })
      .select()
      .single();

    // Insert egg with guessed source columns
    const { data: newEgg, error } = await supabase
      .from('eggs')
      .insert({
        farm_id: currentFarm.id,
        nesting_box_id: selectedBox?.id || null,
        carton_id: activeCarton.id,
        shell_color: color,
        egg_size: eggSize,
        weight_g: weightG ? parseFloat(weightG) : null,
        laid_date: new Date().toISOString().split('T')[0],
        status: eggDestination === 'farm_consumption' ? 'farm_consumption' : 'in_carton',
        collection_log_id: collectionLog?.id || null,
        bird_id: finalBirdId,
        is_for_incubation: markForIncubation,
        guessed_farm_breed_id: guessedFarmBreedId,
        guessed_bird_id: guessedBirdId,
        carton_slot_number: currentSlotNumber,
      })
      .select()
      .single();

    if (error) {
      toast({ variant: 'destructive', title: 'Error', description: error.message });
      return;
    }

    // Update local state
    setEggs(prev => [...prev, newEgg]);
    setSessionEggs(prev => [...prev, newEgg]);

    // Check if carton is full
    const cartonEggCount = eggs.filter(e => e.carton_id === activeCarton.id).length + 1;
    if (cartonEggCount >= activeCarton.capacity_eggs) {
      await supabase
        .from('cartons')
        .update({ status: 'full' })
        .eq('id', activeCarton.id);
      
      await createCarton();
      toast({ title: 'Carton full!', description: 'Started new carton' });
    }
  };

  // Assign ref for voice handler
  collectEggRef.current = collectEgg;

  // Handle destination change and update active carton incubation flag
  const handleDestinationChange = async (value: string) => {
    if (!value) return;
    const newDestination = value as EggDestination;
    setEggDestination(newDestination);
    
    const isIncubation = newDestination === 'incubation';
    if (activeCarton) {
      await supabase
        .from('cartons')
        .update({ is_for_incubation: isIncubation })
        .eq('id', activeCarton.id);
      
      setActiveCarton({ ...activeCarton, is_for_incubation: isIncubation });
    }
  };

  // Complete the duty
  const handleComplete = async () => {
    if (!user) return;

    const bonusPoints = Math.min(Math.floor(sessionEggs.length / 5), 5);
    const totalPoints = points + bonusPoints;

    const { error } = await supabase
      .from('duty_instances')
      .update({
        status: 'completed',
        completed_at: new Date().toISOString(),
        completed_by_user_id: user.id,
        notes: notes || null,
      })
      .eq('id', duty.id);

    if (error) {
      toast({ variant: 'destructive', title: 'Error completing duty', description: error.message });
      return;
    }

    // Log completion
    await supabase.from('duty_completion_logs').insert({
      farm_id: currentFarm!.id,
      instance_id: duty.id,
      user_id: user.id,
      action: 'completed',
      points_earned: totalPoints,
      notes: `Collected ${sessionEggs.length} eggs`,
    });

    // Celebration!
    setShowPointsAnimation(true);
    confetti({
      particleCount: 100 + sessionEggs.length * 10,
      spread: 70,
      origin: { y: 0.6 },
      colors: ['#4a7c59', '#d4a574', '#f4d03f'],
    });

    setTimeout(() => {
      toast({
        title: `Egg Collection Complete!`,
        description: `You collected ${sessionEggs.length} eggs and earned ${totalPoints} points!`,
      });
      navigate('/duties');
    }, 1500);
  };

  // Get eggs in active carton
  const cartonEggs = eggs.filter(e => e.carton_id === activeCarton?.id);
  const cartonSlots = activeCarton ? Array(activeCarton.capacity_eggs).fill(null) : [];

  // Get today's total
  const todayTotal = eggs.length;

  // Get bird display name
  const getBirdDisplayName = (bird: LayerBird) => {
    if (bird.display_name) return bird.display_name;
    if (bird.leg_band_id) return bird.leg_band_id;
    const breedName = bird.farm_breed?.local_name || bird.farm_breed?.global_breed?.common_name;
    return breedName || 'Unknown Bird';
  };

  return (
    <AppLayout>
      <div className="space-y-4 animate-fade-in max-w-2xl mx-auto pb-24">
        {/* Points animation overlay */}
        <PointsEarned 
          points={points + Math.min(Math.floor(sessionEggs.length / 5), 5)} 
          showAnimation={showPointsAnimation}
          onAnimationComplete={() => setShowPointsAnimation(false)}
        />

        {/* Back button */}
        <Button variant="ghost" asChild className="mb-2">
          <Link to="/duties">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back
          </Link>
        </Button>

        {/* Header */}
        <Card className="shadow-warm bg-gradient-to-br from-farm-cream to-background">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-2xl font-heading font-bold flex items-center gap-2">
                  <Egg className="h-6 w-6 text-farm-gold" />
                  {name}
                </h1>
                <p className="text-muted-foreground mt-1">
                  Tap a color to collect • {todayTotal} eggs today
                </p>
              </div>
              <Badge className="bg-farm-gold text-white text-lg px-3 py-1">
                <Trophy className="h-4 w-4 mr-1" />
                {points} pts
              </Badge>
            </div>

            {/* Session stats */}
            <div className="mt-4 flex items-center gap-4 text-sm">
              <div className="flex items-center gap-2 bg-primary/10 rounded-full px-3 py-1">
                <Sparkles className="h-4 w-4 text-primary" />
                <span className="font-medium">{sessionEggs.length} this session</span>
              </div>
              {streak > 1 && (
                <div className="flex items-center gap-1 bg-farm-gold/20 text-farm-gold rounded-full px-3 py-1 animate-pulse">
                  <span className="font-bold">{streak}x</span>
                  <span>streak!</span>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Egg Destination Selector - 3-way toggle */}
        <Card className={cn(
          "shadow-warm transition-colors",
          eggDestination === 'incubation' && "bg-amber-50 dark:bg-amber-900/20 border-amber-300",
          eggDestination === 'farm_consumption' && "bg-emerald-50 dark:bg-emerald-900/20 border-emerald-300"
        )}>
          <CardContent className="py-4 space-y-3">
            <Label className="text-sm font-medium">Egg Destination</Label>
            <ToggleGroup 
              type="single" 
              value={eggDestination} 
              onValueChange={handleDestinationChange}
              className="w-full grid grid-cols-3"
            >
              <ToggleGroupItem 
                value="sale" 
                className={cn(
                  "flex-1 gap-2 data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
                )}
              >
                <ShoppingCart className="h-4 w-4" />
                <span className="hidden sm:inline">For Sale</span>
                <span className="sm:hidden">Sale</span>
              </ToggleGroupItem>
              <ToggleGroupItem 
                value="incubation" 
                className={cn(
                  "flex-1 gap-2 data-[state=on]:bg-amber-500 data-[state=on]:text-white"
                )}
              >
                <FlameKindling className="h-4 w-4" />
                <span className="hidden sm:inline">For Hatching</span>
                <span className="sm:hidden">Hatch</span>
              </ToggleGroupItem>
              <ToggleGroupItem 
                value="farm_consumption" 
                className={cn(
                  "flex-1 gap-2 data-[state=on]:bg-emerald-600 data-[state=on]:text-white"
                )}
              >
                <Home className="h-4 w-4" />
                <span className="hidden sm:inline">For Home</span>
                <span className="sm:hidden">Home</span>
              </ToggleGroupItem>
            </ToggleGroup>
            <p className="text-xs text-muted-foreground text-center">
              {eggDestination === 'sale' && "Eggs will be available for marketplace sale"}
              {eggDestination === 'incubation' && "Eggs will go to incubation batch for hatching"}
              {eggDestination === 'farm_consumption' && "Eggs are for personal/farm use only"}
            </p>
          </CardContent>
        </Card>

        {/* Active Carton Display */}
        <Card className="shadow-warm">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="font-heading text-lg flex items-center gap-2">
                <Package className="h-5 w-5" />
                {activeCarton?.carton_number || 'No Carton'}
                {activeCarton?.is_for_incubation && (
                  <Badge variant="secondary" className="text-xs">
                    <FlameKindling className="h-3 w-3 mr-1" />
                    Incubation
                  </Badge>
                )}
              </CardTitle>
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">
                  {cartonEggs.length}/{activeCarton?.capacity_eggs || 12}
                </span>
                <Button variant="outline" size="sm" onClick={createCarton}>
                  <Plus className="h-4 w-4 mr-1" />
                  New
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {/* Visual carton grid - TAP TO REMOVE */}
            <div className="grid grid-cols-6 gap-2">
              {cartonSlots.map((_, index) => {
                const egg = cartonEggs[index];
                return (
                  <div
                    key={index}
                    className={cn(
                      "aspect-square rounded-lg border-2 border-dashed flex items-center justify-center transition-all relative group",
                      egg ? "border-transparent bg-muted/30 cursor-pointer hover:bg-destructive/10" : "border-muted-foreground/20",
                      animatingEgg && index === cartonEggs.length && "animate-bounce"
                    )}
                    onClick={() => egg && removeEgg(egg.id)}
                    title={egg ? "Tap to remove" : undefined}
                  >
                    {egg && (
                      <>
                        <EggIcon color={egg.shell_color} size="lg" />
                        <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-destructive/20 rounded-lg">
                          <X className="h-4 w-4 text-destructive" />
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
            <p className="text-xs text-muted-foreground text-center mt-2">
              Tap an egg to remove it
            </p>

            {/* Carton selector */}
            {cartons.length > 1 && (
              <div className="mt-3 flex gap-2 overflow-x-auto pb-2">
                {cartons.map(carton => (
                  <Button
                    key={carton.id}
                    variant={activeCarton?.id === carton.id ? "default" : "outline"}
                    size="sm"
                    onClick={() => setActiveCarton(carton)}
                    className="whitespace-nowrap"
                  >
                    {carton.carton_number}
                    {carton.is_for_incubation && (
                      <FlameKindling className="h-3 w-3 ml-1 text-farm-terracotta" />
                    )}
                  </Button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Nesting Box Selection - REQUIRED per Manus spec */}
        <Card className="shadow-warm">
          <CardHeader className="pb-2">
            <CardTitle className="font-heading text-lg">Nesting Box</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              <Button
                variant={selectedBox === null ? "default" : "outline"}
                size="sm"
                onClick={() => setSelectedBox(null)}
              >
                Any Box
              </Button>
              {nestingBoxes.map(box => {
                const boxEggsToday = eggs.filter(e => e.nesting_box_id === box.id).length;
                return (
                  <Button
                    key={box.id}
                    variant={selectedBox?.id === box.id ? "default" : "outline"}
                    size="sm"
                    onClick={() => setSelectedBox(box)}
                    className="relative"
                  >
                    {box.name_or_number}
                    {boxEggsToday > 0 && (
                      <span className="absolute -top-1 -right-1 bg-primary text-primary-foreground text-xs rounded-full w-4 h-4 flex items-center justify-center">
                        {boxEggsToday}
                      </span>
                    )}
                  </Button>
                );
              })}
            </div>
            {nestingBoxes.length === 0 && (
              <p className="text-sm text-muted-foreground">
                No nesting boxes set up.{' '}
                <Link to="/nesting-boxes" className="text-primary underline">
                  Add some
                </Link>{' '}
                to track eggs by location.
              </p>
            )}
          </CardContent>
        </Card>

        {/* Quick Color Picker - DYNAMIC COLORS FROM LOCATION BREEDS */}
        <Card className="shadow-warm border-2 border-primary/20">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="font-heading text-lg">
                Tap to Collect! 🥚
              </CardTitle>
              {/* Voice Input Button - Prominent */}
              <Button
                variant={isListening ? "destructive" : "outline"}
                size="sm"
                className={cn(
                  "gap-2 transition-all",
                  isListening && "animate-pulse"
                )}
                onClick={isListening ? stopListening : startListening}
                disabled={isConnecting}
              >
                {isConnecting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : isListening ? (
                  <MicOff className="h-4 w-4" />
                ) : (
                  <Mic className="h-4 w-4" />
                )}
                {isConnecting ? 'Connecting...' : isListening ? 'Stop' : 'Voice'}
              </Button>
            </div>
            {dynamicColors.length > 0 && (
              <p className="text-xs text-muted-foreground">
                Colors from birds in this location
              </p>
            )}
            {/* Partial transcript display */}
            {partialTranscript && (
              <div className="mt-2 p-2 bg-primary/10 rounded-md text-sm animate-pulse">
                🎤 {partialTranscript}...
              </div>
            )}
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-3">
              {quickColors.map(color => (
                <Button
                  key={color}
                  variant="outline"
                  className={cn(
                    "h-16 flex flex-col items-center justify-center gap-1 transition-all hover:scale-105 active:scale-95",
                    animatingEgg === color && "animate-pulse ring-2 ring-primary"
                  )}
                  onClick={() => collectEgg(color)}
                  disabled={!activeCarton}
                >
                  <EggIcon color={color} size="lg" />
                  <span className="text-xs">{color}</span>
                </Button>
              ))}
            </div>
            <div className="flex items-center justify-between mt-3">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowAllColors(!showAllColors)}
              >
                {showAllColors ? 'Show Less' : 'More Colors...'}
              </Button>
              <ElevenLabsBadge />
            </div>
            {/* Voice hint */}
            {!isListening && (
              <p className="text-xs text-center text-muted-foreground mt-2">
                Say "three brown, two white" to collect eggs by voice
              </p>
            )}
          </CardContent>
        </Card>

        {/* Advanced Mode - Bird Selection */}
        <Collapsible open={advancedOpen} onOpenChange={setAdvancedOpen}>
          <Card className="shadow-warm">
            <CollapsibleTrigger asChild>
              <CardHeader className="pb-2 cursor-pointer hover:bg-muted/50 transition-colors">
                <CardTitle className="font-heading text-lg flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <Bird className="h-5 w-5" />
                    Advanced Options
                  </span>
                  <ChevronDown className={cn(
                    "h-4 w-4 transition-transform",
                    advancedOpen && "rotate-180"
                  )} />
                </CardTitle>
              </CardHeader>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <CardContent className="space-y-4">
                {/* Egg Size */}
                <div className="space-y-2">
                  <Label>Egg Size</Label>
                  <Select value={eggSize} onValueChange={setEggSize}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {['Small', 'Medium', 'Large', 'Extra Large', 'Jumbo'].map(size => (
                        <SelectItem key={size} value={size}>{size}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Weight (optional) */}
                <div className="space-y-2">
                  <Label>Weight (grams)</Label>
                  <Input 
                    type="number" 
                    value={weightG} 
                    onChange={(e) => setWeightG(e.target.value)}
                    placeholder="Optional"
                  />
                </div>

                {/* Bird Selector */}
                {layerBirds.length > 0 && (
                  <div className="space-y-2">
                    <Label>Override: Assign to Specific Bird</Label>
                    <Select
                      value={selectedBird?.id || ''}
                      onValueChange={(value) => {
                        if (value === 'none') {
                          setSelectedBird(null);
                        } else {
                          const bird = layerBirds.find(b => b.id === value);
                          setSelectedBird(bird || null);
                        }
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Auto-detect from color..." />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Auto-detect from color</SelectItem>
                        {layerBirds.map(bird => (
                          <SelectItem key={bird.id} value={bird.id}>
                            {getBirdDisplayName(bird)}
                            {getBirdEggColor(bird) && (
                              <span className="text-muted-foreground ml-2">
                                ({getBirdEggColor(bird)} eggs)
                              </span>
                            )}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-muted-foreground">
                      Leave on "Auto-detect" to let the system guess the bird based on egg color
                    </p>
                  </div>
                )}
              </CardContent>
            </CollapsibleContent>
          </Card>
        </Collapsible>

        {/* Notes */}
        <Card className="shadow-warm">
          <CardHeader className="pb-2">
            <CardTitle className="font-heading text-sm flex items-center gap-2">
              <MessageSquare className="h-4 w-4" />
              Notes
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Textarea
              placeholder="Any observations? Broken eggs, oddities..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              className="text-sm"
            />
          </CardContent>
        </Card>

        {/* Fixed bottom complete button */}
        <div className="fixed bottom-0 left-0 right-0 p-4 bg-background/95 backdrop-blur border-t">
          <div className="max-w-2xl mx-auto">
            <Button 
              onClick={handleComplete} 
              className="w-full h-14 text-lg font-heading"
              size="lg"
            >
              <CheckCircle2 className="h-6 w-6 mr-2" />
              Complete • {sessionEggs.length} eggs collected
            </Button>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
