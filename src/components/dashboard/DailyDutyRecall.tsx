import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useFarm } from '@/hooks/useFarm';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useIsMobile } from '@/hooks/use-mobile';
import { Checkbox } from '@/components/ui/checkbox';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerDescription,
} from '@/components/ui/drawer';
import { CheckCircle2, BellOff, Loader2 } from 'lucide-react';
import { format } from 'date-fns';
import { getFarmToday } from '@/lib/farmDateUtils';

interface PendingDuty {
  id: string;
  dutyName: string;
  timeWindow: string | null;
  scheduledTime: string | null;
}

const STORAGE_KEY_ENABLED = (userId: string) => `birdbrain_duty_recall_enabled_${userId}`;
const STORAGE_KEY_LAST_SHOWN = (userId: string) => `birdbrain_duty_recall_last_shown_${userId}`;

function isEnabledForUser(userId: string): boolean {
  const val = localStorage.getItem(STORAGE_KEY_ENABLED(userId));
  return val === null ? true : val === 'true';
}

function setEnabledForUser(userId: string, enabled: boolean) {
  localStorage.setItem(STORAGE_KEY_ENABLED(userId), String(enabled));
}

function wasShownToday(userId: string, farmTimezone?: string | null): boolean {
  const last = localStorage.getItem(STORAGE_KEY_LAST_SHOWN(userId));
  if (!last) return false;
  return last === getFarmToday(farmTimezone);
}

function markShownToday(userId: string, farmTimezone?: string | null) {
  localStorage.setItem(STORAGE_KEY_LAST_SHOWN(userId), getFarmToday(farmTimezone));
}

export function DailyDutyRecall() {
  const { user } = useAuth();
  const { currentFarm } = useFarm();
  const { toast } = useToast();
  const isMobile = useIsMobile();

  const [open, setOpen] = useState(false);
  const [duties, setDuties] = useState<PendingDuty[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [submitting, setSubmitting] = useState(false);
  const [recallEnabled, setRecallEnabled] = useState(true);

  const fetchAndMaybeShow = useCallback(async () => {
    if (!user?.id || !currentFarm?.id) return;
    if (!isEnabledForUser(user.id)) return;
    if (wasShownToday(user.id, currentFarm?.timezone)) return;

    const today = getFarmToday(currentFarm?.timezone);

    const { data, error } = await supabase
      .from('duty_instances')
      .select('id, scheduled_time, duty_id, farm_duties!inner(custom_name, time_window_start, time_window_end, duty_category)')
      .eq('farm_id', currentFarm.id)
      .eq('scheduled_for_date', today)
      .eq('status', 'pending')
      .order('scheduled_time', { ascending: true });

    if (error || !data || data.length === 0) return;

    const mapped: PendingDuty[] = data.map((d: any) => {
      const fd = d.farm_duties;
      const timeWindow = fd.time_window_start && fd.time_window_end
        ? `${fd.time_window_start} – ${fd.time_window_end}`
        : fd.time_window_start || null;
      return {
        id: d.id,
        dutyName: fd.custom_name || fd.duty_category || 'Duty',
        timeWindow,
        scheduledTime: d.scheduled_time,
      };
    });

    setDuties(mapped);
    setSelectedIds(new Set(mapped.map(d => d.id)));
    setRecallEnabled(true);
    setOpen(true);
    markShownToday(user.id, currentFarm?.timezone);
  }, [user?.id, currentFarm?.id, currentFarm?.timezone]);

  // Show on mount
  useEffect(() => {
    fetchAndMaybeShow();
  }, [fetchAndMaybeShow]);

  // Show on tab wake / visibility change
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        fetchAndMaybeShow();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [fetchAndMaybeShow]);

  const toggleDuty = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleMarkDone = async () => {
    if (!user?.id || selectedIds.size === 0) return;
    setSubmitting(true);

    const now = new Date().toISOString();
    const ids = Array.from(selectedIds);

    const { error } = await supabase
      .from('duty_instances')
      .update({
        status: 'completed',
        completed_at: now,
        completed_by_user_id: user.id,
      })
      .in('id', ids);

    if (error) {
      toast({ variant: 'destructive', title: 'Error', description: 'Failed to complete duties.' });
      setSubmitting(false);
      return;
    }

    // Update streak
    await supabase
      .from('profiles')
      .update({
        duty_streak_current: (await supabase.from('profiles').select('duty_streak_current').eq('id', user.id).single()).data?.duty_streak_current
          ? ((await supabase.from('profiles').select('duty_streak_current').eq('id', user.id).single()).data?.duty_streak_current ?? 0) + 1
          : 1,
        duty_streak_last_date: format(new Date(), 'yyyy-MM-dd'),
      })
      .eq('id', user.id);

    toast({
      title: `✅ ${ids.length} ${ids.length === 1 ? 'duty' : 'duties'} completed!`,
      description: 'Great job keeping up with your farm.',
    });

    setSubmitting(false);
    setOpen(false);
  };

  const handleToggleOff = () => {
    if (!user?.id) return;
    setEnabledForUser(user.id, false);
    setRecallEnabled(false);
    setOpen(false);
    toast({
      title: 'Daily recall turned off',
      description: 'You can re-enable this in Account Settings.',
    });
  };

  const dismiss = () => setOpen(false);

  if (!user?.id || !currentFarm?.id) return null;

  const content = (
    <div className="space-y-4 pb-2">
      {/* Duty checklist */}
      <div className="space-y-2 max-h-[50vh] overflow-y-auto">
        {duties.map((duty) => (
          <label
            key={duty.id}
            className="flex items-center gap-3 p-3 rounded-lg border bg-muted/30 hover:bg-muted/50 cursor-pointer transition-colors"
          >
            <Checkbox
              checked={selectedIds.has(duty.id)}
              onCheckedChange={() => toggleDuty(duty.id)}
            />
            <div className="flex-1 min-w-0">
              <p className="font-medium text-sm text-foreground">{duty.dutyName}</p>
              {duty.timeWindow && (
                <p className="text-xs text-muted-foreground">{duty.timeWindow}</p>
              )}
            </div>
          </label>
        ))}
      </div>

      {/* Action buttons */}
      <div className="flex gap-2">
        <Button
          onClick={handleMarkDone}
          disabled={submitting || selectedIds.size === 0}
          className="flex-1"
        >
          {submitting ? (
            <Loader2 className="h-4 w-4 animate-spin mr-2" />
          ) : (
            <CheckCircle2 className="h-4 w-4 mr-2" />
          )}
          Mark {selectedIds.size} as Done
        </Button>
        <Button variant="outline" onClick={dismiss} disabled={submitting}>
          Skip for Now
        </Button>
      </div>

      {/* Prominent opt-out toggle */}
      <div className="flex items-center justify-between p-3 rounded-lg border-2 border-dashed border-muted-foreground/30 bg-muted/20">
        <div className="flex items-center gap-2">
          <BellOff className="h-4 w-4 text-muted-foreground" />
          <Label htmlFor="recall-toggle" className="text-sm font-medium cursor-pointer">
            Don't ask me about this
          </Label>
        </div>
        <Switch
          id="recall-toggle"
          checked={!recallEnabled}
          onCheckedChange={(checked) => {
            if (checked) handleToggleOff();
          }}
        />
      </div>
    </div>
  );

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle className="font-heading">
              ☀️ Good morning! Did you do these today?
            </DrawerTitle>
            <DrawerDescription>
              {duties.length} pending {duties.length === 1 ? 'duty' : 'duties'} for today
            </DrawerDescription>
          </DrawerHeader>
          <div className="px-4 pb-4">
            {content}
          </div>
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-heading">
            ☀️ Good morning! Did you do these today?
          </DialogTitle>
          <DialogDescription>
            {duties.length} pending {duties.length === 1 ? 'duty' : 'duties'} for today
          </DialogDescription>
        </DialogHeader>
        {content}
      </DialogContent>
    </Dialog>
  );
}
