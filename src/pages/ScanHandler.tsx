import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Loader2, QrCode, AlertCircle, CheckCircle2 } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { getFarmToday } from '@/lib/farmDateUtils';
import { useQRCodes, QRCode as QRCodeType } from '@/hooks/useQRCodes';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { QuickCompleteCard, DutyMatch, StationInfo } from '@/components/qr/QuickCompleteCard';
import confetti from 'canvas-confetti';

type ScanMode = 'loading' | 'confirm' | 'success' | 'error';

interface DutyInstanceWithDetails {
  id: string;
  scheduled_time: string | null;
  assigned_to_user_id: string | null;
  status: string;
  related_housing_id: string | null;
  related_station_id: string | null;
  farm_duties: {
    id: string;
    custom_name: string | null;
    duty_category: string;
    time_window_start: string | null;
    time_window_end: string | null;
  };
  assigned_user?: {
    full_name: string | null;
  } | null;
}

// Helper to get or create a feed/water duty for a farm
const getOrCreateFeedWaterDuty = async (farmId: string): Promise<string | null> => {
  // Try to find an existing daily feed/water duty
  const { data: existingDuty } = await supabase
    .from('farm_duties')
    .select('id')
    .eq('farm_id', farmId)
    .eq('duty_category', 'daily')
    .eq('is_active', true)
    .limit(1)
    .maybeSingle();

  if (existingDuty) {
    return existingDuty.id;
  }

  // Get farm owner to create duty
  const { data: farm } = await supabase
    .from('farms')
    .select('owner_user_id')
    .eq('id', farmId)
    .single();

  if (!farm) return null;

  // Create a default duty
  const { data: newDuty, error } = await supabase
    .from('farm_duties')
    .insert({
      farm_id: farmId,
      custom_name: 'Daily Feed & Water',
      description: 'Check and refill feed and water stations',
      duty_category: 'daily',
      is_recurring: true,
      recurrence_pattern: 'daily',
      is_active: true,
      created_by_user_id: farm.owner_user_id,
      point_value: 5,
    })
    .select('id')
    .single();

  if (error) {
    console.error('Error creating farm duty:', error);
    return null;
  }

  return newDuty?.id || null;
};

// Helper to get or create an egg collection duty for a farm
const getOrCreateEggCollectionDuty = async (farmId: string, housingId: string): Promise<string | null> => {
  // Try to find an existing egg collection duty for this housing
  const { data: existingDuty } = await supabase
    .from('farm_duties')
    .select('id')
    .eq('farm_id', farmId)
    .eq('duty_category', 'egg_collection')
    .eq('is_active', true)
    .limit(1)
    .maybeSingle();

  if (existingDuty) {
    return existingDuty.id;
  }

  // Also check for duties with "egg" in the name
  const { data: namedDuty } = await supabase
    .from('farm_duties')
    .select('id')
    .eq('farm_id', farmId)
    .ilike('custom_name', '%egg%')
    .eq('is_active', true)
    .limit(1)
    .maybeSingle();

  if (namedDuty) {
    return namedDuty.id;
  }

  // Get farm owner to create duty
  const { data: farm } = await supabase
    .from('farms')
    .select('owner_user_id')
    .eq('id', farmId)
    .single();

  if (!farm) return null;

  // Create a default egg collection duty
  const { data: newDuty, error } = await supabase
    .from('farm_duties')
    .insert({
      farm_id: farmId,
      custom_name: 'Egg Collection',
      description: 'Collect eggs from nesting boxes',
      duty_category: 'egg_collection',
      is_recurring: true,
      recurrence_pattern: 'daily',
      is_active: true,
      created_by_user_id: farm.owner_user_id,
      point_value: 10,
    })
    .select('id')
    .single();

  if (error) {
    console.error('Error creating egg collection duty:', error);
    return null;
  }

  return newDuty?.id || null;
};

export default function ScanHandler() {
  const { codeData } = useParams<{ codeData: string }>();
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const { resolveQRCode } = useQRCodes();
  
  const [mode, setMode] = useState<ScanMode>('loading');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [stationInfo, setStationInfo] = useState<StationInfo | null>(null);
  const [matchedDuty, setMatchedDuty] = useState<DutyMatch | null>(null);
  const [qrCode, setQrCode] = useState<QRCodeType | null>(null);

  useEffect(() => {
    if (authLoading) return;

    if (!codeData) {
      setError('Invalid QR code');
      setMode('error');
      return;
    }

    handleScan();
  }, [codeData, authLoading]);

  const findMatchingDuty = async (
    code: QRCodeType,
    userId: string
  ): Promise<{ duty: DutyMatch | null; rawDuty: DutyInstanceWithDetails | null }> => {
    // Get farm timezone for accurate "today"
    const { data: farmData } = await supabase.from('farms').select('timezone').eq('id', code.farm_id).maybeSingle();
    const today = getFarmToday(farmData?.timezone);
    const now = new Date();
    const currentHour = now.getHours();

    // Get station info first
    const { data: station } = await supabase
      .from('feed_water_stations')
      .select('id, name, housing_id')
      .eq('id', code.asset_id)
      .maybeSingle();

    // Query for pending daily duties for today
    // First try to find duties specifically for this station
    let query = supabase
      .from('duty_instances')
      .select(`
        id,
        scheduled_time,
        assigned_to_user_id,
        status,
        related_housing_id,
        related_station_id,
        farm_duties!inner(
          id,
          custom_name,
          duty_category,
          time_window_start,
          time_window_end
        )
      `)
      .eq('farm_id', code.farm_id)
      .eq('scheduled_for_date', today)
      .eq('status', 'pending')
      .eq('farm_duties.duty_category', 'daily');

    // Filter by station ID first, fallback to housing
    if (station?.id) {
      // Try station-specific duties first, then housing-based
      query = query.or(`related_station_id.eq.${station.id},related_housing_id.eq.${station.housing_id}`);
    }

    const { data: duties, error: queryError } = await query;

    if (queryError || !duties || duties.length === 0) {
      return { duty: null, rawDuty: null };
    }

    // Score and rank duties
    const scoredDuties = duties.map((duty: any) => {
      let score = 0;
      const farmDuty = duty.farm_duties;

      // Priority 1: Assigned to current user (highest priority)
      if (duty.assigned_to_user_id === userId) {
        score += 100;
      }

      // Priority 2: Time window matching
      if (farmDuty.time_window_start && farmDuty.time_window_end) {
        const startHour = parseInt(farmDuty.time_window_start.split(':')[0], 10);
        const endHour = parseInt(farmDuty.time_window_end.split(':')[0], 10);
        
        if (currentHour >= startHour && currentHour <= endHour) {
          score += 50; // Within time window
        }
      } else if (duty.scheduled_time) {
        const scheduledHour = parseInt(duty.scheduled_time.split(':')[0], 10);
        const hourDiff = Math.abs(currentHour - scheduledHour);
        
        if (hourDiff <= 2) {
          score += 40; // Within 2 hours of scheduled time
        } else if (hourDiff <= 4) {
          score += 20; // Within 4 hours
        }
      } else {
        // No specific time - check if morning/afternoon matches
        const isMorning = currentHour < 12;
        // Default morning duties get priority in morning, etc.
        score += 10;
      }

      // Priority 3: Housing match (if station has housing)
      if (station?.housing_id && duty.related_housing_id === station.housing_id) {
        score += 30;
      }

      // Priority 4: Unassigned duties are available to anyone
      if (!duty.assigned_to_user_id) {
        score += 5;
      }

      return { duty, score };
    });

    // Sort by score descending
    scoredDuties.sort((a, b) => b.score - a.score);

    const bestMatch = scoredDuties[0]?.duty as DutyInstanceWithDetails;
    
    if (!bestMatch) {
      return { duty: null, rawDuty: null };
    }

    // Fetch assigned user name if assigned
    let assignedUserName: string | null = null;
    if (bestMatch.assigned_to_user_id) {
      const { data: profile } = await supabase
        .from('profiles')
        .select('full_name')
        .eq('id', bestMatch.assigned_to_user_id)
        .maybeSingle();
      assignedUserName = profile?.full_name || null;
    }

    // Format time window for display
    let timeWindow: string | undefined;
    const farmDuty = bestMatch.farm_duties;
    if (farmDuty.time_window_start && farmDuty.time_window_end) {
      timeWindow = `${farmDuty.time_window_start} - ${farmDuty.time_window_end}`;
    } else if (bestMatch.scheduled_time) {
      timeWindow = bestMatch.scheduled_time;
    }

    return {
      duty: {
        id: bestMatch.id,
        dutyName: farmDuty.custom_name || 'Daily Check',
        assignedToName: assignedUserName || undefined,
        isAssignedToCurrentUser: bestMatch.assigned_to_user_id === userId,
        scheduledTime: bestMatch.scheduled_time || undefined,
        timeWindow,
      },
      rawDuty: bestMatch,
    };
  };

  const handleQuickComplete = async (notes?: string) => {
    if (!user?.id || !qrCode) {
      setError('Please sign in to complete tasks');
      setMode('error');
      return;
    }

    try {
      if (matchedDuty) {
        // Complete the matched duty
        const { error: updateError } = await supabase
          .from('duty_instances')
          .update({
            status: 'completed',
            completed_at: new Date().toISOString(),
            completed_by_user_id: user.id,
            notes: notes 
              ? `QR scan: ${notes}` 
              : `Quick-completed via QR scan at ${stationInfo?.name || 'station'}`,
          })
          .eq('id', matchedDuty.id);

        if (updateError) throw updateError;

        // Log the completion
        await supabase.from('duty_completion_logs').insert({
          instance_id: matchedDuty.id,
          farm_id: qrCode.farm_id,
          user_id: user.id,
          action: 'completed',
          notes: notes || `QR scan completion at ${stationInfo?.name || 'station'}`,
        });
      } else {
        // No duty found - auto-create and complete a duty instance
        // First, get or create a farm duty for this type of task
        const dutyId = await getOrCreateFeedWaterDuty(qrCode.farm_id);
        
        if (dutyId) {
          const { data: newDuty, error: createError } = await supabase
            .from('duty_instances')
            .insert({
              farm_id: qrCode.farm_id,
              duty_id: dutyId,
              related_station_id: stationInfo.id,
              scheduled_for_date: getFarmToday(null), // Will use default timezone
              status: 'completed',
              completed_at: new Date().toISOString(),
              completed_by_user_id: user.id,
              notes: notes 
                ? `QR scan: ${notes}` 
                : `Station checked via QR scan`,
            })
            .select('id')
            .single();
          
          if (createError) {
            console.error('Error creating duty instance:', createError);
          }
          // Note: Completion log is now handled by database trigger (handle_duty_insert_completed)
        }
      }

      // Trigger confetti!
      confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.6 },
      });

      setSuccess(
        matchedDuty 
          ? `✓ Duty Completed!\n${stationInfo?.name || 'Station'} checked.`
          : `✓ Station Checked\n${stationInfo?.name || 'Station'} recorded.`
      );
      setMode('success');

      toast({
        title: matchedDuty ? '✓ Duty Completed!' : '✓ Station Checked',
        description: matchedDuty 
          ? `Great job completing ${matchedDuty.dutyName}!`
          : 'Your check has been recorded.',
      });

      // Redirect after a moment
      setTimeout(() => navigate('/duties'), 2000);
    } catch (err: any) {
      console.error('Quick complete error:', err);
      setError(err.message || 'Failed to complete task');
      setMode('error');
    }
  };

  const handleScan = async () => {
    if (!codeData) return;

    setMode('loading');
    const code = await resolveQRCode(codeData);

    if (!code) {
      setError('QR code not found or expired');
      setMode('error');
      return;
    }

    setQrCode(code);

    // Route based on asset type
    switch (code.asset_type) {
      case 'FEED_STATION':
      case 'WATER_STATION':
        // Show confirmation UI for feed/water stations
        await handleStationScan(code);
        break;
      case 'EGG_COLLECTION':
        // Smart egg collection flow - find or create duty
        await handleEggCollectionScan(code);
        break;
      case 'NESTING_BOX':
        navigate(`/duties?action=egg-collection&nesting_box=${code.asset_id}`);
        break;
      case 'HOUSING':
        navigate(`/housing?id=${code.asset_id}&action=quick-task`);
        break;
      case 'BIRD':
        navigate(`/birds/${code.asset_id}?action=health-check`);
        break;
      case 'FLOCK':
        navigate(`/flocks?id=${code.asset_id}`);
        break;
      case 'INCUBATOR':
        navigate(`/incubators?id=${code.asset_id}&action=check`);
        break;
      case 'BROODER':
        navigate(`/brooders?id=${code.asset_id}&action=check`);
        break;
      default:
        navigate('/dashboard');
    }
  };

  // Handle EGG_COLLECTION QR scan - smart duty matching
  const handleEggCollectionScan = async (code: QRCodeType) => {
    if (!user?.id) {
      setError('Please sign in to collect eggs');
      setMode('error');
      return;
    }

    try {
      // Get farm timezone for accurate "today"
      const { data: farmData } = await supabase.from('farms').select('timezone').eq('id', code.farm_id).maybeSingle();
      const today = getFarmToday(farmData?.timezone);
      const housingId = code.asset_id;

      // 1. Search for pending egg collection duties for this housing today
      const { data: duties, error: queryError } = await supabase
        .from('duty_instances')
        .select(`
          id,
          scheduled_time,
          assigned_to_user_id,
          status,
          related_housing_id,
          farm_duties!inner(
            id,
            custom_name,
            duty_category
          )
        `)
        .eq('farm_id', code.farm_id)
        .eq('scheduled_for_date', today)
        .eq('status', 'pending')
        .eq('related_housing_id', housingId)
        .order('scheduled_time', { ascending: true, nullsFirst: false });

      if (queryError) {
        console.error('Error finding egg duties:', queryError);
      }

      // Also check for duties without housing filter that match egg_collection category
      const { data: generalDuties } = await supabase
        .from('duty_instances')
        .select(`
          id,
          scheduled_time,
          assigned_to_user_id,
          status,
          related_housing_id,
          farm_duties!inner(
            id,
            custom_name,
            duty_category
          )
        `)
        .eq('farm_id', code.farm_id)
        .eq('scheduled_for_date', today)
        .eq('status', 'pending')
        .is('related_housing_id', null)
        .or(`farm_duties.duty_category.eq.egg_collection,farm_duties.custom_name.ilike.%egg%`)
        .order('scheduled_time', { ascending: true, nullsFirst: false });

      // Combine and filter
      const allDuties = [...(duties || []), ...(generalDuties || [])].filter((d: any) => 
        d.farm_duties?.duty_category === 'egg_collection' || 
        d.farm_duties?.custom_name?.toLowerCase().includes('egg')
      );

      // 2. Prioritize: assigned to user > unassigned > oldest
      let bestDuty: any = null;
      if (allDuties.length > 0) {
        // First: assigned to current user
        bestDuty = allDuties.find((d: any) => d.assigned_to_user_id === user.id);
        // Second: unassigned
        if (!bestDuty) bestDuty = allDuties.find((d: any) => !d.assigned_to_user_id);
        // Third: oldest
        if (!bestDuty) bestDuty = allDuties[0];
      }

      if (bestDuty) {
        // Navigate to existing duty
        navigate(`/duties/${bestDuty.id}`);
      } else {
        // Auto-create a new egg collection duty instance
        const dutyId = await getOrCreateEggCollectionDuty(code.farm_id, housingId);
        
        if (dutyId) {
          // Create new duty instance
          const { data: newInstance, error: createError } = await supabase
            .from('duty_instances')
            .insert({
              farm_id: code.farm_id,
              duty_id: dutyId,
              related_housing_id: housingId,
              scheduled_for_date: today,
              status: 'pending',
            })
            .select('id')
            .single();
          
          if (createError) {
            console.error('Error creating duty instance:', createError);
            setError('Failed to create egg collection task');
            setMode('error');
            return;
          }

          if (newInstance) {
            toast({
              title: '🥚 Egg Collection Started',
              description: 'Created a new collection task for today',
            });
            navigate(`/duties/${newInstance.id}`);
          }
        } else {
          // Fallback: navigate to duties page with egg collection action
          navigate(`/duties?action=egg-collection&housing=${housingId}`);
        }
      }
    } catch (err: any) {
      console.error('Egg collection scan error:', err);
      setError(err.message || 'Failed to process egg collection scan');
      setMode('error');
    }
  };

  const handleStationScan = async (code: QRCodeType) => {
    if (!user?.id) {
      setError('Please sign in to complete tasks');
      setMode('error');
      return;
    }

    try {
      // Fetch station info
      const { data: station } = await supabase
        .from('feed_water_stations')
        .select('id, name, station_type, location_description')
        .eq('id', code.asset_id)
        .maybeSingle();

      if (!station) {
        setError('Station not found');
        setMode('error');
        return;
      }

      setStationInfo({
        id: station.id,
        name: station.name,
        stationType: station.station_type as 'FEED' | 'WATER',
        locationDescription: station.location_description || undefined,
      });

      // Find matching duty using smart matching
      const { duty } = await findMatchingDuty(code, user.id);
      setMatchedDuty(duty);

      // Show confirmation UI
      setMode('confirm');
    } catch (err: any) {
      console.error('Station scan error:', err);
      setError(err.message || 'Failed to process scan');
      setMode('error');
    }
  };

  // Loading state
  if (mode === 'loading' || authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-12 w-12 animate-spin text-primary" />
          <p className="text-muted-foreground">Processing QR code...</p>
        </div>
      </div>
    );
  }

  // Confirmation mode - show QuickCompleteCard
  if (mode === 'confirm' && stationInfo) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <QuickCompleteCard
          stationInfo={stationInfo}
          matchedDuty={matchedDuty}
          onComplete={handleQuickComplete}
          onSkip={() => navigate('/duties')}
          isLoading={false}
        />
      </div>
    );
  }

  // Success state
  if (mode === 'success') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="max-w-md w-full">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-green-600 dark:text-green-400">
              <CheckCircle2 className="h-6 w-6" />
              Success!
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-muted-foreground whitespace-pre-line">{success}</p>
            <Button onClick={() => navigate('/duties')} className="w-full">
              Go to Duties
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Error state
  if (mode === 'error') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="max-w-md w-full">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-destructive">
              <AlertCircle className="h-5 w-5" />
              QR Code Error
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-muted-foreground">{error}</p>
            {!user ? (
              <div className="space-y-2">
                <p className="text-sm">Please sign in to use QR code features.</p>
                <Button onClick={() => {
                  // Store the current scan URL so we can return after auth
                  localStorage.setItem('birdbrain_return_to', `/scan/${codeData}`);
                  navigate('/auth');
                }}>Sign In</Button>
              </div>
            ) : (
              <Button onClick={() => navigate('/dashboard')}>Go to Dashboard</Button>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  // Default redirecting state
  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="flex flex-col items-center gap-4">
        <QrCode className="h-12 w-12 text-primary" />
        <p className="text-muted-foreground">Redirecting...</p>
      </div>
    </div>
  );
}
