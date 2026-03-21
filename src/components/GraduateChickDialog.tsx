import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { GraduationCap, Loader2 } from 'lucide-react';
import { format } from 'date-fns';
import type { Tables } from '@/integrations/supabase/types';

type BrooderChick = Tables<'brooder_chicks'> & {
  breed?: { local_name: string | null; species_group: string | null };
};

interface GraduateChickDialogProps {
  chick: BrooderChick | null;
  farmId: string;
  onClose: () => void;
  onSuccess: () => void;
}

const BAND_COLORS = ['Red', 'Blue', 'Green', 'Yellow', 'Black', 'White', 'Orange', 'Pink', 'Purple', 'None'];

export function GraduateChickDialog({ chick, farmId, onClose, onSuccess }: GraduateChickDialogProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [saving, setSaving] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [sex, setSex] = useState('');
  const [flockId, setFlockId] = useState('');
  const [housingId, setHousingId] = useState('');
  const [bandColor, setBandColor] = useState('');
  const [legBandId, setLegBandId] = useState('');
  const [flocks, setFlocks] = useState<any[]>([]);
  const [housing, setHousing] = useState<any[]>([]);

  useEffect(() => {
    if (!farmId || !chick) return;
    setSex(chick.sex === 'unknown' ? '' : chick.sex);
    setDisplayName('');
    setFlockId('');
    setHousingId('');
    setBandColor('');
    setLegBandId('');

    Promise.all([
      supabase.from('flocks').select('id, name').eq('farm_id', farmId),
      supabase.from('housing').select('id, name').eq('farm_id', farmId).eq('current_status', 'in use'),
    ]).then(([flocksRes, housingRes]) => {
      setFlocks(flocksRes.data || []);
      setHousing(housingRes.data || []);
    });
  }, [chick, farmId]);

  const handleGraduate = async () => {
    if (!chick || !user || !sex) return;
    setSaving(true);
    try {
      const speciesGroup = chick.breed?.species_group || 'Chicken';
      const isLayer = sex === 'female' && ['Chicken', 'Duck', 'Quail', 'Goose'].includes(speciesGroup);

      // 1. Create farm_bird
      const { data: newBird, error: birdError } = await supabase
        .from('farm_birds')
        .insert({
          farm_id: farmId,
          created_by_user_id: user.id,
          farm_breed_id: chick.farm_breed_id,
          display_name: displayName || null,
          sex: sex.toLowerCase(),
          species_group: speciesGroup,
          hatch_date: chick.hatch_date,
          hatch_source_type: 'Hatched on Farm',
          current_status: 'active',
          is_layer: isLayer,
          band_color: bandColor || null,
          leg_band_id: legBandId || null,
          flock_id: flockId || null,
          location_id: housingId || null,
        })
        .select('id')
        .single();

      if (birdError) throw birdError;

      // 2. Update brooder_chick
      const { error: chickError } = await supabase
        .from('brooder_chicks')
        .update({
          status: 'moved_to_flock',
          moved_to_flock_date: new Date().toISOString().split('T')[0],
          final_bird_id: newBird.id,
        })
        .eq('id', chick.id);

      if (chickError) throw chickError;

      // 3. Create age-check duty instances (60 days from now)
      const { data: ageCheckDuties } = await supabase
        .from('farm_duties')
        .select('id')
        .eq('farm_id', farmId)
        .eq('trigger_event', 'CHICK_GRADUATED')
        .eq('is_active', true);

      if (ageCheckDuties && ageCheckDuties.length > 0) {
        const scheduledDate = new Date();
        scheduledDate.setDate(scheduledDate.getDate() + 60);
        const dateStr = scheduledDate.toISOString().split('T')[0];

        for (const duty of ageCheckDuties) {
          await supabase.from('duty_instances').insert({
            farm_id: farmId,
            duty_id: duty.id,
            scheduled_for_date: dateStr,
            status: 'pending',
            related_bird_id: newBird.id,
            notes: `Auto-created: Age check for graduated chick${displayName ? ` "${displayName}"` : ''}`,
          });
        }
      }

      toast({
        title: 'Chick graduated! 🎓',
        description: `${displayName || chick.breed?.local_name || 'Chick'} is now a farm bird${flockId ? ' and added to flock' : ''}.`,
      });
      onSuccess();
    } catch (err: any) {
      toast({ title: 'Error graduating chick', description: err.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  if (!chick) return null;

  return (
    <Dialog open={!!chick} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <GraduationCap className="h-5 w-5 text-farm-green" />
            Graduate to Farm Bird
          </DialogTitle>
          <DialogDescription>
            Move {chick.breed?.local_name || 'this chick'} (hatched {format(new Date(chick.hatch_date), 'MMM d, yyyy')}) from the nursery to your flock.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Display Name */}
          <div className="space-y-2">
            <Label htmlFor="grad-name">Name (optional)</Label>
            <Input
              id="grad-name"
              placeholder="e.g. Goldie, Big Red..."
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
            />
          </div>

          {/* Sex */}
          <div className="space-y-2">
            <Label>Sex *</Label>
            <Select value={sex} onValueChange={setSex}>
              <SelectTrigger>
                <SelectValue placeholder="Select sex" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="male">Male (Rooster/Drake)</SelectItem>
                <SelectItem value="female">Female (Hen/Duck)</SelectItem>
                <SelectItem value="unknown">Still Unknown</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Flock */}
          <div className="space-y-2">
            <Label>Assign to Flock</Label>
            <Select value={flockId} onValueChange={setFlockId}>
              <SelectTrigger>
                <SelectValue placeholder="Select flock (optional)" />
              </SelectTrigger>
              <SelectContent>
                {flocks.map((f) => (
                  <SelectItem key={f.id} value={f.id}>{f.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Housing */}
          <div className="space-y-2">
            <Label>Housing</Label>
            <Select value={housingId} onValueChange={setHousingId}>
              <SelectTrigger>
                <SelectValue placeholder="Select housing (optional)" />
              </SelectTrigger>
              <SelectContent>
                {housing.map((h) => (
                  <SelectItem key={h.id} value={h.id}>{h.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Band Color */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Band Color</Label>
              <Select value={bandColor} onValueChange={setBandColor}>
                <SelectTrigger>
                  <SelectValue placeholder="Color" />
                </SelectTrigger>
                <SelectContent>
                  {BAND_COLORS.map((c) => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Leg Band ID</Label>
              <Input
                placeholder="e.g. A-001"
                value={legBandId}
                onChange={(e) => setLegBandId(e.target.value)}
              />
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button
            onClick={handleGraduate}
            disabled={saving || !sex}
            className="bg-farm-green hover:bg-farm-green/90 gap-2"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <GraduationCap className="h-4 w-4" />}
            Graduate
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
