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
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Progress } from '@/components/ui/progress';
import { useToast } from '@/hooks/use-toast';
import { LockedFeaturePage } from '@/components/UpgradeComingSoonDialog';
import { Warehouse, Plus, MapPin, Baby, Settings2, Thermometer, Droplets, AlertTriangle } from 'lucide-react';
import type { Tables } from '@/integrations/supabase/types';

type Brooder = Tables<'brooders'> & {
  chick_count?: number;
  batch_info?: {
    start_date: string;
  };
};

export default function Brooders() {
  const { currentFarm } = useFarm();
  const { user } = useAuth();
  const { toast } = useToast();
  const { canUseIncubation, isFreeTier } = useSubscription();
  const [brooders, setBrooders] = useState<Brooder[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    capacity_chicks: '',
    location_description: '',
    notes: '',
  });

  // Show locked page for Free tier users
  if (isFreeTier && !canUseIncubation) {
    return (
      <AppLayout>
        <LockedFeaturePage
          featureName="Brooders"
          featureDescription="Manage your brooder units and track chick development from hatch to flock. This feature is available on paid plans."
          icon={<Warehouse className="h-8 w-8 text-muted-foreground" />}
        />
      </AppLayout>
    );
  }

  const fetchBrooders = async () => {
    if (!currentFarm) return;
    
    const { data: brooderData, error } = await supabase
      .from('brooders')
      .select('*')
      .eq('farm_id', currentFarm.id)
      .order('name');

    if (error) {
      toast({ title: 'Error loading brooders', variant: 'destructive' });
      return;
    }

    // Get chick counts for occupied brooders
    const { data: batches } = await supabase
      .from('brooder_batches')
      .select('brooder_id, total_chicks_in, total_chicks_out, start_date')
      .eq('farm_id', currentFarm.id)
      .eq('status', 'active');

    const batchInfo = batches?.reduce((acc, batch) => {
      acc[batch.brooder_id] = {
        chick_count: batch.total_chicks_in - (batch.total_chicks_out || 0),
        start_date: batch.start_date,
      };
      return acc;
    }, {} as Record<string, { chick_count: number; start_date: string }>);

    const enrichedBrooders = brooderData?.map(br => ({
      ...br,
      chick_count: batchInfo?.[br.id]?.chick_count || 0,
      batch_info: batchInfo?.[br.id] ? { start_date: batchInfo[br.id].start_date } : undefined,
    })) || [];

    setBrooders(enrichedBrooders);
    setLoading(false);
  };

  useEffect(() => {
    fetchBrooders();
  }, [currentFarm]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentFarm || !user) return;

    const { error } = await supabase.from('brooders').insert({
      farm_id: currentFarm.id,
      created_by_user_id: user.id,
      name: formData.name,
      capacity_chicks: parseInt(formData.capacity_chicks),
      location_description: formData.location_description || null,
      notes: formData.notes || null,
    });

    if (error) {
      toast({ title: 'Error creating brooder', description: error.message, variant: 'destructive' });
      return;
    }

    toast({ title: 'Brooder added!' });
    setDialogOpen(false);
    setFormData({ name: '', capacity_chicks: '', location_description: '', notes: '' });
    fetchBrooders();
  };

  const getAgeInDays = (startDate: string) => {
    const start = new Date(startDate);
    const today = new Date();
    return Math.floor((today.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
  };

  return (
    <AppLayout>
      <div className="space-y-6 animate-fade-in">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-heading font-bold text-foreground flex items-center gap-3">
              <Warehouse className="h-8 w-8 text-farm-gold" />
              Brooders
            </h1>
            <p className="text-muted-foreground">
              Manage your brooder units and track chick development
            </p>
          </div>
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button className="gap-2">
                <Plus className="h-4 w-4" />
                Add Brooder
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add New Brooder</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="name">Name *</Label>
                  <Input
                    id="name"
                    value={formData.name}
                    onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                    placeholder="e.g., Brooder Box A"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="capacity">Chick Capacity *</Label>
                  <Input
                    id="capacity"
                    type="number"
                    value={formData.capacity_chicks}
                    onChange={(e) => setFormData(prev => ({ ...prev, capacity_chicks: e.target.value }))}
                    placeholder="e.g., 25"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="location">Location</Label>
                  <Input
                    id="location"
                    value={formData.location_description}
                    onChange={(e) => setFormData(prev => ({ ...prev, location_description: e.target.value }))}
                    placeholder="e.g., Barn, Corner Section"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="notes">Notes</Label>
                  <Textarea
                    id="notes"
                    value={formData.notes}
                    onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
                    placeholder="Heat lamp info, bedding type..."
                  />
                </div>
                <Button type="submit" className="w-full">Add Brooder</Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {/* Brooders Grid */}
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
        ) : brooders.length === 0 ? (
          <Card className="text-center py-12">
            <CardContent>
              <Warehouse className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-lg font-heading font-semibold mb-2">No Brooders Yet</h3>
              <p className="text-muted-foreground mb-4">
                Add a brooder to start housing your hatched chicks
              </p>
              <Button onClick={() => setDialogOpen(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Add Brooder
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {brooders.map((brooder) => {
              const occupancyPercent = brooder.chick_count 
                ? Math.min((brooder.chick_count / brooder.capacity_chicks) * 100, 100)
                : 0;
              const ageInDays = brooder.batch_info ? getAgeInDays(brooder.batch_info.start_date) : 0;
              const isNearCapacity = occupancyPercent >= 90;

              return (
                <Card 
                  key={brooder.id} 
                  className={`shadow-warm hover:shadow-warm-lg transition-all ${
                    !brooder.is_active ? 'opacity-60' : ''
                  } ${brooder.is_occupied ? 'ring-1 ring-farm-gold/30' : ''}`}
                >
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between">
                      <div>
                        <CardTitle className="font-heading flex items-center gap-2">
                          <Baby className="h-4 w-4 text-farm-gold" />
                          {brooder.name}
                        </CardTitle>
                        {brooder.location_description && (
                          <CardDescription className="flex items-center gap-1">
                            <MapPin className="h-3 w-3" />
                            {brooder.location_description}
                          </CardDescription>
                        )}
                      </div>
                      <Badge variant={brooder.is_occupied ? 'default' : 'secondary'}>
                        {brooder.is_occupied ? 'Occupied' : 'Empty'}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {/* Capacity Meter */}
                    <div className="space-y-1">
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Chicks</span>
                        <span className="font-medium flex items-center gap-1">
                          {brooder.chick_count || 0} / {brooder.capacity_chicks}
                          {isNearCapacity && (
                            <AlertTriangle className="h-3 w-3 text-status-warning" />
                          )}
                        </span>
                      </div>
                      <Progress 
                        value={occupancyPercent} 
                        className="h-2"
                      />
                    </div>

                    {/* Age indicator for occupied brooders */}
                    {brooder.is_occupied && brooder.batch_info && (
                      <div className="bg-farm-gold/10 rounded-lg p-3 text-center">
                        <p className="text-2xl font-bold font-heading text-farm-gold">
                          {ageInDays} days old
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {ageInDays < 14 ? 'Keep warm 95°F' : ageInDays < 28 ? 'Reduce heat gradually' : 'Ready to graduate soon!'}
                        </p>
                      </div>
                    )}

                    {/* Quick Check Icons */}
                    <div className="flex items-center justify-center gap-4 py-2">
                      <div className="flex flex-col items-center gap-1">
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-status-danger hover:text-status-danger hover:bg-status-danger/10">
                          <Thermometer className="h-4 w-4" />
                        </Button>
                        <span className="text-[10px] text-muted-foreground">Temp</span>
                      </div>
                      <div className="flex flex-col items-center gap-1">
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-status-info hover:text-status-info hover:bg-status-info/10">
                          <Droplets className="h-4 w-4" />
                        </Button>
                        <span className="text-[10px] text-muted-foreground">Water</span>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex gap-2 pt-2">
                      <Button asChild variant="default" size="sm" className="flex-1">
                        <Link to="/chick-nursery">
                          View Chicks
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
