import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { Plus, Package, Calendar, DollarSign, Trash2, Edit, Tag } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useFarm } from '@/hooks/useFarm';
import { useAuth } from '@/hooks/useAuth';
import { useSubscription } from '@/hooks/useSubscription';
import { AppLayout } from '@/components/AppLayout';
import { LockedFeaturePage } from '@/components/UpgradeDialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { toast } from 'sonner';

export default function Presales() {
  const { currentFarm } = useFarm();
  const { user } = useAuth();
  const { isFreeTier, isFoundingMember, isAlphaFoundingMember } = useSubscription();
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingPresale, setEditingPresale] = useState<any>(null);
  
  const [formData, setFormData] = useState({
    farm_breed_id: '',
    brooder_batch_id: '',
    title: '',
    description: '',
    quantity_available: '',
    presale_price: '',
    one_month_price: '',
    three_month_price: '',
    available_date: '',
    is_active: true,
    notes: '',
  });

  const { data: presales = [], isLoading } = useQuery({
    queryKey: ['presale-inventory', currentFarm?.id],
    queryFn: async () => {
      if (!currentFarm?.id) return [];
      const { data, error } = await supabase
        .from('presale_inventory')
        .select(`
          *,
          farm_breed:farm_breeds(id, local_name, species_group),
          brooder_batch:brooder_batches(id, start_date, status)
        `)
        .eq('farm_id', currentFarm.id)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!currentFarm?.id,
  });

  const { data: breeds = [] } = useQuery({
    queryKey: ['farm-breeds', currentFarm?.id],
    queryFn: async () => {
      if (!currentFarm?.id) return [];
      const { data, error } = await supabase
        .from('farm_breeds')
        .select('id, local_name, species_group')
        .eq('farm_id', currentFarm.id);
      if (error) throw error;
      return data;
    },
    enabled: !!currentFarm?.id,
  });

  const { data: brooderBatches = [] } = useQuery({
    queryKey: ['brooder-batches', currentFarm?.id],
    queryFn: async () => {
      if (!currentFarm?.id) return [];
      const { data, error } = await supabase
        .from('brooder_batches')
        .select('id, start_date, status')
        .eq('farm_id', currentFarm.id)
        .eq('status', 'active');
      if (error) throw error;
      return data;
    },
    enabled: !!currentFarm?.id,
  });

  const createMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      const { error } = await supabase.from('presale_inventory').insert({
        farm_id: currentFarm!.id,
        farm_breed_id: data.farm_breed_id,
        brooder_batch_id: data.brooder_batch_id || null,
        title: data.title,
        description: data.description || null,
        quantity_available: parseInt(data.quantity_available),
        presale_price: parseFloat(data.presale_price),
        one_month_price: data.one_month_price ? parseFloat(data.one_month_price) : null,
        three_month_price: data.three_month_price ? parseFloat(data.three_month_price) : null,
        available_date: data.available_date || null,
        is_active: data.is_active,
        notes: data.notes || null,
        created_by_user_id: user!.id,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['presale-inventory'] });
      toast.success('Presale listing created');
      resetForm();
      setIsDialogOpen(false);
    },
    onError: (error) => toast.error('Failed to create: ' + error.message),
  });

  const updateMutation = useMutation({
    mutationFn: async (data: typeof formData & { id: string }) => {
      const { error } = await supabase.from('presale_inventory').update({
        farm_breed_id: data.farm_breed_id,
        brooder_batch_id: data.brooder_batch_id || null,
        title: data.title,
        description: data.description || null,
        quantity_available: parseInt(data.quantity_available),
        presale_price: parseFloat(data.presale_price),
        one_month_price: data.one_month_price ? parseFloat(data.one_month_price) : null,
        three_month_price: data.three_month_price ? parseFloat(data.three_month_price) : null,
        available_date: data.available_date || null,
        is_active: data.is_active,
        notes: data.notes || null,
      }).eq('id', data.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['presale-inventory'] });
      toast.success('Presale updated');
      resetForm();
      setIsDialogOpen(false);
      setEditingPresale(null);
    },
    onError: (error) => toast.error('Failed to update: ' + error.message),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('presale_inventory').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['presale-inventory'] });
      toast.success('Presale deleted');
    },
    onError: (error) => toast.error('Failed to delete: ' + error.message),
  });

  const resetForm = () => {
    setFormData({
      farm_breed_id: '',
      brooder_batch_id: '',
      title: '',
      description: '',
      quantity_available: '',
      presale_price: '',
      one_month_price: '',
      three_month_price: '',
      available_date: '',
      is_active: true,
      notes: '',
    });
  };

  const handleEdit = (presale: any) => {
    setEditingPresale(presale);
    setFormData({
      farm_breed_id: presale.farm_breed_id,
      brooder_batch_id: presale.brooder_batch_id || '',
      title: presale.title,
      description: presale.description || '',
      quantity_available: presale.quantity_available.toString(),
      presale_price: presale.presale_price.toString(),
      one_month_price: presale.one_month_price?.toString() || '',
      three_month_price: presale.three_month_price?.toString() || '',
      available_date: presale.available_date || '',
      is_active: presale.is_active,
      notes: presale.notes || '',
    });
    setIsDialogOpen(true);
  };

  const handleSubmit = () => {
    if (!formData.farm_breed_id || !formData.title || !formData.quantity_available || !formData.presale_price) {
      toast.error('Please fill in required fields');
      return;
    }
    if (editingPresale) {
      updateMutation.mutate({ ...formData, id: editingPresale.id });
    } else {
      createMutation.mutate(formData);
    }
  };

  const totalAvailable = presales.filter(p => p.is_active).reduce((sum, p) => sum + p.quantity_available, 0);
  const activeListings = presales.filter(p => p.is_active).length;

  if (!currentFarm) {
    return (
      <AppLayout>
        <div className="text-muted-foreground">Please select a farm first.</div>
      </AppLayout>
    );
  }

  // Gate for free tier users
  if (isFreeTier && !isFoundingMember && !isAlphaFoundingMember) {
    return (
      <AppLayout>
        <LockedFeaturePage
          featureName="Presales"
          featureDescription="Manage presale inventory with dynamic pricing. This feature is available on paid plans."
        />
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-heading font-bold">Presales</h1>
          <p className="text-muted-foreground">Manage presale inventory with dynamic pricing</p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={(open) => {
          setIsDialogOpen(open);
          if (!open) {
            setEditingPresale(null);
            resetForm();
          }
        }}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              New Presale
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>{editingPresale ? 'Edit Presale' : 'Create Presale'}</DialogTitle>
              <DialogDescription>Set up a presale listing with tiered pricing</DialogDescription>
            </DialogHeader>
            <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-2">
              <div className="space-y-2">
                <Label>Title *</Label>
                <Input
                  placeholder="e.g., Spring Hatch Rhode Island Reds"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Breed *</Label>
                  <Select value={formData.farm_breed_id} onValueChange={(v) => setFormData({ ...formData, farm_breed_id: v })}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select breed" />
                    </SelectTrigger>
                    <SelectContent>
                      {breeds.map((breed) => (
                        <SelectItem key={breed.id} value={breed.id}>
                          {breed.local_name || breed.species_group}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Brooder Batch (Optional)</Label>
                  <Select value={formData.brooder_batch_id} onValueChange={(v) => setFormData({ ...formData, brooder_batch_id: v })}>
                    <SelectTrigger>
                      <SelectValue placeholder="Link batch" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="">None</SelectItem>
                      {brooderBatches.map((batch) => (
                        <SelectItem key={batch.id} value={batch.id}>
                          {format(new Date(batch.start_date), 'MMM d')} - {batch.status}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-2">
                <Label>Description</Label>
                <Textarea
                  placeholder="Describe what buyers will receive..."
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Quantity Available *</Label>
                  <Input
                    type="number"
                    min="1"
                    value={formData.quantity_available}
                    onChange={(e) => setFormData({ ...formData, quantity_available: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Available Date</Label>
                  <Input
                    type="date"
                    value={formData.available_date}
                    onChange={(e) => setFormData({ ...formData, available_date: e.target.value })}
                  />
                </div>
              </div>
              <div className="p-4 bg-muted/50 rounded-lg space-y-3">
                <Label className="text-sm font-medium">Dynamic Pricing Tiers</Label>
                <div className="grid grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground">Presale Price *</Label>
                    <Input
                      type="number"
                      step="0.01"
                      placeholder="$0.00"
                      value={formData.presale_price}
                      onChange={(e) => setFormData({ ...formData, presale_price: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground">1 Month Price</Label>
                    <Input
                      type="number"
                      step="0.01"
                      placeholder="$0.00"
                      value={formData.one_month_price}
                      onChange={(e) => setFormData({ ...formData, one_month_price: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground">3 Month Price</Label>
                    <Input
                      type="number"
                      step="0.01"
                      placeholder="$0.00"
                      value={formData.three_month_price}
                      onChange={(e) => setFormData({ ...formData, three_month_price: e.target.value })}
                    />
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">
                  Set tiered pricing: presale (before hatch), 1-month (after brooder), 3-month (sexed)
                </p>
              </div>
              <div className="flex items-center justify-between">
                <Label>Active Listing</Label>
                <Switch
                  checked={formData.is_active}
                  onCheckedChange={(v) => setFormData({ ...formData, is_active: v })}
                />
              </div>
              <div className="space-y-2">
                <Label>Notes</Label>
                <Textarea
                  placeholder="Internal notes..."
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsDialogOpen(false)}>Cancel</Button>
              <Button onClick={handleSubmit} disabled={createMutation.isPending || updateMutation.isPending}>
                {editingPresale ? 'Update' : 'Create'} Presale
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Active Listings</CardTitle>
            <Tag className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{activeListings}</div>
            <p className="text-xs text-muted-foreground">Presale listings</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Total Available</CardTitle>
            <Package className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalAvailable}</div>
            <p className="text-xs text-muted-foreground">Units across listings</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Potential Revenue</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              ${presales.filter(p => p.is_active).reduce((sum, p) => sum + (p.quantity_available * Number(p.presale_price)), 0).toFixed(2)}
            </div>
            <p className="text-xs text-muted-foreground">At presale prices</p>
          </CardContent>
        </Card>
      </div>

      {/* Presale Cards */}
      {isLoading ? (
        <p className="text-muted-foreground">Loading...</p>
      ) : presales.length === 0 ? (
        <Card>
          <CardContent className="text-center py-12">
            <Package className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <p className="text-muted-foreground">No presale listings yet</p>
            <p className="text-sm text-muted-foreground">Create your first presale to offer future inventory</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {presales.map((presale) => (
            <Card key={presale.id} className={!presale.is_active ? 'opacity-60' : ''}>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle className="text-lg">{presale.title}</CardTitle>
                    <CardDescription>
                      {presale.farm_breed?.local_name || presale.farm_breed?.species_group}
                    </CardDescription>
                  </div>
                  <Badge variant={presale.is_active ? 'default' : 'secondary'}>
                    {presale.is_active ? 'Active' : 'Inactive'}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {presale.description && (
                  <p className="text-sm text-muted-foreground">{presale.description}</p>
                )}
                <div className="flex items-center gap-4 text-sm">
                  <div className="flex items-center gap-1">
                    <Package className="h-4 w-4 text-muted-foreground" />
                    <span>{presale.quantity_available} available</span>
                  </div>
                  {presale.available_date && (
                    <div className="flex items-center gap-1">
                      <Calendar className="h-4 w-4 text-muted-foreground" />
                      <span>{format(new Date(presale.available_date), 'MMM d')}</span>
                    </div>
                  )}
                </div>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="p-2 bg-muted rounded">
                    <p className="text-xs text-muted-foreground">Presale</p>
                    <p className="font-bold text-green-600">${Number(presale.presale_price).toFixed(2)}</p>
                  </div>
                  <div className="p-2 bg-muted rounded">
                    <p className="text-xs text-muted-foreground">1 Month</p>
                    <p className="font-bold">{presale.one_month_price ? `$${Number(presale.one_month_price).toFixed(2)}` : '-'}</p>
                  </div>
                  <div className="p-2 bg-muted rounded">
                    <p className="text-xs text-muted-foreground">3 Month</p>
                    <p className="font-bold">{presale.three_month_price ? `$${Number(presale.three_month_price).toFixed(2)}` : '-'}</p>
                  </div>
                </div>
              </CardContent>
              <CardFooter className="justify-end gap-2">
                <Button variant="ghost" size="icon" onClick={() => handleEdit(presale)}>
                  <Edit className="h-4 w-4" />
                </Button>
                <Button 
                  variant="ghost" 
                  size="icon" 
                  onClick={() => deleteMutation.mutate(presale.id)}
                  className="text-destructive"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}
      </div>
    </AppLayout>
  );
}
