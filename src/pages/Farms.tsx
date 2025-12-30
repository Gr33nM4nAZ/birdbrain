import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useFarm } from '@/hooks/useFarm';
import { AppLayout } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { Plus, Pencil, Trash2, Building, Clock } from 'lucide-react';

interface Farm {
  id: string;
  owner_user_id: string;
  farm_name: string;
  description: string | null;
  location: string | null;
  timezone: string | null;
  created_at: string;
}

const TIMEZONES = [
  { value: 'America/New_York', label: 'Eastern (ET)' },
  { value: 'America/Chicago', label: 'Central (CT)' },
  { value: 'America/Denver', label: 'Mountain (MT)' },
  { value: 'America/Los_Angeles', label: 'Pacific (PT)' },
  { value: 'America/Anchorage', label: 'Alaska' },
  { value: 'Pacific/Honolulu', label: 'Hawaii' },
  { value: 'America/Phoenix', label: 'Arizona (no DST)' },
  { value: 'America/Puerto_Rico', label: 'Atlantic (AT)' },
  { value: 'Europe/London', label: 'London (GMT/BST)' },
  { value: 'Europe/Paris', label: 'Central European' },
  { value: 'Europe/Berlin', label: 'Berlin' },
  { value: 'Australia/Sydney', label: 'Sydney (AEST)' },
  { value: 'Australia/Perth', label: 'Perth (AWST)' },
  { value: 'Asia/Tokyo', label: 'Tokyo (JST)' },
  { value: 'Asia/Singapore', label: 'Singapore (SGT)' },
  { value: 'UTC', label: 'UTC' },
];

export default function Farms() {
  const { user } = useAuth();
  const { farms, refetch, setCurrentFarm } = useFarm();
  const { toast } = useToast();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingFarm, setEditingFarm] = useState<Farm | null>(null);
  const [formData, setFormData] = useState({ 
    farm_name: '', 
    description: '', 
    location: '',
    timezone: 'America/New_York'
  });
  const [loading, setLoading] = useState(false);

  const resetForm = () => {
    setFormData({ farm_name: '', description: '', location: '', timezone: 'America/New_York' });
    setEditingFarm(null);
  };

  const handleOpenDialog = (farm?: Farm) => {
    if (farm) {
      setEditingFarm(farm);
      setFormData({
        farm_name: farm.farm_name,
        description: farm.description || '',
        location: farm.location || '',
        timezone: farm.timezone || 'America/New_York',
      });
    } else {
      resetForm();
    }
    setIsDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    setLoading(true);

    if (editingFarm) {
      const { error } = await supabase
        .from('farms')
        .update({
          farm_name: formData.farm_name,
          description: formData.description || null,
          location: formData.location || null,
          timezone: formData.timezone,
        })
        .eq('id', editingFarm.id);

      if (error) {
        toast({ variant: 'destructive', title: 'Error', description: error.message });
      } else {
        toast({ title: 'Success', description: 'Farm updated successfully' });
        setIsDialogOpen(false);
        refetch();
      }
    } else {
      const { error } = await supabase.from('farms').insert({
        owner_user_id: user.id,
        farm_name: formData.farm_name,
        description: formData.description || null,
        location: formData.location || null,
        timezone: formData.timezone,
      });

      if (error) {
        toast({ variant: 'destructive', title: 'Error', description: error.message });
      } else {
        toast({ title: 'Success', description: 'Farm created successfully' });
        setIsDialogOpen(false);
        refetch();
      }
    }

    setLoading(false);
  };

  const handleDelete = async (farm: Farm) => {
    if (!confirm(`Are you sure you want to delete "${farm.farm_name}"? This will delete all associated data.`)) {
      return;
    }

    const { error } = await supabase.from('farms').delete().eq('id', farm.id);

    if (error) {
      toast({ variant: 'destructive', title: 'Error', description: error.message });
    } else {
      toast({ title: 'Success', description: 'Farm deleted successfully' });
      refetch();
    }
  };

  const getTimezoneLabel = (value: string | null) => {
    const tz = TIMEZONES.find(t => t.value === value);
    return tz?.label || value || 'Not set';
  };

  return (
    <AppLayout>
      <div className="space-y-6 animate-fade-in">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-heading font-bold text-foreground">Farms</h1>
            <p className="text-muted-foreground">Manage your farm properties</p>
          </div>
          <Dialog open={isDialogOpen} onOpenChange={(open) => { setIsDialogOpen(open); if (!open) resetForm(); }}>
            <DialogTrigger asChild>
              <Button onClick={() => handleOpenDialog()}>
                <Plus className="h-4 w-4 mr-2" />
                Add Farm
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{editingFarm ? 'Edit Farm' : 'Create New Farm'}</DialogTitle>
                <DialogDescription>
                  {editingFarm ? 'Update your farm details' : 'Add a new farm to your account'}
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="farm_name">Farm Name *</Label>
                  <Input
                    id="farm_name"
                    value={formData.farm_name}
                    onChange={(e) => setFormData({ ...formData, farm_name: e.target.value })}
                    required
                    placeholder="My Farm"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="location">Location</Label>
                  <Input
                    id="location"
                    value={formData.location}
                    onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                    placeholder="City, State"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="timezone">Time Zone</Label>
                  <Select 
                    value={formData.timezone} 
                    onValueChange={(v) => setFormData({...formData, timezone: v})}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select timezone" />
                    </SelectTrigger>
                    <SelectContent>
                      {TIMEZONES.map((tz) => (
                        <SelectItem key={tz.value} value={tz.value}>
                          {tz.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    Used for duty scheduling and time displays
                  </p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="description">Description</Label>
                  <Textarea
                    id="description"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    placeholder="Describe your farm..."
                    rows={3}
                  />
                </div>
                <div className="flex gap-2 justify-end">
                  <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={loading}>
                    {loading ? 'Saving...' : editingFarm ? 'Update' : 'Create'}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {farms.length === 0 ? (
          <Card className="shadow-warm">
            <CardContent className="flex flex-col items-center justify-center py-12">
              <Building className="h-12 w-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-medium mb-2">No farms yet</h3>
              <p className="text-muted-foreground text-center mb-4">
                Create your first farm to get started
              </p>
              <Button onClick={() => handleOpenDialog()}>
                <Plus className="h-4 w-4 mr-2" />
                Create Farm
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {farms.map((farm) => (
              <Card key={farm.id} className="shadow-warm hover:shadow-warm-lg transition-shadow">
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div>
                      <CardTitle className="font-heading">{farm.farm_name}</CardTitle>
                      {farm.location && (
                        <CardDescription>{farm.location}</CardDescription>
                      )}
                    </div>
                    <div className="flex gap-1">
                      <Button variant="ghost" size="icon" onClick={() => handleOpenDialog(farm)}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => handleDelete(farm)}>
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  {farm.description && (
                    <p className="text-sm text-muted-foreground mb-3">{farm.description}</p>
                  )}
                  <div className="flex items-center gap-1 text-xs text-muted-foreground mb-4">
                    <Clock className="h-3.5 w-3.5" />
                    <span>{getTimezoneLabel(farm.timezone)}</span>
                  </div>
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={() => setCurrentFarm(farm)}
                    className="w-full"
                  >
                    Select Farm
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
