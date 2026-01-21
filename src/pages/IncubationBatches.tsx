import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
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
import { LockedFeaturePage } from '@/components/UpgradeComingSoonDialog';
import { FlameKindling, Plus, Egg, Calendar, Thermometer, ArrowRight, CheckCircle2, Package } from 'lucide-react';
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

const statusLabels: Record<string, string> = {
  set: 'Set',
  incubating: 'Incubating',
  candling: 'Candling',
  lockdown: 'Lockdown',
  hatching: 'Hatching',
  completed: 'Completed',
  failed: 'Failed',
};

const getMilestones = (totalDays: number) => [
  { day: 5, label: 'Candle #1' },
  { day: 13, label: 'Candle #2' },
  { day: totalDays - 3, label: 'Lockdown' },
  { day: totalDays, label: 'Hatch!' },
];

export default function IncubationBatches() {
  const { currentFarm } = useFarm();
  const { user } = useAuth();
  const { toast } = useToast();
  const { canUseIncubation, isFreeTier } = useSubscription();
  const [batches, setBatches] = useState<IncubationBatch[]>([]);
  const [incubators, setIncubators] = useState<Tables<'incubators'>[]>([]);
  const [farmBreeds, setFarmBreeds] = useState<Tables<'farm_breeds'>[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [creationMode, setCreationMode] = useState<'manual' | 'select'>('manual');
  const [selectedEggs, setSelectedEggs] = useState<SelectedEgg[]>([]);
  const [fallbackBreedId, setFallbackBreedId] = useState<string>('');
  const [formData, setFormData] = useState({
    batch_name: '',
    incubator_id: '',
    species_group: 'chicken',
    total_eggs_set: '',
    incubation_period_days: '21',
    start_date: format(new Date(), 'yyyy-MM-dd'),
    notes: '',
  });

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

  const fetchData = async () => {
    if (!currentFarm) return;

    const [batchesRes, incubatorsRes, breedsRes] = await Promise.all([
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
        .select('*')
        .eq('farm_id', currentFarm.id),
    ]);

    if (batchesRes.error) {
      toast({ title: 'Error loading batches', variant: 'destructive' });
    } else {
      setBatches(batchesRes.data || []);
    }

    setIncubators(incubatorsRes.data || []);
    setFarmBreeds(breedsRes.data || []);
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, [currentFarm]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentFarm || !user) return;

    const startDate = new Date(formData.start_date);
    const expectedHatchDate = addDays(startDate, parseInt(formData.incubation_period_days));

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

    // If using egg selection mode, create incubation_batch_eggs records and update eggs
    if (creationMode === 'select' && selectedEggs.length > 0) {
      // Create batch egg records
      const batchEggs = selectedEggs.map(egg => ({
        batch_id: batch.id,
        farm_id: currentFarm.id,
        farm_breed_id: egg.bird?.farm_breed_id || fallbackBreedId,
        egg_id: egg.id,
        parent_bird_id: egg.bird_id,
        candling_status: 'set',
      }));

      const { error: batchEggsError } = await supabase
        .from('incubation_batch_eggs')
        .insert(batchEggs);

      if (batchEggsError) {
        console.error('Error creating batch eggs:', batchEggsError);
      }

      // Update eggs status to in_incubator
      const eggIds = selectedEggs.map(e => e.id);
      await supabase
        .from('eggs')
        .update({ status: 'in_incubator', is_for_incubation: true })
        .in('id', eggIds);
    }

    toast({ title: '🥚 Batch started!', description: 'Good luck with your hatch!' });
    setDialogOpen(false);
    setCreationMode('manual');
    setSelectedEggs([]);
    setFormData({
      batch_name: '',
      incubator_id: '',
      species_group: 'chicken',
      total_eggs_set: '',
      incubation_period_days: '21',
      start_date: format(new Date(), 'yyyy-MM-dd'),
      notes: '',
    });
    fetchData();
  };

  const activeBatches = batches.filter(b => !['completed', 'failed'].includes(b.status));
  const completedBatches = batches.filter(b => ['completed', 'failed'].includes(b.status));

  // Check if any selected eggs need a fallback breed
  const needsFallbackBreed = selectedEggs.some(e => !e.bird?.farm_breed_id);

  const BatchCard = ({ batch }: { batch: IncubationBatch }) => {
    const startDate = new Date(batch.start_date);
    const hatchDate = new Date(batch.expected_hatch_date);
    const today = new Date();
    const currentDay = differenceInDays(today, startDate) + 1;
    const daysUntilHatch = differenceInDays(hatchDate, today);
    const isActive = !['completed', 'failed'].includes(batch.status);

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
            <Badge variant={batch.status === 'completed' ? 'default' : 'secondary'}>
              {statusLabels[batch.status] || batch.status}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Timeline Progress */}
          {isActive && (
            <ProgressTimeline
              currentDay={currentDay}
              totalDays={batch.incubation_period_days}
              milestones={milestones}
            />
          )}

          {/* Stats Grid */}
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

          {/* Countdown for active batches */}
          {isActive && daysUntilHatch <= 5 && daysUntilHatch > 0 && (
            <div className="bg-farm-gold/10 rounded-lg p-3 flex items-center justify-center">
              <CountdownTimer targetDate={hatchDate} />
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-2 pt-2">
            {isActive ? (
              <>
                <Button variant="outline" size="sm" className="flex-1">
                  Log Candling
                </Button>
                <Button size="sm" className="flex-1 gap-1">
                  View Details
                  <ArrowRight className="h-3 w-3" />
                </Button>
              </>
            ) : (
              <Button variant="outline" size="sm" className="flex-1">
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
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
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

              <form onSubmit={handleSubmit} className="space-y-4">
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
                    
                    {/* Fallback breed selector for eggs without bird_id */}
                    {needsFallbackBreed && selectedEggs.length > 0 && (
                      <div className="space-y-2 p-4 bg-muted/50 rounded-lg">
                        <Label>Default Breed for Unassigned Eggs *</Label>
                        <p className="text-xs text-muted-foreground">
                          Some eggs don't have a bird assigned. Select a breed for lineage tracking.
                        </p>
                        <Select
                          value={fallbackBreedId}
                          onValueChange={setFallbackBreedId}
                          required={needsFallbackBreed}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Select breed..." />
                          </SelectTrigger>
                          <SelectContent>
                            {farmBreeds.map(breed => (
                              <SelectItem key={breed.id} value={breed.id}>
                                {breed.local_name || 'Unknown Breed'}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    )}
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
                    (creationMode === 'select' && selectedEggs.length === 0) ||
                    (creationMode === 'select' && needsFallbackBreed && !fallbackBreedId)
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
    </AppLayout>
  );
}
