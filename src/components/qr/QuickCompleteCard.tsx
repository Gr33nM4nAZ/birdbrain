import { useState } from 'react';
import { CheckCircle2, Droplets, Utensils, Clock, User, Loader2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';

interface DutyMatch {
  id: string;
  dutyName: string;
  assignedToName?: string;
  isAssignedToCurrentUser: boolean;
  scheduledTime?: string;
  timeWindow?: string;
}

interface StationInfo {
  id: string;
  name: string;
  stationType: 'FEED' | 'WATER';
  locationDescription?: string;
}

interface QuickCompleteCardProps {
  stationInfo: StationInfo;
  matchedDuty: DutyMatch | null;
  onComplete: (notes?: string) => Promise<void>;
  onSkip: () => void;
  isLoading: boolean;
}

export function QuickCompleteCard({
  stationInfo,
  matchedDuty,
  onComplete,
  onSkip,
  isLoading,
}: QuickCompleteCardProps) {
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleComplete = async () => {
    setIsSubmitting(true);
    try {
      await onComplete(notes.trim() || undefined);
    } finally {
      setIsSubmitting(false);
    }
  };

  const StationIcon = stationInfo.stationType === 'WATER' ? Droplets : Utensils;
  const stationColor = stationInfo.stationType === 'WATER' ? 'text-blue-500' : 'text-amber-500';

  return (
    <Card className="max-w-md w-full mx-auto border-2 shadow-lg">
      <CardHeader className="text-center pb-4">
        <div className="flex justify-center mb-3">
          <div className={`p-4 rounded-full bg-muted ${stationColor}`}>
            <StationIcon className="h-10 w-10" />
          </div>
        </div>
        <CardTitle className="text-xl">
          {stationInfo.name}
        </CardTitle>
        {stationInfo.locationDescription && (
          <p className="text-sm text-muted-foreground mt-1">
            {stationInfo.locationDescription}
          </p>
        )}
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Matched Duty Info */}
        {matchedDuty ? (
          <div className="bg-muted/50 rounded-lg p-4 space-y-2">
            <div className="font-medium text-foreground">
              {matchedDuty.dutyName}
            </div>
            
            <div className="flex flex-wrap gap-2">
              {matchedDuty.isAssignedToCurrentUser ? (
                <Badge variant="default" className="gap-1">
                  <User className="h-3 w-3" />
                  Assigned to you
                </Badge>
              ) : matchedDuty.assignedToName ? (
                <Badge variant="secondary" className="gap-1">
                  <User className="h-3 w-3" />
                  {matchedDuty.assignedToName}
                </Badge>
              ) : (
                <Badge variant="outline" className="gap-1">
                  <User className="h-3 w-3" />
                  Unassigned
                </Badge>
              )}
              
              {(matchedDuty.scheduledTime || matchedDuty.timeWindow) && (
                <Badge variant="outline" className="gap-1">
                  <Clock className="h-3 w-3" />
                  {matchedDuty.scheduledTime || matchedDuty.timeWindow}
                </Badge>
              )}
            </div>
          </div>
        ) : (
          <div className="bg-muted/50 rounded-lg p-4 text-center">
            <p className="text-sm text-muted-foreground">
              No scheduled duty found for this time.
            </p>
            <p className="text-sm text-muted-foreground mt-1">
              Your check will still be recorded!
            </p>
          </div>
        )}

        {/* Notes Field */}
        <div className="space-y-2">
          <label htmlFor="notes" className="text-sm font-medium text-foreground">
            Anything noteworthy? <span className="text-muted-foreground">(optional)</span>
          </label>
          <Textarea
            id="notes"
            placeholder="e.g., Feeder was nearly empty, refilled completely..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="min-h-[80px] text-base"
            disabled={isSubmitting || isLoading}
          />
        </div>

        {/* Complete Button - Extra Large for Mobile */}
        <Button
          onClick={handleComplete}
          disabled={isSubmitting || isLoading}
          className="w-full h-16 text-lg font-semibold gap-2"
          size="lg"
        >
          {isSubmitting || isLoading ? (
            <>
              <Loader2 className="h-6 w-6 animate-spin" />
              Completing...
            </>
          ) : (
            <>
              <CheckCircle2 className="h-6 w-6" />
              {matchedDuty ? 'Complete Duty' : 'Record Check'}
            </>
          )}
        </Button>

        {/* Skip/Cancel Option */}
        <Button
          variant="ghost"
          onClick={onSkip}
          disabled={isSubmitting || isLoading}
          className="w-full text-muted-foreground"
        >
          Cancel
        </Button>
      </CardContent>
    </Card>
  );
}

export type { DutyMatch, StationInfo };
