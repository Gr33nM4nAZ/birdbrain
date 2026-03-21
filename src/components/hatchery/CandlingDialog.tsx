import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { useOfflineSync } from '@/hooks/useOfflineSync';
import { supabase } from '@/integrations/supabase/client';
import { Egg, CheckCircle2 } from 'lucide-react';
import { OfflineIndicator } from '@/components/OfflineIndicator';

interface BatchEgg {
  id: string;
  candling_status: string;
  notes: string | null;
  egg?: { shell_color: string } | null;
  dam?: { display_name: string | null; leg_band_id: string | null } | null;
  sire?: { display_name: string | null; leg_band_id: string | null } | null;
}

const CANDLING_STATUSES = [
  { value: 'set', label: 'Set', color: 'outline' },
  { value: 'viable', label: 'Viable', color: 'default' },
  { value: 'infertile', label: 'Infertile', color: 'destructive' },
  { value: 'early_quit', label: 'Early Quit', color: 'destructive' },
  { value: 'blood_ring', label: 'Blood Ring', color: 'destructive' },
] as const;

interface CandlingDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  batchId: string;
  batchName: string;
  farmId: string;
  onComplete?: () => void;
}

const CACHE_PREFIX = 'birdbrain-candling-cache-';

function cacheEggs(batchId: string, eggs: BatchEgg[]) {
  try {
    localStorage.setItem(`${CACHE_PREFIX}${batchId}`, JSON.stringify(eggs));
  } catch { /* quota exceeded is fine */ }
}

function getCachedEggs(batchId: string): BatchEgg[] | null {
  try {
    const raw = localStorage.getItem(`${CACHE_PREFIX}${batchId}`);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

export function CandlingDialog({ open, onOpenChange, batchId, batchName, farmId, onComplete }: CandlingDialogProps) {
  const { toast } = useToast();
  const { isOnline, pendingCount, isSyncing, storeOfflineCandling, syncAll } = useOfflineSync();

  const [eggs, setEggs] = useState<BatchEgg[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [changes, setChanges] = useState<Record<string, { candling_status?: string; notes?: string }>>({});

  useEffect(() => {
    if (open && batchId) fetchEggs();
  }, [open, batchId]);

  const fetchEggs = async () => {
    setLoading(true);

    // Try network first, fall back to cache
    const { data, error } = await supabase
      .from('incubation_batch_eggs')
      .select(`
        id, candling_status, notes,
        egg:egg_id(shell_color),
        dam:dam_bird_id(display_name, leg_band_id),
        sire:sire_bird_id(display_name, leg_band_id)
      `)
      .eq('batch_id', batchId)
      .order('created_at');

    if (error || !data) {
      // Offline or error — use cache
      const cached = getCachedEggs(batchId);
      if (cached) {
        setEggs(cached);
        toast({ title: 'Loaded from cache', description: 'Showing last-known egg data (offline)' });
      } else {
        toast({ title: 'Error loading eggs', variant: 'destructive', description: 'No cached data available' });
        setEggs([]);
      }
    } else {
      setEggs((data as any) || []);
      cacheEggs(batchId, (data as any) || []);
    }
    setChanges({});
    setLoading(false);
  };

  const updateEggStatus = (eggId: string, status: string) => {
    setChanges(prev => ({ ...prev, [eggId]: { ...prev[eggId], candling_status: status } }));
  };

  const updateEggNotes = (eggId: string, notes: string) => {
    setChanges(prev => ({ ...prev, [eggId]: { ...prev[eggId], notes } }));
  };

  const applyBulk = (status: string) => {
    const bulk: Record<string, { candling_status: string }> = {};
    eggs.forEach(egg => {
      const current = changes[egg.id]?.candling_status || egg.candling_status;
      if (current === 'set') {
        bulk[egg.id] = { ...changes[egg.id], candling_status: status };
      }
    });
    setChanges(prev => ({ ...prev, ...bulk }));
  };

  const handleSave = async () => {
    const entries = Object.entries(changes);
    if (entries.length === 0) {
      toast({ title: 'No changes to save' });
      return;
    }

    // Offline path: store in IndexedDB
    if (!isOnline) {
      await storeOfflineCandling(changes);
      // Optimistically update local egg state so UI reflects changes
      setEggs(prev => prev.map(egg => {
        const update = changes[egg.id];
        if (!update) return egg;
        return {
          ...egg,
          candling_status: update.candling_status || egg.candling_status,
          notes: update.notes !== undefined ? update.notes : egg.notes,
        };
      }));
      // Update cache with the optimistic state
      const updatedEggs = eggs.map(egg => {
        const update = changes[egg.id];
        if (!update) return egg;
        return {
          ...egg,
          candling_status: update.candling_status || egg.candling_status,
          notes: update.notes !== undefined ? update.notes : egg.notes,
        };
      });
      cacheEggs(batchId, updatedEggs);
      setChanges({});
      toast({ title: '📴 Candling saved offline', description: 'Will sync when back online' });
      onOpenChange(false);
      return;
    }

    // Online path
    setSaving(true);
    let errorCount = 0;

    for (const [eggId, update] of entries) {
      const { error } = await supabase
        .from('incubation_batch_eggs')
        .update(update)
        .eq('id', eggId);
      if (error) errorCount++;
    }

    setSaving(false);

    if (errorCount > 0) {
      toast({ title: `${errorCount} egg(s) failed to update`, variant: 'destructive' });
    } else {
      toast({ title: `Candling logged for ${entries.length} egg(s)` });

      // Check if all eggs are now non-viable → auto-end the batch
      const finalEggs = eggs.map(egg => {
        const update = changes[egg.id];
        return update?.candling_status || egg.candling_status;
      });
      const NON_VIABLE = ['infertile', 'early_quit', 'blood_ring'];
      const allRemoved = finalEggs.length > 0 && finalEggs.every(s => NON_VIABLE.includes(s));
      
      if (allRemoved) {
        // Auto-complete the batch since no viable eggs remain
        await supabase.from('incubation_batches').update({
          status: 'completed',
          total_hatched: 0,
        }).eq('id', batchId);
        
        toast({ title: '🛑 Batch auto-ended', description: 'All eggs were marked non-viable. Batch has been completed.' });
      }

      onComplete?.();
      onOpenChange(false);
    }
  };

  const getDisplayStatus = (egg: BatchEgg) => changes[egg.id]?.candling_status || egg.candling_status;
  const changedCount = Object.keys(changes).length;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center justify-between gap-2">
            <DialogTitle className="flex items-center gap-2">
              <Egg className="h-5 w-5 text-farm-gold" />
              Log Candling — {batchName}
            </DialogTitle>
            <OfflineIndicator
              isOnline={isOnline}
              pendingCount={pendingCount}
              isSyncing={isSyncing}
              onSync={syncAll}
              compact
            />
          </div>
        </DialogHeader>

        {loading ? (
          <div className="py-8 text-center animate-pulse">Loading eggs...</div>
        ) : eggs.length === 0 ? (
          <p className="text-center text-muted-foreground py-4">No eggs found in this batch.</p>
        ) : (
          <div className="space-y-4">
            {/* Bulk action */}
            <div className="flex items-center gap-2 p-3 bg-muted/50 rounded-lg">
              <span className="text-sm font-medium whitespace-nowrap">Mark all "set" as:</span>
              <div className="flex gap-1 flex-wrap">
                {CANDLING_STATUSES.filter(s => s.value !== 'set').map(s => (
                  <Button key={s.value} variant="outline" size="sm" className="text-xs h-7" onClick={() => applyBulk(s.value)}>
                    {s.label}
                  </Button>
                ))}
              </div>
            </div>

            {/* Per-egg list */}
            <div className="space-y-2 max-h-[50vh] overflow-y-auto">
              {eggs.map((egg, idx) => {
                const status = getDisplayStatus(egg);
                const isChanged = !!changes[egg.id];
                const damLabel = egg.dam?.display_name || egg.dam?.leg_band_id;

                return (
                  <div
                    key={egg.id}
                    className={`p-3 rounded-lg border space-y-2 ${isChanged ? 'border-farm-gold/50 bg-farm-gold/5' : 'border-border'}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-sm">
                        <span className="font-medium">Egg {idx + 1}</span>
                        {egg.egg?.shell_color && (
                          <Badge variant="outline" className="text-[10px]">{egg.egg.shell_color}</Badge>
                        )}
                        {damLabel && <span className="text-muted-foreground text-xs">Dam: {damLabel}</span>}
                      </div>
                      <Select value={status} onValueChange={(v) => updateEggStatus(egg.id, v)}>
                        <SelectTrigger className="w-[130px] h-8 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {CANDLING_STATUSES.map(s => (
                            <SelectItem key={s.value} value={s.value} className="text-xs">{s.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    {(status === 'infertile' || status === 'early_quit' || status === 'blood_ring') && (
                      <Textarea
                        placeholder="Optional notes..."
                        className="text-xs min-h-[40px]"
                        value={changes[egg.id]?.notes ?? egg.notes ?? ''}
                        onChange={(e) => updateEggNotes(egg.id, e.target.value)}
                      />
                    )}
                  </div>
                );
              })}
            </div>

            {/* Save */}
            <div className="flex items-center justify-between pt-2">
              <span className="text-xs text-muted-foreground">
                {changedCount} egg(s) modified{!isOnline ? ' · offline' : ''}
              </span>
              <Button onClick={handleSave} disabled={saving || changedCount === 0} className="gap-2">
                <CheckCircle2 className="h-4 w-4" />
                {saving ? 'Saving...' : !isOnline ? 'Save Offline' : 'Save Candling'}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
