import { useState } from 'react';
import { Droplets, Utensils, Plus, QrCode, Trash2, MapPin, Loader2, Building2, User, Camera } from 'lucide-react';
import { AppLayout } from '@/components/AppLayout';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useFarm } from '@/hooks/useFarm';
import { useAuth } from '@/hooks/useAuth';
import { toast } from '@/hooks/use-toast';
import { useStationAssignments } from '@/hooks/useStationAssignments';
import { useQRCodes, QRCode as QRCodeType } from '@/hooks/useQRCodes';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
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
import { GenerateQRDialog } from '@/components/qr/GenerateQRDialog';
import { StationMediaUpload } from '@/components/stations/StationMediaUpload';

interface StationMedia {
  id: string;
  storage_url: string;
  media_type: 'photo' | 'video';
  is_primary: boolean;
}

interface Station {
  id: string;
  farm_id: string;
  station_type: 'FEED' | 'WATER';
  name: string;
  location_description: string | null;
  housing_id: string | null;
  notes: string | null;
  created_at: string;
  housing?: { name: string } | null;
  station_media?: StationMedia[];
}

interface TeamMember {
  user_id: string;
  full_name: string | null;
}

interface TeamMember {
  user_id: string;
  full_name: string | null;
}

export default function Stations() {
  const { currentFarm } = useFarm();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { getAssignmentForStation, upsertAssignment } = useStationAssignments();
  const { getQRCodeForAsset } = useQRCodes();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteStation, setDeleteStation] = useState<Station | null>(null);
  const [qrDialogOpen, setQrDialogOpen] = useState(false);
  const [selectedStation, setSelectedStation] = useState<Station | null>(null);
  const [editingStation, setEditingStation] = useState<Station | null>(null);

  // Form state
  const [name, setName] = useState('');
  const [stationType, setStationType] = useState<'FEED' | 'WATER'>('FEED');
  const [housingId, setHousingId] = useState<string>('none');
  const [locationDescription, setLocationDescription] = useState('');
  const [notes, setNotes] = useState('');

  // Fetch stations with media
  const { data: stations = [], isLoading } = useQuery({
    queryKey: ['feed-water-stations', currentFarm?.id],
    queryFn: async () => {
      if (!currentFarm?.id) return [];
      const { data, error } = await supabase
        .from('feed_water_stations')
        .select('*, housing:housing_id(name), station_media(*)')
        .eq('farm_id', currentFarm.id)
        .order('station_type', { ascending: true })
        .order('name', { ascending: true });
      if (error) throw error;
      return data as Station[];
    },
    enabled: !!currentFarm?.id,
  });

  // Track which stations have existing QR codes
  const { data: stationQRCodes = {} } = useQuery({
    queryKey: ['station-qr-codes', currentFarm?.id, stations.map(s => s.id).join(',')],
    queryFn: async () => {
      if (!currentFarm?.id || stations.length === 0) return {};
      const results: Record<string, QRCodeType | null> = {};
      for (const station of stations) {
        const assetType = station.station_type === 'FEED' ? 'FEED_STATION' : 'WATER_STATION';
        results[station.id] = await getQRCodeForAsset(assetType as any, station.id);
      }
      return results;
    },
    enabled: !!currentFarm?.id && stations.length > 0,
  });

  // Fetch housing for dropdown
  const { data: housing = [] } = useQuery({
    queryKey: ['housing', currentFarm?.id],
    queryFn: async () => {
      if (!currentFarm?.id) return [];
      const { data, error } = await supabase
        .from('housing')
        .select('id, name')
        .eq('farm_id', currentFarm.id)
        .order('name');
      if (error) throw error;
      return data;
    },
    enabled: !!currentFarm?.id,
  });

  // Fetch team members for assignment dropdown
  const { data: teamMembers = [] } = useQuery({
    queryKey: ['farm-team-members', currentFarm?.id],
    queryFn: async () => {
      if (!currentFarm?.id) return [];
      const { data, error } = await supabase
        .from('farm_users')
        .select(`
          user_id,
          profiles!farm_users_user_id_profiles_fkey(full_name)
        `)
        .eq('farm_id', currentFarm.id)
        .eq('is_active', true);
      if (error) throw error;
      return data.map(fu => ({
        user_id: fu.user_id,
        full_name: (fu.profiles as { full_name: string | null } | null)?.full_name || 'Team Member',
      })) as TeamMember[];
    },
    enabled: !!currentFarm?.id,
  });
  const createMutation = useMutation({
    mutationFn: async () => {
      if (!currentFarm?.id || !user?.id) throw new Error('Missing farm or user');
      const { error } = await supabase.from('feed_water_stations').insert({
        farm_id: currentFarm.id,
        name,
        station_type: stationType,
        housing_id: housingId && housingId !== 'none' ? housingId : null,
        location_description: locationDescription || null,
        notes: notes || null,
        created_by_user_id: user.id,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['feed-water-stations'] });
      toast({ title: 'Station created', description: 'You can now generate a QR code for it.' });
      resetForm();
      setDialogOpen(false);
    },
    onError: (error) => {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    },
  });

  // Delete station mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('feed_water_stations').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['feed-water-stations'] });
      toast({ title: 'Station deleted' });
      setDeleteStation(null);
    },
    onError: (error) => {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    },
  });

  const resetForm = () => {
    setName('');
    setStationType('FEED');
    setHousingId('none');
    setLocationDescription('');
    setNotes('');
  };

  const handleGenerateQR = (station: Station) => {
    setSelectedStation(station);
    setQrDialogOpen(true);
  };

  const feedStations = stations.filter((s) => s.station_type === 'FEED');
  const waterStations = stations.filter((s) => s.station_type === 'WATER');

  if (!currentFarm) {
    return (
      <div className="p-6">
        <p className="text-muted-foreground">Please select a farm first.</p>
      </div>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Feed & Water Stations</h1>
          <p className="text-muted-foreground">
            Create stations and print QR codes for quick task completion
          </p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              Add Station
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add New Station</DialogTitle>
              <DialogDescription>
                Create a feed or water station. You can generate a printable QR code after creation.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="name">Station Name *</Label>
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Main Coop Feeder"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="type">Station Type *</Label>
                <Select value={stationType} onValueChange={(v) => setStationType(v as 'FEED' | 'WATER')}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="FEED">
                      <span className="flex items-center gap-2">
                        <Utensils className="h-4 w-4" /> Feed Station
                      </span>
                    </SelectItem>
                    <SelectItem value="WATER">
                      <span className="flex items-center gap-2">
                        <Droplets className="h-4 w-4" /> Water Station
                      </span>
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="housing">Associated Housing (optional)</Label>
                <Select value={housingId} onValueChange={setHousingId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select housing..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No housing</SelectItem>
                    {housing.map((h) => (
                      <SelectItem key={h.id} value={h.id}>
                        {h.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="location">Location Description</Label>
                <Input
                  id="location"
                  value={locationDescription}
                  onChange={(e) => setLocationDescription(e.target.value)}
                  placeholder="e.g., Inside main coop, left wall"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="notes">Notes</Label>
                <Textarea
                  id="notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Any additional notes..."
                  rows={2}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button onClick={() => createMutation.mutate()} disabled={!name || createMutation.isPending}>
                {createMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Create Station
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-2">
              <Utensils className="h-4 w-4" />
              Feed Stations
            </CardDescription>
            <CardTitle className="text-3xl">{feedStations.length}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-2">
              <Droplets className="h-4 w-4" />
              Water Stations
            </CardDescription>
            <CardTitle className="text-3xl">{waterStations.length}</CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Stations Grid */}
      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : stations.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <QrCode className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">No Stations Yet</h3>
            <p className="text-muted-foreground mb-4">
              Create feed and water stations to generate QR codes for quick task completion.
            </p>
            <Button onClick={() => setDialogOpen(true)}>
              <Plus className="h-4 w-4 mr-2" />
              Add Your First Station
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {stations.map((station) => (
            <Card key={station.id} className="relative group">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div
                      className={`p-2 rounded-lg ${
                        station.station_type === 'FEED'
                          ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'
                          : 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'
                      }`}
                    >
                      {station.station_type === 'FEED' ? (
                        <Utensils className="h-5 w-5" />
                      ) : (
                        <Droplets className="h-5 w-5" />
                      )}
                    </div>
                    <div>
                      <CardTitle className="text-base">{station.name}</CardTitle>
                      <Badge variant="outline" className="mt-1">
                        {station.station_type === 'FEED' ? 'Feed' : 'Water'}
                      </Badge>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="opacity-0 group-hover:opacity-100 transition-opacity text-destructive hover:text-destructive"
                    onClick={() => setDeleteStation(station)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {station.housing?.name && (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Building2 className="h-4 w-4" />
                    {station.housing.name}
                  </div>
                )}
                {station.location_description && (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <MapPin className="h-4 w-4" />
                    {station.location_description}
                  </div>
                )}
                {station.notes && (
                  <p className="text-sm text-muted-foreground line-clamp-2">{station.notes}</p>
                )}
                
                {/* User Assignment */}
                <div className="space-y-1.5">
                  <Label className="text-xs flex items-center gap-1">
                    <User className="h-3 w-3" />
                    Assigned To
                  </Label>
                  <Select
                    value={getAssignmentForStation(station.id) || 'none'}
                    onValueChange={(value) => 
                      upsertAssignment.mutate({ 
                        stationId: station.id, 
                        userId: value === 'none' ? null : value 
                      })
                    }
                  >
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue placeholder="Unassigned" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Unassigned</SelectItem>
                      {teamMembers.map((member) => (
                        <SelectItem key={member.user_id} value={member.user_id}>
                          {member.full_name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                
                {/* QR Code Button - shows different text based on whether QR exists */}
                <Button
                  variant="outline"
                  className="w-full mt-2"
                  onClick={() => handleGenerateQR(station)}
                >
                  <QrCode className="h-4 w-4 mr-2" />
                  {stationQRCodes[station.id] ? 'View/Print QR Code' : 'Generate QR Code'}
                </Button>

                {/* Edit Station Button */}
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-full"
                  onClick={() => setEditingStation(station)}
                >
                  <Camera className="h-4 w-4 mr-2" />
                  Manage Photos
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteStation} onOpenChange={(open) => !open && setDeleteStation(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Station?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete "{deleteStation?.name}" and any associated QR codes will stop working.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => deleteStation && deleteMutation.mutate(deleteStation.id)}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* QR Code Dialog */}
      {selectedStation && (
        <GenerateQRDialog
          open={qrDialogOpen}
          onOpenChange={setQrDialogOpen}
          assetType={selectedStation.station_type === 'FEED' ? 'FEED_STATION' : 'WATER_STATION'}
          assetId={selectedStation.id}
          defaultLabel={selectedStation.name}
        />
      )}

      {/* Station Media Dialog */}
      <Dialog open={!!editingStation} onOpenChange={(open) => !open && setEditingStation(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editingStation?.name}</DialogTitle>
            <DialogDescription>
              Add photos or videos for this {editingStation?.station_type?.toLowerCase()} station.
            </DialogDescription>
          </DialogHeader>
          {editingStation && (
            <StationMediaUpload
              stationId={editingStation.id}
              farmId={editingStation.farm_id}
              media={(editingStation.station_media || []) as StationMedia[]}
              onMediaChange={() => {
                queryClient.invalidateQueries({ queryKey: ['feed-water-stations'] });
              }}
            />
          )}
        </DialogContent>
      </Dialog>
      </div>
    </AppLayout>
  );
}
export { Stations };
