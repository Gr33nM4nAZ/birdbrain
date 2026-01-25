import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Loader2, QrCode, AlertCircle } from 'lucide-react';
import { useQRCodes, QRCode as QRCodeType } from '@/hooks/useQRCodes';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

export default function ScanHandler() {
  const { codeData } = useParams<{ codeData: string }>();
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const { resolveQRCode } = useQRCodes();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [qrCode, setQRCode] = useState<QRCodeType | null>(null);

  useEffect(() => {
    if (authLoading) return;

    if (!codeData) {
      setError('Invalid QR code');
      setLoading(false);
      return;
    }

    handleScan();
  }, [codeData, authLoading]);

  const handleScan = async () => {
    if (!codeData) return;

    setLoading(true);
    const code = await resolveQRCode(codeData);

    if (!code) {
      setError('QR code not found or expired');
      setLoading(false);
      return;
    }

    setQRCode(code);
    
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
        // Quick complete - mark feeding/watering duty as done
        navigate(`/duties?action=quick-complete&station=${code.asset_type.toLowerCase()}&id=${code.asset_id}`);
        break;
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
