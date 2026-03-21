import { useEffect, useState } from 'react';
import { useFarm } from '@/hooks/useFarm';
import { useSubscription } from '@/hooks/useSubscription';
import { supabase } from '@/integrations/supabase/client';
import { AppLayout } from '@/components/AppLayout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { useToast } from '@/hooks/use-toast';
import { LockedFeaturePage } from '@/components/UpgradeDialog';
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
import { Baby, GraduationCap, Calendar, HelpCircle, ArrowRight, Skull } from 'lucide-react';
import { GraduateChickDialog } from '@/components/GraduateChickDialog';
import { format, differenceInDays } from 'date-fns';
import type { Tables } from '@/integrations/supabase/types';

type BrooderChick = Tables<'brooder_chicks'> & {
  breed?: { local_name: string | null; species_group: string | null };
  brooder_batch?: { brooder_id: string };
};

const sexLabels: Record<string, { label: string; color: string }> = {
  unknown: { label: 'Unknown', color: 'bg-muted text-muted-foreground' },
  male: { label: 'Male', color: 'bg-status-info/15 text-status-info' },
  female: { label: 'Female', color: 'bg-farm-terracotta/15 text-farm-terracotta' },
};

const statusLabels: Record<string, { label: string; color: string }> = {
  chick: { label: 'Chick', color: 'bg-farm-gold/15 text-farm-gold' },
  healthy: { label: 'Healthy', color: 'bg-farm-green/15 text-farm-green' },
  pullet: { label: 'Pullet', color: 'bg-farm-terracotta/15 text-farm-terracotta' },
  cockerel: { label: 'Cockerel', color: 'bg-status-info/15 text-status-info' },
  moved_to_flock: { label: 'In Flock', color: 'bg-farm-green/15 text-farm-green' },
  deceased: { label: 'Deceased', color: 'bg-muted text-muted-foreground' },
};

export default function ChickNursery() {
  const { currentFarm } = useFarm();
  const { toast } = useToast();
  const { canUseIncubation, isFreeTier } = useSubscription();
  const [chicks, setChicks] = useState<BrooderChick[]>([]);
  const [loading, setLoading] = useState(true);
  const [deceasedChick, setDeceasedChick] = useState<BrooderChick | null>(null);
  const [graduateChick, setGraduateChick] = useState<BrooderChick | null>(null);
  const [markingDeceased, setMarkingDeceased] = useState(false);

  const fetchChicks = async () => {
    if (!currentFarm) return;
    
    const { data, error } = await supabase
      .from('brooder_chicks')
      .select(`
        *,
        breed:farm_breeds(local_name, species_group),
        brooder_batch:brooder_batches(brooder_id)
      `)
      .eq('farm_id', currentFarm.id)
      .neq('status', 'moved_to_flock')
      .neq('status', 'deceased')
      .order('hatch_date', { ascending: false });

    if (error) {
      toast({ title: 'Error loading chicks', variant: 'destructive' });
      return;
    }

    setChicks(data || []);
    setLoading(false);
  };

  useEffect(() => {
    fetchChicks();
  }, [currentFarm]);

  // Show locked page for Free tier users
  if (isFreeTier && !canUseIncubation) {
    return (
      <AppLayout>
        <LockedFeaturePage
          featureName="Chick Nursery"
          featureDescription="Track chicks from hatch until they join the flock. This feature is available on paid plans."
          icon={<Baby className="h-8 w-8 text-muted-foreground" />}
        />
      </AppLayout>
    );
  }

  const handleMarkDeceased = async () => {
    if (!deceasedChick || !currentFarm) return;
    setMarkingDeceased(true);
    try {
      const { error } = await supabase
        .from('brooder_chicks')
        .update({ status: 'deceased' })
        .eq('id', deceasedChick.id);
      
      if (error) throw error;

      // Decrement presale inventory linked to this chick's batch
      if (deceasedChick.brooder_batch_id) {
        // Find the incubation batch linked to this brooder batch
        const { data: brooderBatch } = await supabase
          .from('brooder_batches')
          .select('incubation_batch_id')
          .eq('id', deceasedChick.brooder_batch_id)
          .single();

        if (brooderBatch?.incubation_batch_id) {
          // Find presale inventory linked to this incubation batch (via notes convention)
          const { data: presaleItems } = await supabase
            .from('presale_inventory')
            .select('id, quantity_available')
            .eq('farm_id', currentFarm.id)
            .ilike('notes', `%incubation_batch:${brooderBatch.incubation_batch_id}%`);

          if (presaleItems && presaleItems.length > 0) {
            const item = presaleItems[0];
            const newQty = Math.max((item.quantity_available || 0) - 1, 0);
            await supabase
              .from('presale_inventory')
              .update({ quantity_available: newQty } as any)
              .eq('id', item.id);
          }
        }
      }
      
      toast({ title: 'Chick marked as deceased', description: 'Sorry for your loss. Inventory updated.' });
      setDeceasedChick(null);
      fetchChicks();
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    } finally {
      setMarkingDeceased(false);
    }
  };

  const getAgeInDays = (hatchDate: string) => {
    return differenceInDays(new Date(), new Date(hatchDate));
  };

  const getAgeProgress = (ageInDays: number) => {
    return Math.min((ageInDays / 84) * 100, 100);
  };

  const getMilestone = (ageInDays: number) => {
    if (ageInDays < 7) return { label: 'Week 1: Critical care', color: 'text-status-danger' };
    if (ageInDays < 21) return { label: 'Weeks 2-3: Growing strong', color: 'text-farm-gold' };
    if (ageInDays < 42) return { label: 'Weeks 4-6: Feathering out', color: 'text-farm-terracotta' };
    if (ageInDays < 84) return { label: 'Weeks 7-12: Ready for sexing', color: 'text-status-info' };
    return { label: 'Ready to graduate!', color: 'text-farm-green' };
  };

  const handleGraduate = (chick: BrooderChick) => {
    setGraduateChick(chick);
  };

  // Group chicks by age cohort
  const chicksByAge = chicks.reduce((acc, chick) => {
    const age = getAgeInDays(chick.hatch_date);
    const cohort = age < 21 ? 'young' : age < 84 ? 'growing' : 'ready';
    acc[cohort] = acc[cohort] || [];
    acc[cohort].push(chick);
    return acc;
  }, {} as Record<string, BrooderChick[]>);

  return (
    <AppLayout>
      <div className="space-y-6 animate-fade-in">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-heading font-bold text-foreground flex items-center gap-3">
              <Baby className="h-8 w-8 text-farm-gold" />
              Chick Nursery
            </h1>
            <p className="text-muted-foreground">
              Track chicks from hatch until they join the flock
            </p>
          </div>
        </div>

        {/* Summary Stats */}
        {!loading && chicks.length > 0 && (
          <div className="grid gap-4 md:grid-cols-3">
            <Card className="bg-farm-gold/5 border-farm-gold/20">
              <CardContent className="pt-4 text-center">
                <p className="text-3xl font-bold font-heading">{chicksByAge.young?.length || 0}</p>
                <p className="text-sm text-muted-foreground">Young (0-3 weeks)</p>
              </CardContent>
            </Card>
            <Card className="bg-farm-terracotta/5 border-farm-terracotta/20">
              <CardContent className="pt-4 text-center">
                <p className="text-3xl font-bold font-heading">{chicksByAge.growing?.length || 0}</p>
                <p className="text-sm text-muted-foreground">Growing (3-12 weeks)</p>
              </CardContent>
            </Card>
            <Card className="bg-farm-green/5 border-farm-green/20">
              <CardContent className="pt-4 text-center">
                <p className="text-3xl font-bold font-heading">{chicksByAge.ready?.length || 0}</p>
                <p className="text-sm text-muted-foreground">Ready to Graduate</p>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Chicks Grid */}
        {loading ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {[1, 2, 3, 4].map(i => (
              <Card key={i} className="animate-pulse">
                <CardContent className="pt-4">
                  <div className="space-y-3">
                    <div className="h-6 bg-muted rounded w-1/2" />
                    <div className="h-4 bg-muted rounded w-3/4" />
                    <div className="h-8 bg-muted rounded" />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : chicks.length === 0 ? (
          <Card className="text-center py-12">
            <CardContent>
              <Baby className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-lg font-heading font-semibold mb-2">No Chicks in Nursery</h3>
              <p className="text-muted-foreground mb-4">
                Chicks will appear here after successful hatches
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {chicks.map((chick) => {
              const ageInDays = getAgeInDays(chick.hatch_date);
              const milestone = getMilestone(ageInDays);
              const ageProgress = getAgeProgress(ageInDays);
              const isReadyToGraduate = ageInDays >= 84;
              const sexInfo = sexLabels[chick.sex] || sexLabels.unknown;
              const statusInfo = statusLabels[chick.status] || statusLabels.chick;

              return (
                <Card 
                  key={chick.id} 
                  className={`shadow-warm hover:shadow-warm-lg transition-all ${
                    isReadyToGraduate ? 'ring-2 ring-farm-green/50' : ''
                  }`}
                >
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between">
                      <div>
                        <CardTitle className="font-heading text-lg">
                          {chick.breed?.local_name || 'Unknown Breed'}
                        </CardTitle>
                        <CardDescription className="flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          Hatched {format(new Date(chick.hatch_date), 'MMM d, yyyy')}
                        </CardDescription>
                      </div>
                      <Badge className={sexInfo.color}>
                        {chick.sex === 'unknown' && <HelpCircle className="h-3 w-3 mr-1" />}
                        {sexInfo.label}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {/* Age Display */}
                    <div className="text-center py-2">
                      <p className="text-3xl font-bold font-heading">{ageInDays}</p>
                      <p className="text-xs text-muted-foreground">days old</p>
                    </div>

                    {/* Progress to graduation */}
                    <div className="space-y-1">
                      <Progress value={ageProgress} className="h-2" />
                      <p className={`text-xs ${milestone.color}`}>{milestone.label}</p>
                    </div>

                    {/* Status Badge */}
                    <div className="flex justify-center">
                      <Badge className={statusInfo.color}>{statusInfo.label}</Badge>
                    </div>

                    {/* Actions */}
                    <div className="flex gap-2">
                      {isReadyToGraduate && (
                        <Button 
                          className="flex-1 gap-2 bg-farm-green hover:bg-farm-green/90"
                          size="sm"
                          onClick={() => handleGraduate(chick)}
                        >
                          <GraduationCap className="h-4 w-4" />
                          Graduate
                        </Button>
                      )}
                      <Button 
                        variant="ghost" 
                        size="sm"
                        className="text-muted-foreground hover:text-destructive"
                        onClick={() => setDeceasedChick(chick)}
                      >
                        <Skull className="h-4 w-4" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Graduate Dialog */}
      {currentFarm && (
        <GraduateChickDialog
          chick={graduateChick}
          farmId={currentFarm.id}
          onClose={() => setGraduateChick(null)}
          onSuccess={() => {
            setGraduateChick(null);
            fetchChicks();
          }}
        />
      )}

      {/* Mark Deceased Confirmation */}
      <AlertDialog open={!!deceasedChick} onOpenChange={(open) => { if (!open) setDeceasedChick(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Mark chick as deceased?</AlertDialogTitle>
            <AlertDialogDescription>
              This will remove the {deceasedChick?.breed?.local_name || 'chick'} (hatched {deceasedChick ? format(new Date(deceasedChick.hatch_date), 'MMM d') : ''}) from the active nursery. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={markingDeceased}>Cancel</AlertDialogCancel>
            <AlertDialogAction 
              onClick={handleMarkDeceased} 
              disabled={markingDeceased}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {markingDeceased ? 'Updating...' : "Didn't Make It"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppLayout>
  );
}
