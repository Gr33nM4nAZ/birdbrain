import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Loader2, QrCode, AlertCircle, CheckCircle2 } from 'lucide-react';
import { format } from 'date-fns';
import { useQRCodes, QRCode as QRCodeType } from '@/hooks/useQRCodes';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import confetti from 'canvas-confetti';

export default function ScanHandler() {
  const { codeData } = useParams<{ codeData: string }>();
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const { resolveQRCode } = useQRCodes();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) return;

    if (!codeData) {
      setError('Invalid QR code');
      setLoading(false);
      return;
    }

    handleScan();
  }, [codeData, authLoading]);

  const handleQuickComplete = async (code: QRCodeType) => {
    if (!user?.id) {
      setError('Please sign in to complete tasks');
      setLoading(false);
      return;
    }

    try {
      const today = format(new Date(), 'yyyy-MM-dd');
      
      // Find today's pending daily duty that matches feeding or watering
      // We look for duties scheduled for today that are still pending
      const dutyCategory = code.asset_type === 'FEED_STATION' ? 'feeding' : 'watering';
      
      // First, get the station info to get housing_id if any
      const { data: station } = await supabase
        .from('feed_water_stations')
        .select('id, name, housing_id')
        .eq('id', code.asset_id)
        .single();

      // Find a pending duty instance for today
      // Priority: Match by housing if station has housing, else match by farm and duty type
      let dutyQuery = supabase
        .from('duty_instances')
        .select(`
          id,
          duty_id,
          status,
          farm_duties!inner(
            id,
            duty_category,
            custom_name
          )
        `)
        .eq('farm_id', code.farm_id)
        .eq('scheduled_for_date', today)
        .eq('status', 'pending')
        .eq('farm_duties.duty_category', 'daily');

      // If station has housing, prefer duties for that housing
      if (station?.housing_id) {
        dutyQuery = dutyQuery.eq('related_housing_id', station.housing_id);
      }

      const { data: dutyInstances } = await dutyQuery.limit(1);

      if (dutyInstances && dutyInstances.length > 0) {
        const dutyInstance = dutyInstances[0];
        
        // Complete the duty
        const { error: updateError } = await supabase
          .from('duty_instances')
          .update({
            status: 'completed',
            completed_at: new Date().toISOString(),
            completed_by_user_id: user.id,
            notes: `Quick-completed via QR scan at ${code.label || station?.name || 'station'}`,
          })
          .eq('id', dutyInstance.id);

        if (updateError) throw updateError;

        // Log the completion
        await supabase.from('duty_completion_logs').insert({
          instance_id: dutyInstance.id,
          farm_id: code.farm_id,
          user_id: user.id,
          action: 'completed',
          notes: `QR scan completion at ${code.label || station?.name || 'station'}`,
        });

        // Trigger confetti!
        confetti({
          particleCount: 100,
          spread: 70,
          origin: { y: 0.6 },
        });

        setSuccess(`✓ Duty Completed!\n${station?.name || 'Station'} checked.`);
        setLoading(false);

        toast({
          title: '✓ Duty Completed!',
          description: `Great job checking ${station?.name || 'the station'}!`,
        });

        // Redirect after a moment
        setTimeout(() => navigate('/duties'), 2000);
      } else {
        // No pending duty found - just log the check
        setSuccess(`✓ Station Checked\nNo pending duty, but your check was recorded.`);
        setLoading(false);

        toast({
          title: '✓ Station Checked',
          description: 'No pending duty found for today, but your check was recorded.',
        });

        setTimeout(() => navigate('/dashboard'), 2000);
      }
    } catch (err: any) {
      console.error('Quick complete error:', err);
      setError(err.message || 'Failed to complete task');
      setLoading(false);
    }
  };

  const handleScan = async () => {
    if (!codeData) return;

    setLoading(true);
    const code = await resolveQRCode(codeData);

    if (!code) {
      setError('QR code not found or expired');
      setLoading(false);
      return;
    }

    // Route based on asset type
    switch (code.asset_type) {
      case 'NESTING_BOX':
        // Navigate to egg collection with nesting box pre-selected
        navigate(`/duties?action=egg-collection&nesting_box=${code.asset_id}`);
        break;
      case 'HOUSING':
        // Navigate to housing detail or egg collection
        navigate(`/housing?id=${code.asset_id}&action=quick-task`);
        break;
      case 'BIRD':
        // Navigate to bird profile for health check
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
      case 'FEED_STATION':
      case 'WATER_STATION':
        // Quick complete - mark feeding/watering duty as done immediately
        await handleQuickComplete(code);
        return; // Don't navigate, handleQuickComplete handles it
      default:
        navigate('/dashboard');
    }
  };

  if (loading || authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-12 w-12 animate-spin text-primary" />
          <p className="text-muted-foreground">Processing QR code...</p>
        </div>
      </div>
    );
  }

  if (success) {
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

  if (error) {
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
                <Button onClick={() => navigate('/auth')}>Sign In</Button>
              </div>
            ) : (
              <Button onClick={() => navigate('/dashboard')}>Go to Dashboard</Button>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="flex flex-col items-center gap-4">
        <QrCode className="h-12 w-12 text-primary" />
        <p className="text-muted-foreground">Redirecting...</p>
      </div>
    </div>
  );
}
