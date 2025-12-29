import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useFarm } from '@/hooks/useFarm';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { AppLayout } from '@/components/AppLayout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Progress } from '@/components/ui/progress';
import { useToast } from '@/hooks/use-toast';
import { HatchRateMeter } from '@/components/hatchery/HatchRateMeter';
import { Thermometer, Plus, MapPin, Calendar, Egg, Trophy, Settings2 } from 'lucide-react';
import { format } from 'date-fns';
import type { Tables } from '@/integrations/supabase/types';

type Incubator = Tables<'incubators'> & {
  active_batch_count?: number;
  eggs_incubating?: number;
};

export default function Incubators() {
  const { currentFarm } = useFarm();
  const { user } = useAuth();
  const { toast } = useToast();
  const [incubators, setIncubators] = useState<Incubator[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    model: '',
    capacity_eggs: '',
    location_description: '',
    notes: '',
  });

  const fetchIncubators = async () => {
    if (!currentFarm) return;
    
    const { data: incubatorData, error } = await supabase
      .from('incubators')
      .select('*')
      .eq('farm_id', currentFarm.id)
      .order('name');

    if (error) {
      toast({ title: 'Error loading incubators', variant: 'destructive' });
      return;
    }

    // Get active batch counts for each incubator
    const { data: batches } = await supabase
      .from('incubation_batches')
      .select('incubator_id, total_eggs_set')
      .eq('farm_id', currentFarm.id)
      .in('status', ['set', 'incubating', 'candling', 'lockdown', 'hatching']);

    const batchCounts = batches?.reduce((acc, batch) => {
      acc[batch.incubator_id] = acc[batch.incubator_id] || { count: 0, eggs: 0 };
      acc[batch.incubator_id].count += 1;
      acc[batch.incubator_id].eggs += batch.total_eggs_set;
      return acc;
    }, {} as Record<string, { count: number; eggs: number }>);

    const enrichedIncubators = incubatorData?.map(inc => ({
      ...inc,
      active_batch_count: batchCounts?.[inc.id]?.count || 0,
      eggs_incubating: batchCounts?.[inc.id]?.eggs || 0,
    })) || [];

    setIncubators(enrichedIncubators);
    setLoading(false);
  };

  useEffect(() => {
    fetchIncubators();
  }, [currentFarm]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentFarm || !user) return;

    const { error } = await supabase.from('incubators').insert({
      farm_id: currentFarm.id,
      created_by_user_id: user.id,
      name: formData.name,
      model: formData.model || null,
      capacity_eggs: parseInt(formData.capacity_eggs),
      location_description: formData.location_description || null,
      notes: formData.notes || null,
    });

    if (error) {
      toast({ title: 'Error creating incubator', description: error.message, variant: 'destructive' });
      return;
    }

    toast({ title: 'Incubator added!' });
    setDialogOpen(false);
    setFormData({ name: '', model: '', capacity_eggs: '', location_description: '', notes: '' });
    fetchIncubators();
  };

  // Find the champion incubator (highest hatch rate)
  const champion = incubators.reduce((best, inc) => {
    if (!best || (inc.avg_hatch_rate_percent || 0) > (best.avg_hatch_rate_percent || 0)) {
      return inc;
    }
    return best;
  }, null as Incubator | null);

  return (
    <AppLayout>
      <div className="space-y-6 animate-fade-in">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-heading font-bold text-foreground flex items-center gap-3">
              <Thermometer className="h-8 w-8 text-farm-terracotta" />
              Incubators
            </h1>
            <p className="text-muted-foreground">
              Manage your incubation equipment and track performance
            </p>
          </div>
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button className="gap-2">
                <Plus className="h-4 w-4" />
                Add Incubator
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add New Incubator</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="name">Name *</Label>
                  <Input
                    id="name"
                    value={formData.name}
                    onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                    placeholder="e.g., Main Incubator"
                    required
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="model">Model</Label>
                    <Input
                      id="model"
                      value={formData.model}
                      onChange={(e) => setFormData(prev => ({ ...prev, model: e.target.value }))}
                      placeholder="e.g., Brinsea Ova-Easy"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="capacity">Egg Capacity *</Label>
                    <Input
                      id="capacity"
                      type="number"
                      value={formData.capacity_eggs}
                      onChange={(e) => setFormData(prev => ({ ...prev, capacity_eggs: e.target.value }))}
                      placeholder="e.g., 48"
                      required
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="location">Location</Label>
                  <Input
                    id="location"
                    value={formData.location_description}
                    onChange={(e) => setFormData(prev => ({ ...prev, location_description: e.target.value }))}
                    placeholder="e.g., Barn, Shelf 2"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="notes">Notes</Label>
                  <Textarea
                    id="notes"
                    value={formData.notes}
                    onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
                    placeholder="Any additional notes..."
                  />
                </div>
                <Button type="submit" className="w-full">Add Incubator</Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {/* Champion Highlight */}
        {champion && champion.avg_hatch_rate_percent && champion.avg_hatch_rate_percent > 0 && (
          <Card className="bg-gradient-to-r from-farm-gold/10 to-transparent border-farm-gold/30">
            <CardContent className="flex items-center gap-4 py-4">
              <Trophy className="h-8 w-8 text-farm-gold" />
              <div>
                <p className="text-sm text-muted-foreground">Top Performer</p>
                <p className="font-heading font-bold text-lg">{champion.name}</p>
              </div>
              <div className="ml-auto">
                <HatchRateMeter rate={champion.avg_hatch_rate_percent || 0} size="sm" />
              </div>
            </CardContent>
          </Card>
        )}

        {/* Incubators Grid */}
        {loading ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map(i => (
              <Card key={i} className="animate-pulse">
                <CardHeader>
                  <div className="h-6 bg-muted rounded w-1/2" />
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="h-4 bg-muted rounded w-3/4" />
                    <div className="h-8 bg-muted rounded" />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : incubators.length === 0 ? (
          <Card className="text-center py-12">
            <CardContent>
              <Thermometer className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-lg font-heading font-semibold mb-2">No Incubators Yet</h3>
              <p className="text-muted-foreground mb-4">
                Add your first incubator to start tracking batches
              </p>
              <Button onClick={() => setDialogOpen(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Add Incubator
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {incubators.map((incubator) => {
              const occupancyPercent = incubator.eggs_incubating 
                ? Math.min((incubator.eggs_incubating / incubator.capacity_eggs) * 100, 100)
                : 0;
              const isRunningHot = occupancyPercent >= 95;

              return (
                <Card 
                  key={incubator.id} 
                  className={`shadow-warm hover:shadow-warm-lg transition-all ${
                    !incubator.is_active ? 'opacity-60' : ''
                  }`}
                >
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between">
                      <div>
                        <CardTitle className="font-heading flex items-center gap-2">
                          {incubator.name}
                          {isRunningHot && (
                            <Badge variant="secondary" className="bg-farm-terracotta/20 text-farm-terracotta text-[10px]">
                              🔥 Hot
                            </Badge>
                          )}
                        </CardTitle>
                        {incubator.model && (
                          <CardDescription>{incubator.model}</CardDescription>
                        )}
                      </div>
                      <div className="flex items-center gap-1">
                        <Badge variant={incubator.is_active ? 'default' : 'secondary'}>
                          {incubator.is_active ? 'Active' : 'Inactive'}
                        </Badge>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {/* Capacity Meter */}
                    <div className="space-y-1">
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Capacity</span>
                        <span className="font-medium">
                          {incubator.eggs_incubating || 0} / {incubator.capacity_eggs} eggs
                        </span>
                      </div>
                      <Progress 
                        value={occupancyPercent} 
                        className="h-2"
                      />
                    </div>

                    {/* Stats Row */}
                    <div className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-1 text-muted-foreground">
                        <Egg className="h-3.5 w-3.5" />
                        <span>{incubator.active_batch_count || 0} active batch{incubator.active_batch_count !== 1 ? 'es' : ''}</span>
                      </div>
                      {incubator.avg_hatch_rate_percent && (
                        <HatchRateMeter rate={incubator.avg_hatch_rate_percent} size="sm" />
                      )}
                    </div>

                    {/* Location */}
                    {incubator.location_description && (
                      <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                        <MapPin className="h-3.5 w-3.5" />
                        {incubator.location_description}
                      </div>
                    )}

                    {/* Last Sanitized */}
                    {incubator.last_sanitized_date && (
                      <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                        <Calendar className="h-3.5 w-3.5" />
                        Sanitized {format(new Date(incubator.last_sanitized_date), 'MMM d, yyyy')}
                      </div>
                    )}

                    {/* Actions */}
                    <div className="flex gap-2 pt-2">
                      <Button asChild variant="default" size="sm" className="flex-1">
                        <Link to={`/incubation-batches?incubator=${incubator.id}`}>
                          Start Batch
                        </Link>
                      </Button>
                      <Button variant="outline" size="sm">
                        <Settings2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
