import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { useToast } from '@/hooks/use-toast';
import { ShoppingCart, Egg, Home, ArrowRight } from 'lucide-react';

interface MoveEgg {
  id: string;
  shell_color: string;
}

interface Carton {
  id: string;
  carton_number: string;
  capacity_eggs: number;
  destination: string | null;
  status: string;
  location_description: string | null;
}

interface MoveEggsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selectedEggs: MoveEgg[];
  sourceCartonId: string;
  cartons: Carton[];
  getCartonEggs: (cartonId: string) => any[];
  onSuccess: () => void;
}

const destinationIcon = (dest: string) => {
  switch (dest) {
    case 'sale': return <ShoppingCart className="h-3.5 w-3.5 text-green-600" />;
    case 'incubation': return <Egg className="h-3.5 w-3.5 text-amber-600" />;
    case 'farm_consumption': return <Home className="h-3.5 w-3.5 text-blue-600" />;
    default: return null;
  }
};

const destinationLabel = (dest: string) => {
  switch (dest) {
    case 'sale': return 'Sale';
    case 'incubation': return 'Hatch';
    case 'farm_consumption': return 'Home';
    default: return dest;
  }
};

export function MoveEggsDialog({
  open,
  onOpenChange,
  selectedEggs,
  sourceCartonId,
  cartons,
  getCartonEggs,
  onSuccess,
}: MoveEggsDialogProps) {
  const { toast } = useToast();
  const [targetCartonId, setTargetCartonId] = useState<string | null>(null);
  const [isMoving, setIsMoving] = useState(false);

  const targetCartons = cartons.filter(c => c.id !== sourceCartonId && c.status !== 'closed' && c.status !== 'full');

  const handleMove = async () => {
    if (!targetCartonId) return;
    setIsMoving(true);

    try {
      const target = cartons.find(c => c.id === targetCartonId)!;

      // Find available slots in target carton
      const { data: usedSlots } = await supabase
        .from('eggs')
        .select('carton_slot_number')
        .eq('carton_id', targetCartonId)
        .eq('status', 'in_carton');

      const occupied = new Set((usedSlots || []).map(s => s.carton_slot_number));
      const available: number[] = [];
      for (let i = 1; i <= target.capacity_eggs; i++) {
        if (!occupied.has(i)) available.push(i);
      }

      if (available.length < selectedEggs.length) {
        toast({ variant: 'destructive', title: 'Not enough space', description: `Target carton only has ${available.length} open slots.` });
        setIsMoving(false);
        return;
      }

      const isForIncubation = target.destination === 'incubation';

      // Update each egg
      for (let idx = 0; idx < selectedEggs.length; idx++) {
        const { error } = await supabase
          .from('eggs')
          .update({
            carton_id: targetCartonId,
            carton_slot_number: available[idx],
            is_for_incubation: isForIncubation,
          })
          .eq('id', selectedEggs[idx].id);

        if (error) throw error;
      }

      toast({ title: `Moved ${selectedEggs.length} egg${selectedEggs.length > 1 ? 's' : ''} to ${target.carton_number}` });
      setTargetCartonId(null);
      onOpenChange(false);
      onSuccess();
    } catch (err: any) {
      toast({ variant: 'destructive', title: 'Move failed', description: err.message });
    } finally {
      setIsMoving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!isMoving) { setTargetCartonId(null); onOpenChange(v); } }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Move {selectedEggs.length} Egg{selectedEggs.length > 1 ? 's' : ''}</DialogTitle>
        </DialogHeader>

        <p className="text-sm text-muted-foreground">Select a destination carton:</p>

        <div className="space-y-2 max-h-64 overflow-y-auto">
          {targetCartons.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">No other open cartons available.</p>
          ) : (
            targetCartons.map(c => {
              const eggs = getCartonEggs(c.id);
              const freeSlots = c.capacity_eggs - eggs.length;
              const hasSpace = freeSlots >= selectedEggs.length;
              const fillPercent = (eggs.length / c.capacity_eggs) * 100;
              const isSelected = targetCartonId === c.id;

              return (
                <button
                  key={c.id}
                  disabled={!hasSpace}
                  onClick={() => setTargetCartonId(c.id)}
                  className={`w-full text-left rounded-lg border p-3 transition-colors ${
                    isSelected
                      ? 'border-primary bg-primary/5 ring-2 ring-primary'
                      : hasSpace
                        ? 'border-border hover:border-primary/50'
                        : 'border-border opacity-50 cursor-not-allowed'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-medium text-sm">
                      {c.carton_number}
                      {c.location_description ? <span className="text-muted-foreground ml-1">({c.location_description})</span> : null}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {destinationIcon(c.destination || 'sale')}
                      <Badge variant="outline" className="text-xs">
                        {destinationLabel(c.destination || 'sale')}
                      </Badge>
                    </div>
                  </div>
                  <Progress value={fillPercent} className="h-1.5 mb-1" />
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>{eggs.length}/{c.capacity_eggs} filled</span>
                    <span>{freeSlots} free</span>
                  </div>
                </button>
              );
            })
          )}
        </div>

        <Button
          onClick={handleMove}
          disabled={!targetCartonId || isMoving}
          className="w-full"
        >
          <ArrowRight className="h-4 w-4 mr-2" />
          {isMoving ? 'Moving...' : 'Move Eggs'}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
