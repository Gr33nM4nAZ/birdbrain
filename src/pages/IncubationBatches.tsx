import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useFarm } from '@/hooks/useFarm';
import { useAuth } from '@/hooks/useAuth';
import { useSubscription } from '@/hooks/useSubscription';
import { supabase } from '@/integrations/supabase/client';
import { AppLayout } from '@/components/AppLayout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { ProgressTimeline } from '@/components/hatchery/ProgressTimeline';
import { CountdownTimer } from '@/components/hatchery/CountdownTimer';
import { UrgencyBadge, getUrgencyLevel } from '@/components/hatchery/UrgencyBadge';
import { HatchRateMeter } from '@/components/hatchery/HatchRateMeter';
import { EggSelector } from '@/components/hatchery/EggSelector';
import { LockedFeaturePage } from '@/components/UpgradeDialog';
import { Progress } from '@/components/ui/progress';
import { FlameKindling, Plus, Egg, Calendar, Thermometer, ArrowRight, CheckCircle2, Package, XCircle, User, Info, Baby } from 'lucide-react';
import { CandlingDialog } from '@/components/hatchery/CandlingDialog';
import { createMilestoneDuties } from '@/lib/incubationMilestones';
import { format, differenceInDays, addDays } from 'date-fns';
import type { Tables } from '@/integrations/supabase/types';

type IncubationBatch = Tables<'incubation_batches'> & {
  incubator?: { name: string };
  eggs_viable?: number;
};

interface SelectedEgg {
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

interface FarmBird {
  id: string;
  display_name: string | null;
  leg_band_id: string | null;
  sex: string;
  farm_breed_id: string;
  farm_breed?: {
    local_name: string | null;
    global_breed?: {
      common_name: string;
    } | null;
  } | null;
}

interface FarmBreedWithGlobal {
  id: string;
  local_name: string | null;
  global_breed_id: string | null;
  species_group: string | null;
  global_breed?: {
    common_name: string;
  } | null;
  [key: string]: any;
}

const statusLabels: Record<string, string> = {
  set: 'Set',
  incubating: 'Incubating',
  candling: 'Candling',
  lockdown: 'Lockdown',
  hatching: 'Hatching',
  hatched: 'Hatched',
  completed: 'Completed',
  failed: 'Failed',
};

const getMilestones = (totalDays: number) => [
  { day: 5, label: 'Candle #1' },
  { day: 13, label: 'Candle #2' },
  { day: totalDays - 3, label: 'Lockdown' },
  { day: totalDays, label: 'Hatch!' },
];

const UNKNOWN = '__unknown__';

function getBreedDisplayName(breed: FarmBreedWithGlobal): string {
  return breed.local_name || breed.global_breed?.common_name || 'Unknown Breed';
}

function getBirdLabel(bird: FarmBird): string {
  const name = bird.display_name || bird.leg_band_id || 'Unnamed';
  const breed = bird.farm_breed?.local_name || bird.farm_breed?.global_breed?.common_name;
  return breed ? `${name} (${breed})` : name;
}

export default function IncubationBatches() {
  const { currentFarm } = useFarm();
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const { canUseIncubation, isFreeTier } = useSubscription();
  const [batches, setBatches] = useState<IncubationBatch[]>([]);
  const [incubators, setIncubators] = useState<Tables<'incubators'>[]>([]);
  const [farmBreeds, setFarmBreeds] = useState<FarmBreedWithGlobal[]>([]);
  const [farmBirds, setFarmBirds] = useState<FarmBird[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [creationMode, setCreationMode] = useState<'manual' | 'select'>('manual');
  const [selectedEggs, setSelectedEggs] = useState<SelectedEgg[]>([]);

  // Confirmation dialog state
  const [confirmOpen, setConfirmOpen] = useState(false);

  // Batch detail dialog state
  const [detailBatch, setDetailBatch] = useState<IncubationBatch | null>(null);
  const [detailEggs, setDetailEggs] = useState<any[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);

  // Cancel batch dialog state
  const [cancelBatch, setCancelBatch] = useState<IncubationBatch | null>(null);
  const [cancelling, setCancelling] = useState(false);

  // End batch dialog state
  const [endBatch, setEndBatch] = useState<IncubationBatch | null>(null);
  const [endBatchHatchedCount, setEndBatchHatchedCount] = useState('');
  const [endBatchEnding, setEndBatchEnding] = useState(false);

  // Candling dialog state
  const [candlingBatch, setCandlingBatch] = useState<IncubationBatch | null>(null);

  // Parent bird state
  const [sireBirdId, setSireBirdId] = useState<string>(UNKNOWN);
  const [damBirdId, setDamBirdId] = useState<string>(UNKNOWN);
  const [sireBreedId, setSireBreedId] = useState<string>('');
  const [damBreedId, setDamBreedId] = useState<string>('');

  const [formData, setFormData] = useState({
    batch_name: '',
    incubator_id: '',
    species_group: 'chicken',
    total_eggs_set: '',
    incubation_period_days: '21',
    start_date: format(new Date(), 'yyyy-MM-dd'),
    notes: '',
  });

  const maleBirds = farmBirds.filter(b => b.sex === 'male');
  const femaleBirds = farmBirds.filter(b => b.sex === 'female');

  // In carton mode, check if any selected eggs lack a hen
  const needsDamBreedFallback = creationMode === 'select' && selectedEggs.some(e => !e.bird_id);

  const fetchData = async () => {
    if (!currentFarm) return;

    const [batchesRes, incubatorsRes, breedsRes, birdsRes] = await Promise.all([
      supabase
        .from('incubation_batches')
        .select('*, incubator:incubators(name)')
        .eq('farm_id', currentFarm.id)
        .order('start_date', { ascending: false }),
      supabase
        .from('incubators')
        .select('*')
        .eq('farm_id', currentFarm.id)
        .eq('is_active', true),
      supabase
        .from('farm_breeds')
        .select('*, global_breed:global_breeds(common_name)')
        .eq('farm_id', currentFarm.id),
      supabase
        .from('farm_birds')
        .select('id, display_name, leg_band_id, sex, farm_breed_id, farm_breed:farm_breeds(local_name, global_breed:global_breeds(common_name))')
        .eq('farm_id', currentFarm.id)
        .eq('current_status', 'active')
        .in('sex', ['male', 'female']),
    ]);

    if (batchesRes.error) {
      toast({ title: 'Error loading batches', variant: 'destructive' });
    } else {
      setBatches(batchesRes.data || []);
    }

    setIncubators(incubatorsRes.data || []);
    setFarmBreeds((breedsRes.data as any as FarmBreedWithGlobal[]) || []);
    setFarmBirds((birdsRes.data as any as FarmBird[]) || []);
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, [currentFarm]);

  // Show locked page for Free tier users
  if (isFreeTier && !canUseIncubation) {
    return (
      <AppLayout>
        <LockedFeaturePage
          featureName="Incubation Batches"
          featureDescription="Track eggs from set to hatch with detailed milestone tracking and hatch rate analytics. This feature is available on paid plans."
          icon={<FlameKindling className="h-8 w-8 text-muted-foreground" />}
        />
      </AppLayout>
    );
  }

  const resetForm = () => {
    setCreationMode('manual');
    setSelectedEggs([]);
    setSireBirdId(UNKNOWN);
    setDamBirdId(UNKNOWN);
    setSireBreedId('');
    setDamBreedId('');
    setFormData({
      batch_name: '',
      incubator_id: '',
      species_group: 'chicken',
      total_eggs_set: '',
      incubation_period_days: '21',
      start_date: format(new Date(), 'yyyy-MM-dd'),
      notes: '',
    });
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Open confirmation dialog instead of submitting directly
    setConfirmOpen(true);
  };

  const handleConfirmedSubmit = async () => {
    if (!currentFarm || !user) return;

    const startDate = new Date(formData.start_date);
    const expectedHatchDate = addDays(startDate, parseInt(formData.incubation_period_days));

    const resolvedSireBirdId = sireBirdId !== UNKNOWN ? sireBirdId : null;
    const resolvedDamBirdId = damBirdId !== UNKNOWN ? damBirdId : null;
    const resolvedSireBreedId = !resolvedSireBirdId && sireBreedId ? sireBreedId : null;
    // Use damBreedId whether it was auto-resolved from bird or manually selected
    const resolvedDamBreedId = damBreedId || null;

    // Create the batch
    const { data: batch, error } = await supabase.from('incubation_batches').insert({
      farm_id: currentFarm.id,
      created_by_user_id: user.id,
      batch_name: formData.batch_name,
      incubator_id: formData.incubator_id,
      species_group: formData.species_group,
      total_eggs_set: creationMode === 'select' ? selectedEggs.length : parseInt(formData.total_eggs_set),
      incubation_period_days: parseInt(formData.incubation_period_days),
      start_date: formData.start_date,
      expected_hatch_date: format(expectedHatchDate, 'yyyy-MM-dd'),
      notes: formData.notes || null,
    }).select().single();

    if (error || !batch) {
      toast({ title: 'Error creating batch', description: error?.message, variant: 'destructive' });
      return;
    }

    if (creationMode === 'select' && selectedEggs.length > 0) {
      const batchEggs = selectedEggs.map(egg => {
        const eggDamBirdId = egg.bird_id || resolvedDamBirdId;
        const eggDamBreedId = !eggDamBirdId ? (resolvedDamBreedId || null) : null;
        const backcompatBreedId = egg.bird?.farm_breed_id || eggDamBreedId || resolvedSireBreedId;

        return {
          batch_id: batch.id,
          farm_id: currentFarm.id,
          farm_breed_id: backcompatBreedId,
          egg_id: egg.id,
          parent_bird_id: eggDamBirdId,
          dam_bird_id: eggDamBirdId,
          sire_bird_id: resolvedSireBirdId,
          dam_breed_id: eggDamBreedId,
          sire_breed_id: resolvedSireBreedId,
          candling_status: 'set',
        };
      });

      const { error: batchEggsError } = await supabase
        .from('incubation_batch_eggs')
        .insert(batchEggs);

      if (batchEggsError) {
        console.error('Error creating batch eggs:', batchEggsError);
        // Clean up the orphaned batch
        await supabase.from('incubation_batches').delete().eq('id', batch.id);
        toast({ title: 'Failed to save batch eggs', description: batchEggsError.message, variant: 'destructive' });
        return;
      }

      const eggIds = selectedEggs.map(e => e.id);
      await supabase
        .from('eggs')
        .update({ status: 'in_incubator', is_for_incubation: true })
        .in('id', eggIds);
    } else if (creationMode === 'manual') {
      const eggCount = parseInt(formData.total_eggs_set);
      if (eggCount > 0) {
        const backcompatBreedId = resolvedDamBreedId || resolvedSireBreedId;
        const manualEggs = Array.from({ length: eggCount }, () => ({
          batch_id: batch.id,
          farm_id: currentFarm.id,
          farm_breed_id: backcompatBreedId,
          parent_bird_id: resolvedDamBirdId,
          dam_bird_id: resolvedDamBirdId,
          sire_bird_id: resolvedSireBirdId,
          dam_breed_id: resolvedDamBreedId,
          sire_breed_id: resolvedSireBreedId,
          candling_status: 'set',
        }));

        const { error: batchEggsError } = await supabase
          .from('incubation_batch_eggs')
          .insert(manualEggs);

        if (batchEggsError) {
          console.error('Error creating manual batch eggs:', batchEggsError);
          // Clean up the orphaned batch
          await supabase.from('incubation_batches').delete().eq('id', batch.id);
          toast({ title: 'Failed to save batch eggs', description: batchEggsError.message, variant: 'destructive' });
          return;
        }
      }
    }

    // Auto-create presale draft (non-blocking)
    const breedId = resolvedDamBreedId || resolvedSireBreedId || (farmBreeds.length > 0 ? farmBreeds[0].id : null);
    if (breedId) {
      try {
        const breedForPresale = farmBreeds.find(b => b.id === breedId);
        const breedName = breedForPresale ? getBreedDisplayName(breedForPresale) : 'Mixed';
        const { error: presaleErr } = await supabase.from('presale_inventory').insert({
          farm_id: currentFarm.id,
          farm_breed_id: breedId,
          title: `Chicks from ${formData.batch_name}`,
          description: `${breedName} chicks expected to hatch ${batch.expected_hatch_date}`,
          quantity_available: creationMode === 'select' ? selectedEggs.length : parseInt(formData.total_eggs_set) || 0,
          presale_price: 0,
          available_date: batch.expected_hatch_date,
          is_active: false,
          created_by_user_id: user.id,
          notes: `incubation_batch:${batch.id}`,
        });
        if (presaleErr) {
          console.error('Presale creation error:', presaleErr);
          toast({ title: '⚠️ Presale draft not created', description: presaleErr.message, variant: 'destructive' });
        } else {
          toast({ title: '🐣 Draft presale listing created', description: 'You can set pricing in the Presales page.' });
        }
      } catch (presaleErr: any) {
        console.error('Non-blocking presale creation error:', presaleErr);
        toast({ title: '⚠️ Presale draft not created', description: presaleErr?.message || 'Unknown error', variant: 'destructive' });
      }
    } else {
      toast({ title: '⚠️ No breed found for presale', description: 'Add breeds to your farm to auto-create presale listings.' });
    }

    // Pre-create milestone duties on the duty calendar (non-blocking)
    try {
      await createMilestoneDuties(
        currentFarm.id,
        user.id,
        batch.id,
        formData.incubator_id,
        formData.start_date,
        parseInt(formData.incubation_period_days),
        formData.batch_name
      );
    } catch (milestoneErr) {
      console.error('Non-blocking milestone duty creation error:', milestoneErr);
    }

    toast({ title: '🥚 Batch started!', description: 'Good luck with your hatch! Milestone duties added to your calendar.' });
    setDialogOpen(false);
    setConfirmOpen(false);
    resetForm();
    fetchData();
  };

  // --- View Details ---
  const openBatchDetails = async (batch: IncubationBatch) => {
    setDetailBatch(batch);
    setDetailEggs([]);
    setDetailLoading(true);
    try {
      // Simple query first — avoid complex FK hints that fail on older batches
      const { data, error } = await supabase
        .from('incubation_batch_eggs')
        .select('*, egg:eggs(shell_color, laid_date)')
        .eq('batch_id', batch.id);

      if (error) {
        console.error('Error fetching batch eggs:', error);
        toast({ title: 'Could not load egg details', description: error.message, variant: 'destructive' });
        setDetailLoading(false);
        return;
      }

      // Enrich with parent bird names if IDs exist
      const enriched = await Promise.all((data || []).map(async (be: any) => {
        const birdIds = [be.sire_bird_id, be.dam_bird_id, be.parent_bird_id].filter(Boolean);
        if (birdIds.length === 0) return be;

        const { data: birds } = await supabase
          .from('farm_birds')
          .select('id, display_name, leg_band_id')
          .in('id', birdIds);

        const birdMap = new Map((birds || []).map((b: any) => [b.id, b]));
        return {
          ...be,
          sire: birdMap.get(be.sire_bird_id) || null,
          dam: birdMap.get(be.dam_bird_id) || birdMap.get(be.parent_bird_id) || null,
        };
      }));

      setDetailEggs(enriched);
    } catch (err) {
      console.error('Unexpected error loading batch details:', err);
      toast({ title: 'Error loading details', variant: 'destructive' });
    }
    setDetailLoading(false);
  };

  // --- Cancel Batch ---
  const handleCancelBatch = async () => {
    if (!cancelBatch) return;
    setCancelling(true);

    try {
      // 1. Get all batch eggs with linked egg_ids
      const { data: batchEggs } = await supabase
        .from('incubation_batch_eggs')
        .select('egg_id')
        .eq('batch_id', cancelBatch.id)
        .not('egg_id', 'is', null);

      const eggIds = (batchEggs || []).map(be => be.egg_id).filter(Boolean) as string[];

      // 2. Return linked eggs to cartons
      if (eggIds.length > 0) {
        await supabase
          .from('eggs')
          .update({ status: 'in_carton', is_for_incubation: false, updated_at: new Date().toISOString() })
          .in('id', eggIds);
      }

      // 3. Also catch any eggs marked in_incubator via trigger but not linked via batch_eggs
      //    (safety net for eggs that were flagged by the mark_egg_for_incubation trigger)
      await supabase
        .from('eggs')
        .update({ status: 'in_carton', is_for_incubation: false, updated_at: new Date().toISOString() })
        .eq('farm_id', cancelBatch.farm_id)
        .eq('status', 'in_incubator')
        .eq('incubation_batch_id', cancelBatch.id);

      // 4. Mark batch as failed with cancelled_at
      await supabase
        .from('incubation_batches')
        .update({ status: 'failed', cancelled_at: new Date().toISOString() })
        .eq('id', cancelBatch.id);

      toast({ title: 'Batch cancelled', description: 'All eggs have been returned to their cartons.' });
    } catch (err) {
      console.error('Error cancelling batch:', err);
      toast({ title: 'Error cancelling batch', variant: 'destructive' });
    }

    setCancelBatch(null);
    setCancelling(false);
    setDetailBatch(null);
    fetchData();
  };

  const activeBatches = batches.filter(b => !['completed', 'failed'].includes(b.status));
  const completedBatches = batches.filter(b => ['completed', 'failed'].includes(b.status));

  // --- End Batch ---
  const handleEndBatch = async () => {
    if (!endBatch || !currentFarm || !user) return;
    setEndBatchEnding(true);
    try {
      const finalHatched = endBatch.total_hatched || parseInt(endBatchHatchedCount) || 0;
      
      // 1. Update incubation batch to completed
      await supabase.from('incubation_batches').update({
        status: 'completed',
        total_hatched: finalHatched,
      }).eq('id', endBatch.id);

      // 2. Update last_sanitized_date to null (needs cleaning) — incubator is now free
      if (endBatch.incubator_id) {
        // No other active batches on this incubator? Good — it's available again.
        // The incubator stays is_active=true; batches are what consume it.
      }

      // 3. Dismiss remaining pending duty instances for this batch
      await supabase.from('duty_instances')
        .update({ status: 'dismissed', notes: 'Auto-dismissed: batch completed' })
        .eq('farm_id', currentFarm.id)
        .eq('status', 'pending')
        .not('related_batch_id', 'is', null)
        .eq('related_batch_id', endBatch.id);

      // Also dismiss any pending humidity checks linked to this incubator for future dates
      if (endBatch.incubator_id) {
        const today = new Date().toISOString().split('T')[0];
        await supabase.from('duty_instances')
          .update({ status: 'dismissed', notes: 'Auto-dismissed: batch completed' })
          .eq('farm_id', currentFarm.id)
          .eq('status', 'pending')
          .eq('related_incubator_id', endBatch.incubator_id)
          .gte('scheduled_for_date', today);
      }

      // 4. Create a "Clean & Sanitize Incubator" duty for today
      if (endBatch.incubator_id) {
        const incubatorName = endBatch.incubator?.name || 'Incubator';
        // Find or create a sanitization duty template for this farm
        const { data: existingSanitizeDuty } = await supabase
          .from('farm_duties')
          .select('id')
          .eq('farm_id', currentFarm.id)
          .ilike('custom_name', '%sanitize%')
          .eq('is_active', true)
          .limit(1)
          .maybeSingle();

        let sanitizeDutyId = existingSanitizeDuty?.id;

        if (!sanitizeDutyId) {
          const { data: newDuty } = await supabase.from('farm_duties').insert({
            farm_id: currentFarm.id,
            created_by_user_id: user.id,
            custom_name: 'Clean & Sanitize Incubator',
            description: 'Clean and sanitize the incubator after batch completion',
            duty_category: 'incubation',
            is_recurring: false,
            is_active: true,
            point_value: 15,
          }).select('id').single();
          sanitizeDutyId = newDuty?.id;
        }

        if (sanitizeDutyId) {
          await supabase.from('duty_instances').insert({
            farm_id: currentFarm.id,
            duty_id: sanitizeDutyId,
            scheduled_for_date: new Date().toISOString().split('T')[0],
            status: 'pending',
            related_incubator_id: endBatch.incubator_id,
            notes: `Clean & Sanitize ${incubatorName} after batch "${endBatch.batch_name}"`,
          });
        }
      }

      toast({ title: '✅ Batch completed!', description: `${finalHatched} chicks hatched. Cleanup duty created.` });
    } catch (err) {
      console.error('Error ending batch:', err);
      toast({ title: 'Error ending batch', variant: 'destructive' });
    }
    setEndBatch(null);
    setEndBatchHatchedCount('');
    setEndBatchEnding(false);
    fetchData();
  };

  const getEggCount = () => creationMode === 'select' ? selectedEggs.length : parseInt(formData.total_eggs_set) || 0;
  const getIncubatorName = () => incubators.find(i => i.id === formData.incubator_id)?.name || 'Unknown';

  // --- Parent Selection UI ---
  const ParentSelectors = () => {
    const showSireBreed = sireBirdId === UNKNOWN;
    // Only show dam breed picker when dam is unknown AND there are unassigned eggs (carton mode) or manual mode
    const showDamBreed = damBirdId === UNKNOWN && (creationMode === 'manual' || needsDamBreedFallback);

    return (
      <div className="space-y-4 p-4 bg-muted/50 rounded-lg">
        <p className="text-sm font-medium text-foreground">Parentage</p>

        {/* Sire (Rooster) */}
        <div className="space-y-2">
          <Label>Sire (Male Parent)</Label>
          <Select value={sireBirdId} onValueChange={(v) => { setSireBirdId(v); if (v !== UNKNOWN) setSireBreedId(''); }}>
            <SelectTrigger>
              <SelectValue placeholder="Select sire..." />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={UNKNOWN}>Unknown Sire</SelectItem>
              {maleBirds.map(b => (
                <SelectItem key={b.id} value={b.id}>{getBirdLabel(b)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          {showSireBreed && (
            <div className="pl-4 space-y-1">
              <Label className="text-xs text-muted-foreground">Sire Breed (optional)</Label>
              <Select value={sireBreedId} onValueChange={setSireBreedId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select breed..." />
                </SelectTrigger>
                <SelectContent>
                  {farmBreeds.map(breed => (
                    <SelectItem key={breed.id} value={breed.id}>
                      {getBreedDisplayName(breed)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>

        {/* Dam (Hen) — visible in BOTH modes */}
        <div className="space-y-2">
          <Label>Dam (Female Parent)</Label>
          <Select value={damBirdId} onValueChange={(v) => {
            setDamBirdId(v);
            if (v !== UNKNOWN) {
              // Auto-resolve breed from the selected bird's profile
              const bird = farmBirds.find(b => b.id === v);
              if (bird) {
                setDamBreedId(bird.farm_breed_id);
              }
            } else {
              setDamBreedId('');
            }
          }}>
            <SelectTrigger>
              <SelectValue placeholder="Select dam..." />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={UNKNOWN}>Unknown Dam</SelectItem>
              {femaleBirds.map(b => (
                <SelectItem key={b.id} value={b.id}>{getBirdLabel(b)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          {showDamBreed && (
            <div className="pl-4 space-y-1">
              <Label className="text-xs text-muted-foreground">
                {creationMode === 'select' && needsDamBreedFallback
                  ? 'Dam Breed for Unassigned Eggs'
                  : 'Dam Breed (optional)'}
              </Label>
              {creationMode === 'select' && needsDamBreedFallback && (
                <p className="text-xs text-muted-foreground">
                  Some eggs don't have a hen assigned. Select a breed for those eggs.
                </p>
              )}
              <Select value={damBreedId} onValueChange={setDamBreedId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select breed..." />
                </SelectTrigger>
                <SelectContent>
                  {farmBreeds.map(breed => (
                    <SelectItem key={breed.id} value={breed.id}>
                      {getBreedDisplayName(breed)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>
      </div>
    );
  };

  // --- Batch Card ---
  const BatchCard = ({ batch }: { batch: IncubationBatch }) => {
    const startDate = new Date(batch.start_date);
    const hatchDate = new Date(batch.expected_hatch_date);
    const today = new Date();
    const currentDay = differenceInDays(today, startDate) + 1;
    const daysUntilHatch = differenceInDays(hatchDate, today);
    const isActive = !['completed', 'failed'].includes(batch.status);
    const isCancelled = !!(batch as any).cancelled_at;

    const milestones = getMilestones(batch.incubation_period_days).map(m => ({
      ...m,
      isComplete: currentDay > m.day,
      isCurrent: currentDay >= m.day - 1 && currentDay <= m.day,
    }));

    const hatchRate = batch.total_hatched && batch.total_eggs_set 
      ? (batch.total_hatched / batch.total_eggs_set) * 100 
      : 0;

    return (
      <Card className={`shadow-warm hover:shadow-warm-lg transition-all ${
        daysUntilHatch <= 0 && isActive ? 'ring-2 ring-status-danger/50 animate-pulse' : ''
      }`}>
        <CardHeader className="pb-2">
          <div className="flex items-start justify-between">
            <div>
              <CardTitle className="font-heading flex items-center gap-2">
                {batch.batch_name}
                {isActive && daysUntilHatch <= 1 && (
                  <UrgencyBadge 
                    level={getUrgencyLevel(daysUntilHatch)} 
                    label={daysUntilHatch <= 0 ? 'Hatch Day!' : 'Tomorrow!'}
                    pulse
                  />
                )}
              </CardTitle>
              <CardDescription className="flex items-center gap-2">
                <Thermometer className="h-3 w-3" />
                {batch.incubator?.name || 'Unknown Incubator'}
              </CardDescription>
            </div>
            <div className="flex gap-1">
              {isCancelled && (
                <Badge variant="destructive">Cancelled</Badge>
              )}
              <Badge variant={batch.status === 'completed' ? 'default' : 'secondary'}>
                {statusLabels[batch.status] || batch.status}
              </Badge>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {isActive && (
            <ProgressTimeline
              currentDay={currentDay}
              totalDays={batch.incubation_period_days}
              milestones={milestones}
            />
          )}

          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="bg-muted/50 rounded-lg p-2">
              <p className="text-2xl font-bold font-heading">{batch.total_eggs_set}</p>
              <p className="text-[10px] uppercase text-muted-foreground">Eggs Set</p>
            </div>
            <div className="bg-muted/50 rounded-lg p-2">
              <p className="text-2xl font-bold font-heading">
                {isActive ? `Day ${Math.max(1, currentDay)}` : batch.total_hatched || 0}
              </p>
              <p className="text-[10px] uppercase text-muted-foreground">
                {isActive ? `of ${batch.incubation_period_days}` : 'Hatched'}
              </p>
            </div>
            <div className="bg-muted/50 rounded-lg p-2">
              {isActive ? (
                <>
                  <p className="text-2xl font-bold font-heading">{Math.max(0, daysUntilHatch)}</p>
                  <p className="text-[10px] uppercase text-muted-foreground">Days Left</p>
                </>
              ) : (
                <HatchRateMeter rate={hatchRate} size="sm" />
              )}
            </div>
          </div>

          {isActive && daysUntilHatch <= 5 && daysUntilHatch > 0 && (
            <div className="bg-farm-gold/10 rounded-lg p-3 flex items-center justify-center">
              <CountdownTimer targetDate={hatchDate} />
            </div>
          )}

          <div className="flex gap-2 pt-2 flex-wrap">
            {isActive ? (
              <>
                <Button variant="outline" size="sm" className="flex-1" onClick={() => setCandlingBatch(batch)}>
                  Log Candling
                </Button>
                <Button size="sm" className="flex-1 gap-1" onClick={() => openBatchDetails(batch)}>
                  View Details
                  <ArrowRight className="h-3 w-3" />
                </Button>
                {(daysUntilHatch <= 0 || currentDay > batch.incubation_period_days || batch.status === 'hatched') && (
                  <>
                    <Button
                      size="sm"
                      variant="outline"
                      className="w-full gap-1"
                      onClick={() => navigate(`/hatch-check/${batch.id}`)}
                    >
                      <Baby className="h-4 w-4" />
                      Record Hatch
                    </Button>
                    <Button 
                      size="sm" 
                      variant="destructive"
                      className="w-full gap-1"
                      onClick={() => {
                        setEndBatch(batch);
                        setEndBatchHatchedCount(String(batch.total_hatched || ''));
                      }}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      End Batch
                    </Button>
                  </>
                )}
              </>
            ) : (
              <Button variant="outline" size="sm" className="flex-1" onClick={() => openBatchDetails(batch)}>
                <CheckCircle2 className="h-4 w-4 mr-2" />
                View Summary
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    );
  };

  return (
    <AppLayout>
      <div className="space-y-6 animate-fade-in">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-heading font-bold text-foreground flex items-center gap-3">
              <FlameKindling className="h-8 w-8 text-farm-terracotta" />
              Incubation Batches
            </h1>
            <p className="text-muted-foreground">
              Track eggs from set to hatch
            </p>
          </div>
          <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) resetForm(); }}>
            <DialogTrigger asChild>
              <Button className="gap-2" disabled={incubators.length === 0}>
                <Plus className="h-4 w-4" />
                Start New Batch
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Start New Incubation Batch</DialogTitle>
              </DialogHeader>
              
              {/* Creation Mode Toggle */}
              <div className="flex gap-2 p-1 bg-muted rounded-lg">
                <Button
                  type="button"
                  variant={creationMode === 'manual' ? 'default' : 'ghost'}
                  size="sm"
                  className="flex-1"
                  onClick={() => setCreationMode('manual')}
                >
                  <Egg className="h-4 w-4 mr-2" />
                  Manual Entry
                </Button>
                <Button
                  type="button"
                  variant={creationMode === 'select' ? 'default' : 'ghost'}
                  size="sm"
                  className="flex-1"
                  onClick={() => setCreationMode('select')}
                >
                  <Package className="h-4 w-4 mr-2" />
                  Select from Cartons
                </Button>
              </div>

              <form onSubmit={handleFormSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="batch_name">Batch Name *</Label>
                  <Input
                    id="batch_name"
                    value={formData.batch_name}
                    onChange={(e) => setFormData(prev => ({ ...prev, batch_name: e.target.value }))}
                    placeholder="e.g., Spring 2024 Batch 1"
                    required
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="incubator">Incubator *</Label>
                    <Select
                      value={formData.incubator_id}
                      onValueChange={(v) => setFormData(prev => ({ ...prev, incubator_id: v }))}
                      required
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select incubator" />
                      </SelectTrigger>
                      <SelectContent>
                        {incubators.map(inc => (
                          <SelectItem key={inc.id} value={inc.id}>
                            {inc.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="species">Species</Label>
                    <Select
                      value={formData.species_group}
                      onValueChange={(v) => {
                        const days = v === 'chicken' ? '21' : v === 'duck' ? '28' : v === 'turkey' ? '28' : v === 'quail' ? '17' : '21';
                        setFormData(prev => ({ ...prev, species_group: v, incubation_period_days: days }));
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="chicken">Chicken (21 days)</SelectItem>
                        <SelectItem value="duck">Duck (28 days)</SelectItem>
                        <SelectItem value="turkey">Turkey (28 days)</SelectItem>
                        <SelectItem value="quail">Quail (17 days)</SelectItem>
                        <SelectItem value="goose">Goose (30 days)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Egg Selection Mode */}
                {creationMode === 'select' ? (
                  <div className="space-y-4">
                    <Label>Select Eggs from Cartons</Label>
                    <EggSelector 
                      selectedEggs={selectedEggs}
                      onSelectionChange={setSelectedEggs}
                    />
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="eggs">Number of Eggs *</Label>
                      <Input
                        id="eggs"
                        type="number"
                        value={formData.total_eggs_set}
                        onChange={(e) => setFormData(prev => ({ ...prev, total_eggs_set: e.target.value }))}
                        placeholder="e.g., 24"
                        required={creationMode === 'manual'}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="start_date">Start Date</Label>
                      <Input
                        id="start_date"
                        type="date"
                        value={formData.start_date}
                        onChange={(e) => setFormData(prev => ({ ...prev, start_date: e.target.value }))}
                      />
                    </div>
                  </div>
                )}

                {creationMode === 'select' && (
                  <div className="space-y-2">
                    <Label htmlFor="start_date_select">Start Date</Label>
                    <Input
                      id="start_date_select"
                      type="date"
                      value={formData.start_date}
                      onChange={(e) => setFormData(prev => ({ ...prev, start_date: e.target.value }))}
                    />
                  </div>
                )}

                {/* Parent Bird Selectors */}
                <ParentSelectors />

                <div className="space-y-2">
                  <Label htmlFor="notes">Notes</Label>
                  <Textarea
                    id="notes"
                    value={formData.notes}
                    onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
                    placeholder="Source, breed mix, special conditions..."
                  />
                </div>
                <Button 
                  type="submit" 
                  className="w-full"
                  disabled={
                    (creationMode === 'select' && selectedEggs.length === 0)
                  }
                >
                  <Egg className="h-4 w-4 mr-2" />
                  Start Incubation
                  {creationMode === 'select' && selectedEggs.length > 0 && (
                    <Badge variant="secondary" className="ml-2">
                      {selectedEggs.length} eggs
                    </Badge>
                  )}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {/* Confirmation AlertDialog */}
        <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Start Incubation?</AlertDialogTitle>
              <AlertDialogDescription asChild>
                <div className="space-y-2">
                  <p>Please confirm the following batch details:</p>
                  <ul className="list-disc pl-5 space-y-1 text-sm">
                    <li><strong>Batch:</strong> {formData.batch_name}</li>
                    <li><strong>Incubator:</strong> {getIncubatorName()}</li>
                    <li><strong>Eggs:</strong> {getEggCount()}</li>
                    <li><strong>Start Date:</strong> {formData.start_date}</li>
                    <li><strong>Duration:</strong> {formData.incubation_period_days} days</li>
                  </ul>
                  <p className="text-xs text-muted-foreground pt-1">This action cannot be easily undone. Selected eggs will be moved to the incubator.</p>
                </div>
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Go Back</AlertDialogCancel>
              <AlertDialogAction onClick={handleConfirmedSubmit}>Confirm & Start</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Batch Detail Dialog */}
        <Dialog open={!!detailBatch} onOpenChange={(open) => { if (!open) setDetailBatch(null); }}>
          <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{detailBatch?.batch_name} — Details</DialogTitle>
            </DialogHeader>
            {detailLoading ? (
              <div className="py-8 text-center animate-pulse">Loading eggs...</div>
            ) : (
              <div className="space-y-4">
                {/* Core Info Grid */}
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div><span className="text-muted-foreground">Status:</span> <Badge variant="secondary" className="ml-1">{statusLabels[detailBatch?.status || ''] || detailBatch?.status}</Badge></div>
                  <div><span className="text-muted-foreground">Eggs:</span> {detailBatch?.total_eggs_set}</div>
                  <div><span className="text-muted-foreground">Incubator:</span> {detailBatch?.incubator?.name || 'Unknown'}</div>
                  <div><span className="text-muted-foreground">Species:</span> {detailBatch?.species_group || '—'}</div>
                  <div><span className="text-muted-foreground">Start:</span> {detailBatch?.start_date}</div>
                  <div><span className="text-muted-foreground">Hatch:</span> {detailBatch?.expected_hatch_date}</div>
                </div>

                {/* Progress bar for active batches */}
                {detailBatch && !['completed', 'failed'].includes(detailBatch.status) && (() => {
                  const startDate = new Date(detailBatch.start_date);
                  const hatchDate = new Date(detailBatch.expected_hatch_date);
                  const today = new Date();
                  const totalDays = detailBatch.incubation_period_days;
                  const currentDay = Math.max(1, differenceInDays(today, startDate) + 1);
                  const daysLeft = Math.max(0, differenceInDays(hatchDate, today));
                  const pct = Math.min(100, Math.round((currentDay / totalDays) * 100));
                  return (
                    <div className="space-y-1">
                      <div className="flex justify-between text-xs text-muted-foreground">
                        <span>Day {currentDay} of {totalDays}</span>
                        <span>{daysLeft} days remaining</span>
                      </div>
                      <Progress value={pct} className="h-2" />
                    </div>
                  );
                })()}

                {/* Breed & Lineage from first batch egg */}
                {detailEggs.length > 0 && (() => {
                  const firstEgg = detailEggs[0];
                  const breedId = firstEgg?.farm_breed_id;
                  const breed = breedId ? farmBreeds.find(b => b.id === breedId) : null;
                  const sire = firstEgg?.sire;
                  const dam = firstEgg?.dam;
                  const hasPedigree = breed || sire || dam;
                  if (!hasPedigree) return null;
                  return (
                    <div className="bg-muted/50 rounded-lg p-3 space-y-1 text-sm">
                      <p className="font-medium flex items-center gap-1"><User className="h-3 w-3" /> Lineage</p>
                      {breed && <p><span className="text-muted-foreground">Breed:</span> {getBreedDisplayName(breed)}</p>}
                      {sire && <p><span className="text-muted-foreground">Sire:</span> {sire.display_name || sire.leg_band_id || 'Unknown'}</p>}
                      {dam && <p><span className="text-muted-foreground">Dam:</span> {dam.display_name || dam.leg_band_id || 'Unknown'}</p>}
                    </div>
                  );
                })()}

                {/* Notes */}
                {detailBatch?.notes && (
                  <div className="bg-muted/50 rounded-lg p-3 text-sm">
                    <p className="font-medium flex items-center gap-1 mb-1"><Info className="h-3 w-3" /> Notes</p>
                    <p className="text-muted-foreground whitespace-pre-wrap">{detailBatch.notes}</p>
                  </div>
                )}

                {/* Candling Summary */}
                {detailEggs.length > 0 && (() => {
                  const counts: Record<string, number> = {};
                  detailEggs.forEach((be: any) => {
                    const s = be.candling_status || 'set';
                    counts[s] = (counts[s] || 0) + 1;
                  });
                  return (
                    <div className="space-y-1">
                      <p className="text-sm font-medium">Candling Summary</p>
                      <div className="flex flex-wrap gap-2">
                        {Object.entries(counts).map(([status, count]) => (
                          <Badge key={status} variant={status === 'viable' ? 'default' : status === 'infertile' ? 'destructive' : 'outline'}>
                            {status}: {count}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  );
                })()}

                {/* Egg list */}
                {detailEggs.length > 0 && (
                  <div>
                    <p className="text-sm font-medium mb-2">Eggs in Batch ({detailEggs.length})</p>
                    <div className="space-y-1 max-h-48 overflow-y-auto">
                      {detailEggs.map((be: any) => (
                        <div key={be.id} className="flex items-center gap-2 text-xs p-2 bg-muted/50 rounded">
                          <span className="font-medium">{be.egg?.shell_color || 'Unknown'}</span>
                          {be.dam && <span className="text-muted-foreground">Dam: {be.dam.display_name || be.dam.leg_band_id}</span>}
                          {be.sire && <span className="text-muted-foreground">Sire: {be.sire.display_name || be.sire.leg_band_id}</span>}
                          <Badge variant="outline" className="ml-auto text-[10px]">{be.candling_status}</Badge>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {detailEggs.length === 0 && (
                  <div className="text-center py-4 text-sm text-muted-foreground">
                    No eggs recorded for this batch. This may be due to a previous save error.
                  </div>
                )}

                {/* Cancel Batch button — only for active batches */}
                {detailBatch && !['completed', 'failed'].includes(detailBatch.status) && (
                  <Button
                    variant="destructive"
                    className="w-full gap-2"
                    onClick={() => setCancelBatch(detailBatch)}
                  >
                    <XCircle className="h-4 w-4" />
                    Cancel Batch
                  </Button>
                )}
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Cancel Batch Confirmation */}
        <AlertDialog open={!!cancelBatch} onOpenChange={(open) => { if (!open) setCancelBatch(null); }}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Cancel this batch?</AlertDialogTitle>
              <AlertDialogDescription>
                All {cancelBatch?.total_eggs_set} eggs will be returned to their cartons and this batch will be marked as cancelled. This cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={cancelling}>Keep Batch</AlertDialogCancel>
              <AlertDialogAction onClick={handleCancelBatch} disabled={cancelling} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                {cancelling ? 'Cancelling...' : 'Cancel Batch & Return Eggs'}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* End Batch Dialog */}
        <AlertDialog open={!!endBatch} onOpenChange={(open) => { if (!open) { setEndBatch(null); setEndBatchHatchedCount(''); } }}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle className="text-destructive">⚠️ End Batch: {endBatch?.batch_name}</AlertDialogTitle>
              <AlertDialogDescription asChild>
                <div className="space-y-3">
                  <div className="flex items-start gap-2 p-3 rounded-lg bg-destructive/10 border border-destructive/30 text-destructive text-sm">
                    <Info className="h-4 w-4 mt-0.5 shrink-0" />
                    <span>This action is <strong>permanent</strong>. Ending the batch will mark it as completed, dismiss all remaining duties, and trigger an incubator sanitization task. This cannot be undone.</span>
                  </div>
                  <p className="text-sm text-muted-foreground">Complete this batch and free the incubator for the next hatch.</p>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div className="bg-muted/50 rounded-lg p-3 text-center">
                      <p className="text-2xl font-bold font-heading">{endBatch?.total_eggs_set}</p>
                      <p className="text-xs text-muted-foreground">Eggs Set</p>
                    </div>
                    <div className="bg-muted/50 rounded-lg p-3 text-center">
                      <p className="text-2xl font-bold font-heading">
                        {endBatch?.total_hatched || endBatchHatchedCount || 0}
                      </p>
                      <p className="text-xs text-muted-foreground">Hatched</p>
                    </div>
                  </div>
                  {(!endBatch?.total_hatched || endBatch.total_hatched === 0) && (
                    <div className="space-y-2">
                      <div className="flex items-start gap-2 p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-400 text-xs">
                        <Info className="h-4 w-4 mt-0.5 shrink-0" />
                        <span>No chicks have been recorded in brooder yet. Use <strong>"Record Hatch"</strong> first to stage chicks into brooders so they appear in the nursery.</span>
                      </div>
                      <Label htmlFor="hatched_count">How many chicks hatched?</Label>
                      <Input
                        id="hatched_count"
                        type="number"
                        min="0"
                        max={endBatch?.total_eggs_set}
                        value={endBatchHatchedCount}
                        onChange={(e) => setEndBatchHatchedCount(e.target.value)}
                        placeholder="Enter hatched count"
                      />
                    </div>
                  )}
                  {(endBatch?.total_hatched || parseInt(endBatchHatchedCount) > 0) && endBatch?.total_eggs_set && (
                    <div className="text-center">
                      <p className="text-sm text-muted-foreground">Hatch Rate</p>
                      <p className="text-xl font-bold text-farm-green">
                        {Math.round(((endBatch.total_hatched || parseInt(endBatchHatchedCount) || 0) / endBatch.total_eggs_set) * 100)}%
                      </p>
                    </div>
                  )}
                </div>
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={endBatchEnding}>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={handleEndBatch} disabled={endBatchEnding} className="bg-destructive hover:bg-destructive/90 text-destructive-foreground">
                {endBatchEnding ? 'Ending...' : 'End Batch Permanently'}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* No incubators warning */}
        {incubators.length === 0 && !loading && (
          <Card className="border-status-warning/30 bg-status-warning/5">
            <CardContent className="flex items-center gap-4 py-4">
              <Thermometer className="h-8 w-8 text-status-warning" />
              <div className="flex-1">
                <p className="font-medium">No incubators available</p>
                <p className="text-sm text-muted-foreground">
                  Add an incubator first before starting a batch
                </p>
              </div>
              <Button asChild variant="outline">
                <Link to="/incubators">Add Incubator</Link>
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Tabs */}
        <Tabs defaultValue="active" className="space-y-4">
          <TabsList>
            <TabsTrigger value="active" className="gap-2">
              Active
              {activeBatches.length > 0 && (
                <Badge variant="secondary" className="h-5 px-1.5">
                  {activeBatches.length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="completed">Completed</TabsTrigger>
          </TabsList>

          <TabsContent value="active" className="space-y-4">
            {loading ? (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {[1, 2].map(i => (
                  <Card key={i} className="animate-pulse">
                    <CardHeader>
                      <div className="h-6 bg-muted rounded w-1/2" />
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-3">
                        <div className="h-3 bg-muted rounded" />
                        <div className="h-16 bg-muted rounded" />
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : activeBatches.length === 0 ? (
              <Card className="text-center py-12">
                <CardContent>
                  <FlameKindling className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                  <h3 className="text-lg font-heading font-semibold mb-2">No Active Batches</h3>
                  <p className="text-muted-foreground mb-4">
                    Start a new batch to begin incubating eggs
                  </p>
                  {incubators.length > 0 && (
                    <Button onClick={() => setDialogOpen(true)}>
                      <Plus className="h-4 w-4 mr-2" />
                      Start New Batch
                    </Button>
                  )}
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {activeBatches.map(batch => (
                  <BatchCard key={batch.id} batch={batch} />
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="completed" className="space-y-4">
            {completedBatches.length === 0 ? (
              <Card className="text-center py-12">
                <CardContent>
                  <CheckCircle2 className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                  <h3 className="text-lg font-heading font-semibold mb-2">No Completed Batches</h3>
                  <p className="text-muted-foreground">
                    Completed batches will appear here
                  </p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {completedBatches.map(batch => (
                  <BatchCard key={batch.id} batch={batch} />
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>
      {/* Candling Dialog */}
      {candlingBatch && currentFarm && (
        <CandlingDialog
          open={!!candlingBatch}
          onOpenChange={(open) => { if (!open) setCandlingBatch(null); }}
          batchId={candlingBatch.id}
          batchName={candlingBatch.batch_name}
          farmId={currentFarm.id}
          onComplete={() => {
            fetchData();
            if (detailBatch?.id === candlingBatch.id) {
              openBatchDetails(candlingBatch);
            }
          }}
        />
      )}
    </AppLayout>
  );
}
