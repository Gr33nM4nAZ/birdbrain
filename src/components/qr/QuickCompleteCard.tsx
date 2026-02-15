import { useState, useCallback } from 'react';
import { CheckCircle2, Droplets, Utensils, Clock, User, Loader2, Mic, MicOff } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { useElevenLabsVoice } from '@/hooks/useElevenLabsVoice';
import { ElevenLabsBadge } from '@/components/ElevenLabsBadge';
import { cn } from '@/lib/utils';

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
  
  // Use ElevenLabs for voice transcription
  const handleVoiceTranscript = useCallback((text: string) => {
    setNotes(prev => {
      const separator = prev && !prev.endsWith(' ') ? ' ' : '';
      return prev + separator + text;
    });
  }, []);

  const {
    isListening,
    isConnecting,
    error: voiceError,
    startListening,
    stopListening,
    partialTranscript,
  } = useElevenLabsVoice({ onTranscript: handleVoiceTranscript });

  const handleComplete = async () => {
    setIsSubmitting(true);
    try {
      await onComplete(notes.trim() || undefined);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleMicToggle = () => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  };

  const StationIcon = stationInfo.stationType === 'WATER' ? Droplets : Utensils;
  const stationColor = stationInfo.stationType === 'WATER' ? 'text-blue-500' : 'text-amber-500';

  // Show partial transcript while listening
  const displayNotes = isListening && partialTranscript 
    ? notes + (notes && !notes.endsWith(' ') ? ' ' : '') + partialTranscript
    : notes;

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

        {/* Notes Field with Voice Input */}
        <div className="space-y-2">
          <label htmlFor="notes" className="text-sm font-medium text-foreground">
            Anything noteworthy? <span className="text-muted-foreground">(optional)</span>
          </label>
          <div className="flex gap-2">
            <Textarea
              id="notes"
              placeholder={isListening ? "Listening..." : "e.g., Feeder was nearly empty, refilled completely..."}
              value={displayNotes}
              onChange={(e) => setNotes(e.target.value)}
              className={cn(
                "min-h-[80px] text-base flex-1",
                isListening && "border-destructive ring-1 ring-destructive"
              )}
              disabled={isSubmitting || isLoading}
            />
            <Button
              type="button"
              variant={isListening ? "destructive" : "outline"}
              size="icon"
              onClick={handleMicToggle}
              disabled={isSubmitting || isLoading || isConnecting}
              className={cn(
                "h-[80px] w-14 shrink-0",
                isListening && "animate-pulse"
              )}
              aria-label={isListening ? "Stop listening" : "Start voice input"}
            >
              {isConnecting ? (
                <Loader2 className="h-6 w-6 animate-spin" />
              ) : isListening ? (
                <MicOff className="h-6 w-6" />
              ) : (
                <Mic className="h-6 w-6" />
              )}
            </Button>
          </div>
          {isListening && (
            <p className="text-sm text-destructive font-medium animate-pulse">
              🎙️ Listening... Speak now
            </p>
          )}
          {voiceError && (
            <p className="text-sm text-destructive">{voiceError}</p>
          )}
          {!isListening && !voiceError && (
            <p className="text-xs text-muted-foreground mt-1">Voice transcription powered by ElevenLabs</p>
          )}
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
