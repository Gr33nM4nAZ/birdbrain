import { WifiOff, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function OfflineFallback() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-6 text-center gap-6">
      <div className="rounded-full bg-amber-500/20 p-6">
        <WifiOff className="h-12 w-12 text-amber-600" />
      </div>
      <div className="space-y-2">
        <h1 className="text-2xl font-bold text-foreground">You're Offline</h1>
        <p className="text-muted-foreground max-w-sm">
          Please connect to the internet to sign in. Once signed in, you'll be able to use BirdBrain offline for duties like egg collection and candling.
        </p>
      </div>
      <Button
        variant="outline"
        onClick={() => window.location.reload()}
        className="gap-2"
      >
        <RefreshCw className="h-4 w-4" />
        Try Again
      </Button>
    </div>
  );
}
