import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useFarm } from '@/hooks/useFarm';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import { AppLayout } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { 
  ArrowLeft, Trophy, CheckCircle2, Egg, Plus, Package,
  Sparkles, MessageSquare
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { EggIcon } from '@/components/EggIcon';
import { PointsEarned } from '@/components/duties/PointsEarned';
import confetti from 'canvas-confetti';
import { cn } from '@/lib/utils';

interface DutyDetail {
  id: string;
  duty_id: string;
  scheduled_for_date: string;
  status: string;
  notes: string | null;
  started_at: string | null;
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
}

interface CollectedEgg {
  id: string;
  shell_color: string;
  carton_id: string;
  nesting_box_id: string | null;
}

const QUICK_COLORS = ['Brown', 'White', 'Cream', 'Blue', 'Green', 'Olive'];
const ALL_COLORS = ['White', 'Cream', 'Brown', 'Light Brown', 'Dark Brown', 'Blue', 'Blue-Green', 'Green', 'Olive', 'Pink-Tinted', 'Speckled'];

export function EggCollectionMode({ duty, onComplete }: EggCollectionModeProps) {
  const navigate = useNavigate();
  const { currentFarm } = useFarm();
  const { user } = useAuth();
  const { toast } = useToast();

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

  const points = duty.farm_duty.point_value || 1;
  const name = duty.farm_duty.custom_name || duty.farm_duty.global_duty_template?.template_name || 'Egg Collection';

  // Fetch nesting boxes, cartons, and today's eggs
  const fetchData = useCallback(async () => {
    if (!currentFarm) return;

    const today = new Date().toISOString().split('T')[0];

    const [boxRes, cartonRes, eggsRes] = await Promise.all([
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
    ]);

    setNestingBoxes(boxRes.data || []);
    setCartons(cartonRes.data || []);
    setEggs(eggsRes.data || []);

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

  // Quick collect egg with animation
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

    // Insert egg
    const { data: newEgg, error } = await supabase
      .from('eggs')
      .insert({
        farm_id: currentFarm.id,
        nesting_box_id: selectedBox?.id || null,
        carton_id: activeCarton.id,
        shell_color: color,
        egg_size: 'Large',
        laid_date: new Date().toISOString().split('T')[0],
        status: 'in_carton',
        collection_log_id: collectionLog?.id || null,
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
      // Mark carton as full and create new one
      await supabase
        .from('cartons')
        .update({ status: 'full' })
        .eq('id', activeCarton.id);
      
      await createCarton();
      toast({ title: 'Carton full!', description: 'Started new carton' });
    }
  };

  // Complete the duty
  const handleComplete = async () => {
    if (!user) return;

    const bonusPoints = Math.min(Math.floor(sessionEggs.length / 5), 5); // Bonus for every 5 eggs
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

        {/* Active Carton Display */}
        <Card className="shadow-warm">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="font-heading text-lg flex items-center gap-2">
                <Package className="h-5 w-5" />
                {activeCarton?.carton_number || 'No Carton'}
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
            {/* Visual carton grid */}
            <div className="grid grid-cols-6 gap-2">
              {cartonSlots.map((_, index) => {
                const egg = cartonEggs[index];
                return (
                  <div
                    key={index}
                    className={cn(
                      "aspect-square rounded-lg border-2 border-dashed flex items-center justify-center transition-all",
                      egg ? "border-transparent bg-muted/30" : "border-muted-foreground/20",
                      animatingEgg && index === cartonEggs.length && "animate-bounce"
                    )}
                  >
                    {egg && <EggIcon color={egg.shell_color} size="lg" />}
                  </div>
                );
              })}
            </div>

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
                  </Button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Nesting Box Selection (optional) */}
        {nestingBoxes.length > 0 && (
          <Card className="shadow-warm">
            <CardHeader className="pb-2">
              <CardTitle className="font-heading text-lg">Nesting Box (optional)</CardTitle>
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
            </CardContent>
          </Card>
        )}

        {/* Quick Color Picker - THE MAIN INTERACTION */}
        <Card className="shadow-warm border-2 border-primary/20">
          <CardHeader className="pb-2">
            <CardTitle className="font-heading text-lg text-center">
              Tap to Collect! 🥚
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-3">
              {(showAllColors ? ALL_COLORS : QUICK_COLORS).map(color => (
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
            <Button
              variant="ghost"
              size="sm"
              className="w-full mt-2"
              onClick={() => setShowAllColors(!showAllColors)}
            >
              {showAllColors ? 'Show Less' : 'More Colors...'}
            </Button>
          </CardContent>
        </Card>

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

        {/* Empty state for no nesting boxes */}
        {nestingBoxes.length === 0 && (
          <Card className="border-dashed">
            <CardContent className="py-6 text-center">
              <p className="text-muted-foreground text-sm">
                No nesting boxes set up yet.{' '}
                <Link to="/nesting-boxes" className="text-primary underline">
                  Add some
                </Link>{' '}
                to track eggs by location.
              </p>
            </CardContent>
          </Card>
        )}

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