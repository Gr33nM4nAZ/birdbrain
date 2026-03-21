import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useFarm } from '@/hooks/useFarm';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import { AppLayout } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  ArrowLeft, Baby, Loader2, CheckCircle2, Trash2, Plus, CalendarIcon
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { cn } from '@/lib/utils';
import { useOfflineSync, PendingChickGroup } from '@/hooks/useOfflineSync';
import { OfflineIndicator } from '@/components/OfflineIndicator';
import { format } from 'date-fns';

interface DutyDetail {
  id: string;
  duty_id: string;
  scheduled_for_date: string;
  status: string;
  notes: string | null;
  started_at: string | null;
  related_incubator_id?: string | null;
  related_batch_id?: string | null;
  farm_id: string;
  farm_duty: {
    custom_name: string | null;
    description: string | null;
    point_value: number | null;
    global_duty_template: {
      template_name: string;
    } | null;
  };
}

interface HatchCheckModeProps {
  duty?: DutyDetail;
  batchId?: string;
  onComplete: () => void;
}

interface Brooder {
  id: string;
  name: string;
  capacity_chicks: number;
  is_occupied: boolean;
}

interface StagedChick {
  id: string;
  sex: 'male' | 'female' | 'unknown';
}

interface StagedGroup {
  brooderId: string;
  brooder: Brooder;
  chicks: StagedChick[];
}

export function HatchCheckMode({ duty, batchId: directBatchId, onComplete }: HatchCheckModeProps) {
  const { currentFarm } = useFarm();
  const { user } = useAuth();
  const { toast } = useToast();
  const { isOnline, pendingCount, isSyncing, storeOfflineChicks, syncAll } = useOfflineSync();

  const [brooders, setBrooders] = useState<Brooder[]>([]);
  const [activeBrooder, setActiveBrooder] = useState<Brooder | null>(null);
  const [stagedGroups, setStagedGroups] = useState<StagedGroup[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [manualCount, setManualCount] = useState('');
  const [hatchDate, setHatchDate] = useState<Date>(new Date());
  const [manualSex, setManualSex] = useState<'unknown' | 'male' | 'female'>('unknown');

  // Batch info
  const [batchInfo, setBatchInfo] = useState<{ id: string; batch_name: string; egg_count: number; farm_breed_id: string } | null>(null);

  const resolvedBatchId = duty?.related_batch_id || directBatchId || null;

  // Fetch brooders and batch info
  useEffect(() => {
    if (!currentFarm) return;
    const fetchData = async () => {
      const [brooderRes, batchRes] = await Promise.all([
        supabase.from('brooders').select('id, name, capacity_chicks, is_occupied')
          .eq('farm_id', currentFarm.id).eq('is_active', true),
        resolvedBatchId
          ? supabase.from('incubation_batches').select('id, batch_name, egg_count, farm_breed_id')
              .eq('id', resolvedBatchId).single()
          : Promise.resolve({ data: null }),
      ]);
      const b = (brooderRes.data || []) as Brooder[];
      setBrooders(b);
      if (b.length > 0 && !activeBrooder) setActiveBrooder(b[0]);
      if (batchRes.data) setBatchInfo(batchRes.data as any);
    };
    fetchData();
  }, [currentFarm, resolvedBatchId]);

  // Auto-start duty (only when launched from a duty)
  useEffect(() => {
    if (duty && duty.status === 'pending') {
      supabase.from('duty_instances').update({ status: 'in_progress', started_at: new Date().toISOString() }).eq('id', duty.id);
    }
  }, [duty?.id, duty?.status]);

  const totalStagedChicks = stagedGroups.reduce((sum, g) => sum + g.chicks.length, 0);

  const stageChicks = useCallback((count: number, sex: 'male' | 'female' | 'unknown' = 'unknown') => {
    if (!activeBrooder) {
      toast({ variant: 'destructive', title: 'No brooder selected' });
      return;
    }
    const existing = stagedGroups.find(g => g.brooderId === activeBrooder.id);
    const newChicks: StagedChick[] = Array.from({ length: count }, () => ({
      id: crypto.randomUUID(),
      sex,
    }));

    if (existing) {
      setStagedGroups(prev => prev.map(g =>
        g.brooderId === activeBrooder.id
          ? { ...g, chicks: [...g.chicks, ...newChicks] }
          : g
      ));
    } else {
      setStagedGroups(prev => [...prev, { brooderId: activeBrooder.id, brooder: activeBrooder, chicks: newChicks }]);
    }
  }, [activeBrooder, stagedGroups, toast]);

  const clearStaged = useCallback(() => {
    setStagedGroups([]);
  }, []);

  const confirmAndSave = useCallback(async () => {
    if (!currentFarm || !user || stagedGroups.length === 0) return;
    setIsSaving(true);

    try {
      // Offline path: store in IndexedDB
      if (!isOnline) {
        const offlineGroups: PendingChickGroup[] = stagedGroups.map(group => ({
          localId: `${Date.now()}-chicks-${group.brooderId}-${Math.random().toString(36).substr(2, 5)}`,
          brooderId: group.brooderId,
          brooder: { name: group.brooder.name, capacity_chicks: group.brooder.capacity_chicks },
          farmId: currentFarm.id,
          userId: user.id,
          farmBreedId: batchInfo?.farm_breed_id || null,
          incubationBatchId: batchInfo?.id || null,
          chicks: group.chicks.map(c => ({ sex: c.sex })),
          createdAt: new Date().toISOString(),
          syncStatus: 'pending' as const,
          retryCount: 0,
        }));
        await storeOfflineChicks(offlineGroups);

        setStagedGroups([]);
        confetti({ particleCount: 80, spread: 60, origin: { y: 0.6 }, colors: ['#4a7c59', '#d4a574', '#f4d03f'] });
        toast({ title: `📴 ${totalStagedChicks} chicks saved offline`, description: 'Will sync when back online' });
        setTimeout(() => onComplete(), 1500);
        return;
      }

      // Online path
      const hatchDateStr = format(hatchDate, 'yyyy-MM-dd');
      
      for (const group of stagedGroups) {
        const { data: batch, error: batchErr } = await supabase
          .from('brooder_batches')
          .insert({
            brooder_id: group.brooderId,
            farm_id: currentFarm.id,
            created_by_user_id: user.id,
            start_date: hatchDateStr,
            total_chicks_in: group.chicks.length,
            status: 'active',
            incubation_batch_id: batchInfo?.id || null,
          })
          .select()
          .single();

        if (batchErr) throw batchErr;

        const chickRecords = group.chicks.map(c => ({
          brooder_batch_id: batch.id,
          farm_id: currentFarm.id,
          farm_breed_id: batchInfo?.farm_breed_id || null,
          hatch_date: hatchDateStr,
          sex: c.sex,
          status: 'healthy',
        }));

        const { error: chickErr } = await supabase.from('brooder_chicks').insert(chickRecords);
        if (chickErr) throw chickErr;

        await supabase.from('brooders').update({ is_occupied: true }).eq('id', group.brooderId);
      }

      // Update incubation batch with hatch results
      if (batchInfo?.id) {
        // Auto-complete if all eggs are accounted for
        const newStatus = totalStagedChicks >= batchInfo.egg_count ? 'completed' : 'hatched';
        await supabase.from('incubation_batches').update({
          total_hatched: totalStagedChicks,
          status: newStatus,
        }).eq('id', batchInfo.id);
        
        if (newStatus === 'completed') {
          toast({ title: '✅ Batch auto-completed', description: 'All eggs accounted for — batch ended automatically.' });
        }
      }

      // Auto-update presale inventory with actual hatch count
      if (batchInfo?.id) {
        try {
          const { data: presaleRecord } = await supabase
            .from('presale_inventory')
            .select('id')
            .eq('farm_id', currentFarm.id)
            .like('notes', `%${batchInfo.id}%`)
            .maybeSingle();

          if (presaleRecord) {
            await supabase.from('presale_inventory').update({
              quantity_available: totalStagedChicks,
              notes: `incubation_batch:${batchInfo.id} | Updated with actual hatch count`,
            }).eq('id', presaleRecord.id);
          } else {
            await supabase.from('presale_inventory').insert({
              farm_id: currentFarm.id,
              farm_breed_id: batchInfo.farm_breed_id,
              title: `Chicks from ${batchInfo.batch_name}`,
              description: `${totalStagedChicks} chicks hatched`,
              quantity_available: totalStagedChicks,
              presale_price: 0,
              is_active: false,
              created_by_user_id: user.id,
              notes: `incubation_batch:${batchInfo.id} | Auto-created on hatch`,
            });
          }
        } catch (presaleErr) {
          console.error('Presale update error:', presaleErr);
        }
      }

      setStagedGroups([]);
      confetti({ particleCount: 80, spread: 60, origin: { y: 0.6 }, colors: ['#4a7c59', '#d4a574', '#f4d03f'] });
      toast({ title: `${totalStagedChicks} chicks saved!` });

      setTimeout(() => onComplete(), 1500);
    } catch (err: any) {
      toast({ variant: 'destructive', title: 'Error saving chicks', description: err.message });
    } finally {
      setIsSaving(false);
    }
  }, [currentFarm, user, stagedGroups, batchInfo, totalStagedChicks, isOnline, storeOfflineChicks, toast, onComplete, hatchDate]);

  const name = duty?.farm_duty?.custom_name || duty?.farm_duty?.global_duty_template?.template_name || 'Record Hatch';
  const backLink = duty ? '/duties' : '/incubation-batches';
  const backLabel = duty ? 'Back to Duties' : 'Back to Batches';

  return (
    <AppLayout>
      <div className="space-y-4 animate-fade-in max-w-2xl mx-auto pb-16">
        {/* Header */}
        <Button variant="ghost" asChild className="mb-2">
          <Link to={backLink}><ArrowLeft className="h-4 w-4 mr-2" />{backLabel}</Link>
        </Button>

        <Card className="shadow-warm">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-xl font-heading flex items-center gap-2">
                <Baby className="h-5 w-5 text-primary" />
                {name}
              </CardTitle>
              <OfflineIndicator isOnline={isOnline} pendingCount={pendingCount} isSyncing={isSyncing} onSync={syncAll} compact />
            </div>
          </CardHeader>
          <CardContent>
            {batchInfo && (
              <div className="text-sm text-muted-foreground mb-3">
                Batch: <span className="font-medium text-foreground">{batchInfo.batch_name}</span> · {batchInfo.egg_count} eggs set
              </div>
            )}

            {/* Hatch date picker */}
            <div className="space-y-2 mb-4">
              <Label>Hatch Date</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn("w-full justify-start text-left font-normal", !hatchDate && "text-muted-foreground")}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {format(hatchDate, 'PPP')}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={hatchDate}
                    onSelect={(d) => d && setHatchDate(d)}
                    disabled={(date) => date > new Date()}
                    initialFocus
                    className={cn("p-3 pointer-events-auto")}
                  />
                </PopoverContent>
              </Popover>
            </div>

            {/* Brooder selector */}
            <div className="space-y-2 mb-4">
              <Label>Active Brooder</Label>
              <Select value={activeBrooder?.id || ''} onValueChange={v => setActiveBrooder(brooders.find(b => b.id === v) || null)}>
                <SelectTrigger><SelectValue placeholder="Select brooder" /></SelectTrigger>
                <SelectContent>
                  {brooders.map(b => (
                    <SelectItem key={b.id} value={b.id}>{b.name} ({b.capacity_chicks} cap)</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Manual chick entry */}
            <div className="flex items-end gap-2 mb-4">
              <div className="flex-1">
                <Label>Count</Label>
                <Input type="number" min="1" value={manualCount} onChange={e => setManualCount(e.target.value)} placeholder="# chicks" />
              </div>
              <div>
                <Label>Sex</Label>
                <Select value={manualSex} onValueChange={v => setManualSex(v as any)}>
                  <SelectTrigger className="w-28"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="unknown">Unknown</SelectItem>
                    <SelectItem value="female">Female</SelectItem>
                    <SelectItem value="male">Male</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button onClick={() => { const c = parseInt(manualCount); if (c > 0) { stageChicks(c, manualSex); setManualCount(''); } }}>
                <Plus className="h-4 w-4 mr-1" />Add
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Staged chicks summary */}
        {stagedGroups.length > 0 && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-lg font-heading">
                Staged: {totalStagedChicks} chick{totalStagedChicks !== 1 ? 's' : ''}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {stagedGroups.map(g => (
                <div key={g.brooderId} className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                  <div>
                    <div className="font-medium">{g.brooder.name}</div>
                    <div className="text-xs text-muted-foreground">
                      {g.chicks.filter(c => c.sex === 'female').length}F / {g.chicks.filter(c => c.sex === 'male').length}M / {g.chicks.filter(c => c.sex === 'unknown').length}?
                    </div>
                  </div>
                  <Badge>{g.chicks.length}</Badge>
                </div>
              ))}
              <div className="flex gap-2">
                <Button variant="outline" className="flex-1" onClick={clearStaged}>
                  <Trash2 className="h-4 w-4 mr-1" />Clear
                </Button>
                <Button className="flex-1" onClick={confirmAndSave} disabled={isSaving}>
                  {isSaving ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <CheckCircle2 className="h-4 w-4 mr-1" />}
                  Save Chicks
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </AppLayout>
  );
}
