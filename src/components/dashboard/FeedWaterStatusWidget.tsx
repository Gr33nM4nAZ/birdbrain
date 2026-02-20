import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getFarmToday } from '@/lib/farmDateUtils';
import { supabase } from '@/integrations/supabase/client';
import { useFarm } from '@/hooks/useFarm';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Droplets, Utensils, QrCode, ArrowRight, CheckCircle2, Clock } from 'lucide-react';

interface StationStatus {
  id: string;
  name: string;
  station_type: 'FEED' | 'WATER';
  housing_name: string | null;
  completedToday: boolean;
  lastScanTime: string | null;
  lastScanUser: string | null;
}

interface FeedWaterStats {
  totalStations: number;
  feedStations: number;
  waterStations: number;
  feedCompleted: number;
  waterCompleted: number;
  stations: StationStatus[];
}

export function FeedWaterStatusWidget() {
  const { currentFarm } = useFarm();
  const [stats, setStats] = useState<FeedWaterStats>({
    totalStations: 0,
    feedStations: 0,
    waterStations: 0,
    feedCompleted: 0,
    waterCompleted: 0,
    stations: [],
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchStatus() {
      if (!currentFarm) {
        setLoading(false);
        return;
      }

      const today = getFarmToday(currentFarm.timezone);

      // Fetch stations
      const { data: stations } = await supabase
        .from('feed_water_stations')
        .select(`
          id,
          name,
          station_type,
          housing_id,
          housing:housing_id(name)
        `)
        .eq('farm_id', currentFarm.id);

      if (!stations || stations.length === 0) {
        setStats({
          totalStations: 0,
          feedStations: 0,
          waterStations: 0,
          feedCompleted: 0,
          waterCompleted: 0,
          stations: [],
        });
        setLoading(false);
        return;
      }

      // Fetch today's completed duties that match these stations (by station_id or housing_id)
      const { data: completedDuties } = await supabase
        .from('duty_instances')
        .select(`
          id,
          related_housing_id,
          related_station_id,
          completed_at,
          completed_by_user_id,
          notes,
          farm_duties!inner(duty_category)
        `)
        .eq('farm_id', currentFarm.id)
        .eq('scheduled_for_date', today)
        .eq('status', 'completed')
        .eq('farm_duties.duty_category', 'daily');

      // Map stations to their completion status
      const stationStatuses: StationStatus[] = stations.map((station) => {
        const housingData = station.housing as { name: string } | null;
        // Match by station ID first, then fall back to housing ID
        const matchingDuty = completedDuties?.find(
          (d) => d.related_station_id === station.id || 
                 (d.related_housing_id === station.housing_id && station.housing_id)
        );
        
        return {
          id: station.id,
          name: station.name,
          station_type: station.station_type as 'FEED' | 'WATER',
          housing_name: housingData?.name || null,
          completedToday: !!matchingDuty,
          lastScanTime: matchingDuty?.completed_at || null,
          lastScanUser: null, // Could fetch user name if needed
        };
      });

      const feedStations = stationStatuses.filter(s => s.station_type === 'FEED');
      const waterStations = stationStatuses.filter(s => s.station_type === 'WATER');

      setStats({
        totalStations: stations.length,
        feedStations: feedStations.length,
        waterStations: waterStations.length,
        feedCompleted: feedStations.filter(s => s.completedToday).length,
        waterCompleted: waterStations.filter(s => s.completedToday).length,
        stations: stationStatuses,
      });
      setLoading(false);
    }

    fetchStatus();
  }, [currentFarm]);

  if (loading || stats.totalStations === 0) {
    return null;
  }

  const feedProgress = stats.feedStations > 0 
    ? (stats.feedCompleted / stats.feedStations) * 100 
    : 0;
  const waterProgress = stats.waterStations > 0 
    ? (stats.waterCompleted / stats.waterStations) * 100 
    : 0;
  const overallProgress = stats.totalStations > 0
    ? ((stats.feedCompleted + stats.waterCompleted) / stats.totalStations) * 100
    : 0;

  const allComplete = overallProgress === 100;

  return (
    <Card className={`shadow-warm ${allComplete ? 'border-farm-green/30 bg-gradient-to-r from-farm-green/5 to-transparent' : 'border-farm-sky/20 bg-gradient-to-r from-farm-sky/5 to-farm-gold/5'}`}>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="font-heading flex items-center gap-2">
            <QrCode className="h-5 w-5 text-primary" />
            Today's Feed & Water
          </CardTitle>
          {allComplete ? (
            <Badge className="bg-farm-green text-white">
              <CheckCircle2 className="h-3 w-3 mr-1" />
              All Complete
            </Badge>
          ) : (
            <Badge variant="outline" className="text-muted-foreground">
              <Clock className="h-3 w-3 mr-1" />
              {stats.feedCompleted + stats.waterCompleted}/{stats.totalStations} Done
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Progress Bars */}
        <div className="grid gap-4 sm:grid-cols-2">
          {/* Feed Status */}
          {stats.feedStations > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2 font-medium">
                  <Utensils className="h-4 w-4 text-farm-gold" />
                  Feeding
                </span>
                <span className="text-muted-foreground">
                  {stats.feedCompleted}/{stats.feedStations}
                </span>
              </div>
              <Progress 
                value={feedProgress} 
                className="h-2 bg-farm-gold/20"
              />
            </div>
          )}

          {/* Water Status */}
          {stats.waterStations > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2 font-medium">
                  <Droplets className="h-4 w-4 text-farm-sky" />
                  Watering
                </span>
                <span className="text-muted-foreground">
                  {stats.waterCompleted}/{stats.waterStations}
                </span>
              </div>
              <Progress 
                value={waterProgress} 
                className="h-2 bg-farm-sky/20"
              />
            </div>
          )}
        </div>

        {/* Station List (show up to 4) */}
        <div className="grid gap-2 sm:grid-cols-2">
          {stats.stations.slice(0, 4).map((station) => (
            <div 
              key={station.id}
              className={`flex items-center gap-2 p-2 rounded-md text-sm ${
                station.completedToday 
                  ? 'bg-farm-green/10 text-farm-green' 
                  : 'bg-muted/50 text-muted-foreground'
              }`}
            >
              {station.station_type === 'FEED' ? (
                <Utensils className="h-3.5 w-3.5" />
              ) : (
                <Droplets className="h-3.5 w-3.5" />
              )}
              <span className="truncate flex-1">{station.name}</span>
              {station.completedToday ? (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <Clock className="h-3.5 w-3.5 shrink-0" />
              )}
            </div>
          ))}
        </div>

        {/* Actions */}
        <div className="flex gap-2 pt-2">
          <Button asChild variant="outline" size="sm">
            <Link to="/stations">
              Manage Stations
              <ArrowRight className="h-3 w-3 ml-1" />
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link to="/duties">
              View Duties
              <ArrowRight className="h-3 w-3 ml-1" />
            </Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
