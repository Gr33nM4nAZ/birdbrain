import { useState, useEffect, useRef, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useFarm } from '@/hooks/useFarm';
import { useAuth } from '@/hooks/useAuth';
import { useCartonEggs } from '@/hooks/useCartonEggs';
import { useCartonManagement } from '@/hooks/useCartonManagement';
import { AppLayout } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { Plus, Box, ShoppingCart, Egg, PlusCircle, Home, Package, ArrowRightLeft, RotateCcw } from 'lucide-react';
import { EggIcon, getEggAgeLabel, getEggAgeBorderColor } from '@/components/EggIcon';
import { CartonCollectionDialog } from '@/components/CartonCollectionDialog';
import { MoveEggsDialog } from '@/components/MoveEggsDialog';

export default function Cartons() {
  const { currentFarm } = useFarm();
  const { user } = useAuth();
  const { toast } = useToast();
  
  // Single source of truth for eggs
  const { getCartonEggs, refetch: refetchEggs } = useCartonEggs(currentFarm?.id);
  
  // Shared carton management hook
  const { 
    cartons, 
    fetchCartons, 
    createCarton, 
    reopenCarton, 
    updateDestination,
    generateNextCartonNumber,
  } = useCartonManagement(currentFarm?.id);
  
  const [isOpen, setIsOpen] = useState(false);
  const [form, setForm] = useState({ 
    carton_number: '', 
    capacity_eggs: '12', 
    location_description: '',
    destination: 'sale' as 'sale' | 'incubation' | 'farm_consumption'
  });
  
  // Egg collection dialog state
  const [collectionDialogOpen, setCollectionDialogOpen] = useState(false);
  const [selectedCartonForCollection, setSelectedCartonForCollection] = useState<any>(null);

  // Egg selection & move state
  const [selectedEggs, setSelectedEggs] = useState<Record<string, Set<string>>>({});
  const [moveDialogOpen, setMoveDialogOpen] = useState(false);
  const [moveSourceCartonId, setMoveSourceCartonId] = useState<string>('');

  // Long-press state for mobile egg info
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressFired = useRef(false);

  const handleTouchStart = useCallback((egg: any) => {
    longPressFired.current = false;
    longPressTimer.current = setTimeout(() => {
      longPressFired.current = true;
      toast({
        title: egg.shell_color,
        description: `${getEggAgeLabel(egg.laid_date)} old`,
      });
    }, 500);
  }, [toast]);

  const handleTouchEnd = useCallback(() => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  }, []);

  const handleTouchMove = useCallback(() => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  }, []);

  const toggleEggSelection = (cartonId: string, eggId: string) => {
    if (longPressFired.current) return; // Don't select after long-press
    setSelectedEggs(prev => {
      const set = new Set(prev[cartonId] || []);
      if (set.has(eggId)) set.delete(eggId); else set.add(eggId);
      const next = { ...prev, [cartonId]: set };
      if (set.size === 0) delete next[cartonId];
      return next;
    });
  };

  const getSelectedEggsForCarton = (cartonId: string) => {
    const ids = selectedEggs[cartonId];
    if (!ids || ids.size === 0) return [];
    const cartonEggsData = getCartonEggs(cartonId);
    return cartonEggsData.filter(e => ids.has(e.id));
  };

  const handleOpenMoveDialog = (cartonId: string) => {
    setMoveSourceCartonId(cartonId);
    setMoveDialogOpen(true);
  };

  const handleMoveSuccess = () => {
    setSelectedEggs({});
    fetchCartons();
    refetchEggs();
  };

  useEffect(() => { 
    fetchCartons(); 
  }, [currentFarm?.id]);

  const handleOpenDialog = async (open: boolean) => {
    setIsOpen(open);
    if (open && currentFarm) {
      const nextNumber = await generateNextCartonNumber();
      setForm({ 
        carton_number: nextNumber, 
        capacity_eggs: '12', 
        location_description: '',
        destination: 'sale'
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentFarm || !user) return;
    
    const newCarton = await createCarton({
      capacity: parseInt(form.capacity_eggs),
      destination: form.destination,
      location_description: form.location_description || undefined,
      packed_by_user_id: user.id,
    });
    
    if (newCarton) {
      setIsOpen(false);
      fetchCartons();
    }
  };

  const handleDestinationChange = async (cartonId: string, destination: 'sale' | 'incubation' | 'farm_consumption') => {
    const success = await updateDestination(cartonId, destination);
    if (success) fetchCartons();
  };

  const handleReopenCarton = async (cartonId: string) => {
    const success = await reopenCarton(cartonId);
    if (success) fetchCartons();
  };

  const handleOpenCollectionDialog = (carton: any) => {
    setSelectedCartonForCollection(carton);
    setCollectionDialogOpen(true);
  };

  const handleCollectionSuccess = () => {
    fetchCartons();
    refetchEggs();
  };

  const getStatusVariant = (status: string, fillPercent: number) => {
    if (status === 'closed') return 'secondary' as const;
    if (fillPercent >= 100) return 'default' as const;
    if (fillPercent >= 50) return 'outline' as const;
    return 'outline' as const;
  };

  const getStatusLabel = (status: string, fillPercent: number) => {
    if (status === 'closed') return 'Closed';
    if (fillPercent >= 100) return 'Full';
    return 'Open';
  };

  const getDestinationBadge = (destination: string) => {
    switch (destination) {
      case 'sale':
        return (
          <Badge variant="secondary" className="bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">
            <ShoppingCart className="h-3 w-3 mr-1" />
            For Sale
          </Badge>
        );
      case 'incubation':
        return (
          <Badge variant="secondary" className="bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400">
            <Egg className="h-3 w-3 mr-1" />
            For Hatching
          </Badge>
        );
      case 'farm_consumption':
        return (
          <Badge variant="secondary" className="bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400">
            <Home className="h-3 w-3 mr-1" />
            For Home
          </Badge>
        );
      default:
        return null;
    }
  };

  return (
    <AppLayout>
      <div className="space-y-6 animate-fade-in">
        <div className="flex items-center justify-between">
          <div><h1 className="text-3xl font-heading font-bold">Cartons</h1><p className="text-muted-foreground">Track egg cartons and inventory</p></div>
          <Dialog open={isOpen} onOpenChange={handleOpenDialog}>
            <DialogTrigger asChild><Button><Plus className="h-4 w-4 mr-2" />Add Carton</Button></DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Add Carton</DialogTitle></DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div><Label>Carton Number</Label><Input value={form.carton_number} readOnly className="bg-muted" /></div>
                <div><Label>Capacity (eggs) *</Label><Input type="number" value={form.capacity_eggs} onChange={(e) => setForm({...form, capacity_eggs: e.target.value})} required /></div>
                <div><Label>Location</Label><Input value={form.location_description} onChange={(e) => setForm({...form, location_description: e.target.value})} /></div>
                
                {/* Destination Selector */}
                <div className="space-y-2">
                  <Label>Purpose</Label>
                  <Select 
                    value={form.destination} 
                    onValueChange={(value: 'sale' | 'incubation' | 'farm_consumption') => setForm({...form, destination: value})}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select purpose" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="sale">
                        <div className="flex items-center gap-2">
                          <ShoppingCart className="h-4 w-4 text-green-600" />
                          <span>For Sale</span>
                        </div>
                      </SelectItem>
                      <SelectItem value="incubation">
                        <div className="flex items-center gap-2">
                          <Egg className="h-4 w-4 text-amber-600" />
                          <span>For Hatching</span>
                        </div>
                      </SelectItem>
                      <SelectItem value="farm_consumption">
                        <div className="flex items-center gap-2">
                          <Home className="h-4 w-4 text-blue-600" />
                          <span>For Home</span>
                        </div>
                      </SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    Eggs added to this carton will automatically be marked for this purpose.
                  </p>
                </div>
                
                <Button type="submit" className="w-full">Add Carton</Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>
        {cartons.length === 0 ? (
          <Card><CardContent className="flex flex-col items-center py-12"><Box className="h-12 w-12 text-muted-foreground mb-4" /><p className="text-muted-foreground">No cartons yet</p></CardContent></Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {cartons.map((c) => {
              // Use shared hook for eggs - single source of truth
              const cartonEggsData = getCartonEggs(c.id);
              const fillPercent = (cartonEggsData.length / c.capacity_eggs) * 100;
              
              return (
                <Card key={c.id} className="shadow-warm hover:shadow-warm-lg transition-shadow">
                  <CardContent className="pt-6 space-y-4">
                    <div className="flex justify-between items-start">
                      <div>
                        <h3 className="font-heading font-semibold text-lg">{c.carton_number}</h3>
                        {c.location_description && (
                          <p className="text-sm text-muted-foreground">{c.location_description}</p>
                        )}
                      </div>
                      <Badge variant={getStatusVariant(c.status, fillPercent)}>
                        {getStatusLabel(c.status, fillPercent)}
                      </Badge>
                    </div>

                    {/* Purpose Badge */}
                    <div className="flex gap-2 flex-wrap">
                      {getDestinationBadge(c.destination || 'sale')}
                    </div>
                    <div className="bg-muted/50 rounded-lg p-3">
                      <div className="grid grid-cols-6 gap-1.5 mb-2">
                        {Array.from({ length: c.capacity_eggs }).map((_, i) => {
                          const slotNumber = i + 1;
                          const egg = cartonEggsData.find(e => e.carton_slot_number === slotNumber);
                          const isSelected = egg && (selectedEggs[c.id]?.has(egg.id) || false);
                          return (
                            <Tooltip key={i}>
                              <TooltipTrigger asChild>
                                <div 
                                  className="aspect-square flex items-center justify-center rounded bg-background/50 cursor-pointer transition-all"
                                  style={egg ? { border: `2px solid ${getEggAgeBorderColor(egg.laid_date)}` } : undefined}
                                  onClick={() => egg && toggleEggSelection(c.id, egg.id)}
                                  onTouchStart={() => egg && handleTouchStart(egg)}
                                  onTouchEnd={handleTouchEnd}
                                  onTouchMove={handleTouchMove}
                                >
                                  {egg ? (
                                      <EggIcon 
                                        color={egg.shell_color} 
                                        size="lg" 
                                        laidDate={egg.laid_date}
                                        showAgeBorder={false}
                                        selected={isSelected}
                                      />
                                  ) : (
                                    <div className="w-5 h-6 rounded-full border border-dashed border-muted-foreground/30" />
                                  )}
                                </div>
                              </TooltipTrigger>
                              {egg && (
                                <TooltipContent side="top" className="text-xs">
                                  <p>{egg.shell_color}</p>
                                  <p className="text-muted-foreground">{getEggAgeLabel(egg.laid_date)} old</p>
                                  <p className="text-muted-foreground">{isSelected ? 'Tap to deselect' : 'Hold for info · Tap to select'}</p>
                                </TooltipContent>
                              )}
                            </Tooltip>
                          );
                        })}
                      </div>
                    </div>

                    {/* Fill progress */}
                    <div className="space-y-1">
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Fill level</span>
                        <span className="font-medium">{cartonEggsData.length}/{c.capacity_eggs}</span>
                      </div>
                      <Progress value={fillPercent} className="h-2" />
                    </div>

                    {/* Egg color summary */}
                    {cartonEggsData.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {Object.entries(
                          cartonEggsData.reduce((acc: Record<string, number>, egg) => {
                            acc[egg.shell_color] = (acc[egg.shell_color] || 0) + 1;
                            return acc;
                          }, {})
                        ).map(([color, count]) => (
                          <span key={color} className="inline-flex items-center gap-1 text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
                            <EggIcon color={color} size="sm" showAgeBorder={false} />
                            {String(count)}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Collect Eggs / Reopen Button */}
                    {c.status === 'full' || c.status === 'closed' ? (
                      <Button 
                        variant="outline" 
                        size="sm" 
                        className="w-full"
                        onClick={() => handleReopenCarton(c.id)}
                      >
                        <RotateCcw className="h-4 w-4 mr-2" />
                        Reopen Carton
                      </Button>
                    ) : (
                      <Button 
                        variant="outline" 
                        size="sm" 
                        className="w-full"
                        onClick={() => handleOpenCollectionDialog(c)}
                        disabled={fillPercent >= 100}
                      >
                        <PlusCircle className="h-4 w-4 mr-2" />
                        {fillPercent >= 100 ? 'Carton Full' : 'Collect Eggs'}
                      </Button>
                    )}

                    {/* Move selected eggs button */}
                    {selectedEggs[c.id] && selectedEggs[c.id].size > 0 && (
                      <Button 
                        variant="secondary" 
                        size="sm" 
                        className="w-full"
                        onClick={() => handleOpenMoveDialog(c.id)}
                      >
                        <ArrowRightLeft className="h-4 w-4 mr-2" />
                        Move {selectedEggs[c.id].size} Egg{selectedEggs[c.id].size > 1 ? 's' : ''}
                      </Button>
                    )}

                    {/* Destination control */}
                    <div className="flex items-center justify-between pt-2 border-t">
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Package className="h-4 w-4" />
                        <span>Purpose</span>
                      </div>
                      <Select 
                        value={c.destination || 'sale'} 
                        onValueChange={(value: 'sale' | 'incubation' | 'farm_consumption') => handleDestinationChange(c.id, value)}
                      >
                        <SelectTrigger className="w-[130px] h-8">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="sale">
                            <span className="flex items-center gap-1">💰 Sale</span>
                          </SelectItem>
                          <SelectItem value="incubation">
                            <span className="flex items-center gap-1">🥚 Hatch</span>
                          </SelectItem>
                          <SelectItem value="farm_consumption">
                            <span className="flex items-center gap-1">🏠 Home</span>
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
      
      {/* Carton Collection Dialog */}
      <CartonCollectionDialog
        open={collectionDialogOpen}
        onOpenChange={setCollectionDialogOpen}
        carton={selectedCartonForCollection}
        farmId={currentFarm?.id || ''}
        onSuccess={handleCollectionSuccess}
      />

      {/* Move Eggs Dialog */}
      <MoveEggsDialog
        open={moveDialogOpen}
        onOpenChange={setMoveDialogOpen}
        selectedEggs={getSelectedEggsForCarton(moveSourceCartonId)}
        sourceCartonId={moveSourceCartonId}
        cartons={cartons as any}
        getCartonEggs={getCartonEggs}
        onSuccess={handleMoveSuccess}
      />
    </AppLayout>
  );
}
