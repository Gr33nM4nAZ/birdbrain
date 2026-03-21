import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { format } from 'date-fns';
import { 
  ArrowLeft, Clock, Trophy, CheckCircle2, User, 
  Building2, Thermometer, Baby, MessageSquare, Camera, ClipboardList, QrCode,
  RotateCcw, Save, Egg
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useFarm } from '@/hooks/useFarm';
import { useAuth } from '@/hooks/useAuth';
import { AppLayout } from '@/components/AppLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { ChecklistProgress, ChecklistStep } from '@/components/duties/ChecklistProgress';
import { PointsEarned } from '@/components/duties/PointsEarned';
import { AssignmentDialog } from '@/components/duties/AssignmentDialog';
import { EggCollectionMode } from '@/components/duties/EggCollectionMode';
import { HatchCheckMode } from '@/components/duties/HatchCheckMode';
import { CandlingDialog } from '@/components/hatchery/CandlingDialog';
import { useToast } from '@/hooks/use-toast';
import confetti from 'canvas-confetti';

interface DutyDetail {
  id: string;
  duty_id: string;
  scheduled_for_date: string;
  scheduled_time: string | null;
  status: string;
  checklist_progress: { completed: string[] } | null;
  notes: string | null;
  assigned_to_user_id: string | null;
  completed_at: string | null;
  started_at: string | null;
  farm_duty: {
    custom_name: string | null;
    description: string | null;
    point_value: number | null;
    checklist: { steps: string[] } | null;
    estimated_duration_minutes: number | null;
    time_window_start: string | null;
    time_window_end: string | null;
    related_asset_type: string | null;
    global_duty_template: {
      template_name: string;
      description: string | null;
      default_checklist: { steps: string[] } | null;
      related_asset_type: string | null;
    } | null;
  };
}

export default function DutyDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { currentFarm } = useFarm();
  const { user } = useAuth();
  const { toast } = useToast();

  const [duty, setDuty] = useState<DutyDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [notes, setNotes] = useState('');
  const [showAssignDialog, setShowAssignDialog] = useState(false);
  const [showPointsAnimation, setShowPointsAnimation] = useState(false);
  const [completedSteps, setCompletedSteps] = useState<string[]>([]);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [showCandlingDialog, setShowCandlingDialog] = useState(false);

  useEffect(() => {
    if (id && currentFarm) {
      fetchDuty();
    }
  }, [id, currentFarm]);

  // Timer for in-progress duties
  useEffect(() => {
    if (duty?.status === 'in_progress' && duty?.started_at) {
      const startTime = new Date(duty.started_at).getTime();
      const interval = setInterval(() => {
        setElapsedTime(Math.floor((Date.now() - startTime) / 1000));
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [duty?.status, duty?.started_at]);

  const fetchDuty = async () => {
    if (!id) return;
    setLoading(true);

    const { data, error } = await supabase
      .from('duty_instances')
      .select(`
        *,
        farm_duty:farm_duties (
          custom_name,
          description,
          point_value,
          checklist,
          estimated_duration_minutes,
          time_window_start,
          time_window_end,
          related_asset_type,
          global_duty_template:global_duty_templates (
            template_name,
            description,
            default_checklist,
            related_asset_type
          )
        )
      `)
      .eq('id', id)
      .single();

    if (error) {
      console.error('Error fetching duty:', error);
      // Offline fallback: try cache
      try {
        const cached = localStorage.getItem(`birdbrain_cached_duty_${id}`);
        if (cached) {
          const cachedDuty = JSON.parse(cached) as DutyDetail;
          setDuty(cachedDuty);
          setNotes(cachedDuty.notes || '');
          const progress = cachedDuty.checklist_progress;
          setCompletedSteps(progress?.completed || []);
          setLoading(false);
          return;
        }
      } catch {}
      toast({
        title: 'Error loading duty',
        description: error.message,
        variant: 'destructive',
      });
      setLoading(false);
      return;
    }

    const dutyData = data as unknown as DutyDetail;
    setDuty(dutyData);
    setNotes(data.notes || '');
    const progress = data.checklist_progress as { completed: string[] } | null;
    setCompletedSteps(progress?.completed || []);
    // Cache for offline
    try { localStorage.setItem(`birdbrain_cached_duty_${id}`, JSON.stringify(dutyData)); } catch {}
    setLoading(false);
  };

  const formatElapsedTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const handleStepToggle = async (stepId: string, completed: boolean) => {
    const newCompleted = completed
      ? [...completedSteps, stepId]
      : completedSteps.filter(s => s !== stepId);
    
    setCompletedSteps(newCompleted);

    await supabase
      .from('duty_instances')
      .update({
        checklist_progress: { completed: newCompleted },
      })
      .eq('id', id);
  };

  const handleComplete = async () => {
    if (!duty || !user) return;

    const { error } = await supabase
      .from('duty_instances')
      .update({
        status: 'completed',
        completed_at: new Date().toISOString(),
        completed_by_user_id: user.id,
        notes: notes || null,
        checklist_progress: { completed: completedSteps },
      })
      .eq('id', id);

    if (error) {
      toast({
        title: 'Error completing duty',
        description: error.message,
        variant: 'destructive',
      });
      return;
    }

    // Celebration!
    setShowPointsAnimation(true);
    confetti({
      particleCount: 100,
      spread: 70,
      origin: { y: 0.6 },
      colors: ['#4a7c59', '#d4a574', '#f4d03f'],
    });

    setTimeout(() => {
      toast({
        title: 'Duty completed!',
        description: 'Duty completed successfully!',
      });
      navigate('/duties');
    }, 1500);
  };

  const handleUncomplete = async () => {
    if (!duty) return;

    const { error } = await supabase
      .from('duty_instances')
      .update({
        status: 'pending',
        completed_at: null,
        completed_by_user_id: null,
      })
      .eq('id', id);

    if (error) {
      toast({
        title: 'Error reopening duty',
        description: error.message,
        variant: 'destructive',
      });
      return;
    }

    toast({ title: 'Duty reopened', description: 'This duty is now pending again.' });
    fetchDuty();
  };

  const handleSaveNotes = async () => {
    const { error } = await supabase
      .from('duty_instances')
      .update({ notes: notes || null })
      .eq('id', id);

    if (error) {
      toast({ title: 'Error saving notes', description: error.message, variant: 'destructive' });
      return;
    }

    toast({ title: 'Notes saved' });
  };

  const handleStartDuty = async () => {
    const { error } = await supabase
      .from('duty_instances')
      .update({
        status: 'in_progress',
        started_at: new Date().toISOString(),
      })
      .eq('id', id);

    if (error) {
      toast({
        title: 'Error starting duty',
        description: error.message,
        variant: 'destructive',
      });
      return;
    }

    fetchDuty();
  };

  if (loading) {
    return (
      <AppLayout>
        <div className="space-y-6 animate-pulse">
          <div className="h-8 bg-muted rounded w-1/3" />
          <Card><CardContent className="h-48" /></Card>
        </div>
      </AppLayout>
    );
  }

  if (!duty) {
    return (
      <AppLayout>
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-muted-foreground">Duty not found.</p>
            <Button asChild className="mt-4">
              <Link to="/duties">Back to Duties</Link>
            </Button>
          </CardContent>
        </Card>
      </AppLayout>
    );
  }

  // Detect if this is an Egg Collection duty
  const templateName = duty.farm_duty.global_duty_template?.template_name?.toLowerCase() || '';
  const assetType = duty.farm_duty.related_asset_type || duty.farm_duty.global_duty_template?.related_asset_type || '';
  const dutyCategory = (duty as any).farm_duty?.duty_category || '';
  const isEggCollectionDuty = 
    templateName.includes('egg') && templateName.includes('collection') ||
    assetType === 'nesting_box' ||
    dutyCategory === 'egg_collection';

  // Detect if this is a Hatch Check duty
  const isHatchCheckDuty =
    (templateName.includes('hatch') && templateName.includes('check')) ||
    assetType === 'incubator';

  // Detect if this is a Candling duty
  const isCandlingDuty = templateName.includes('candl');
  const relatedBatchId = (duty as any).related_batch_id || null;

  // Render specialized Egg Collection UI with location context
  if (isEggCollectionDuty && duty.status !== 'completed') {
    return (
      <EggCollectionMode 
        duty={duty} 
        housingId={(duty as any).related_housing_id}
        flockId={(duty as any).related_flock_id}
        nestingBoxId={(duty as any).related_nesting_box_id}
        onComplete={handleComplete} 
      />
    );
  }

  // Render specialized Hatch Check UI
  if (isHatchCheckDuty && duty.status !== 'completed') {
    return (
      <HatchCheckMode 
        duty={duty as any}
        onComplete={handleComplete} 
      />
    );
  }

  const name = duty.farm_duty.custom_name || duty.farm_duty.global_duty_template?.template_name || 'Duty';
  const description = duty.farm_duty.description || duty.farm_duty.global_duty_template?.description;
  const points = duty.farm_duty.point_value || 1;
  const checklistSteps = duty.farm_duty.checklist?.steps || duty.farm_duty.global_duty_template?.default_checklist?.steps || [];
  
  const steps: ChecklistStep[] = checklistSteps.map((label, index) => ({
    id: `step-${index}`,
    label,
    completed: completedSteps.includes(`step-${index}`),
  }));

  const allStepsComplete = steps.length === 0 || steps.every(s => s.completed);

  return (
    <AppLayout>
      <div className="space-y-6 animate-fade-in max-w-2xl mx-auto">

        {/* Back button */}
        <Button variant="ghost" asChild className="mb-2">
          <Link to="/duties">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Duties
          </Link>
        </Button>

        {/* Header Card */}
        <Card className="shadow-warm">
          <CardHeader>
            <div className="flex items-start justify-between">
              <div>
                <CardTitle className="text-2xl font-heading">{name}</CardTitle>
                {description && (
                  <CardDescription className="mt-1">{description}</CardDescription>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {duty.status === 'completed' && (
                  <Badge className="bg-farm-green">
                    <CheckCircle2 className="h-3 w-3 mr-1" />
                    Complete
                  </Badge>
                )}
                <Button variant="outline" size="sm" asChild>
                  <Link to="/stations">
                    <QrCode className="h-4 w-4 mr-1" />
                    QR Codes
                  </Link>
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
              <div className="flex items-center gap-1">
                <Clock className="h-4 w-4" />
                {format(new Date(duty.scheduled_for_date), 'EEEE, MMMM d')}
                {duty.farm_duty.time_window_end && (
                  <span className="ml-1">by {duty.farm_duty.time_window_end}</span>
                )}
              </div>
              {duty.farm_duty.estimated_duration_minutes && (
                <div className="flex items-center gap-1">
                  ~{duty.farm_duty.estimated_duration_minutes} min
                </div>
              )}
            </div>

            {/* Timer for in-progress */}
            {duty.status === 'in_progress' && (
              <div className="bg-primary/10 rounded-lg p-4 text-center">
                <div className="text-3xl font-bold font-heading text-primary">
                  {formatElapsedTime(elapsedTime)}
                </div>
                <div className="text-sm text-muted-foreground">Time elapsed</div>
              </div>
            )}

            {/* Start button for pending */}
            {duty.status === 'pending' && (
              <Button onClick={handleStartDuty} className="w-full" size="lg">
                Start Duty
              </Button>
            )}
          </CardContent>
        </Card>

        {/* Candling action for candling duties */}
        {isCandlingDuty && relatedBatchId && duty.status !== 'completed' && (
          <Card className="shadow-warm border-primary/20">
            <CardContent className="py-4">
              <Button 
                className="w-full gap-2" 
                size="lg"
                onClick={() => setShowCandlingDialog(true)}
              >
                <Egg className="h-5 w-5" />
                Log Candling — Mark Each Egg
              </Button>
              <p className="text-xs text-muted-foreground text-center mt-2">
                Mark eggs as viable, infertile, early quit, or blood ring
              </p>
            </CardContent>
          </Card>
        )}

        {/* Checklist */}
        {steps.length > 0 && (
          <Card className="shadow-warm">
            <CardHeader>
              <CardTitle className="font-heading">Checklist</CardTitle>
            </CardHeader>
            <CardContent>
              <ChecklistProgress
                steps={steps}
                onStepToggle={handleStepToggle}
              />
            </CardContent>
          </Card>
        )}

        {/* Notes */}
        <Card className="shadow-warm">
          <CardHeader>
            <CardTitle className="font-heading flex items-center gap-2">
              <MessageSquare className="h-5 w-5" />
              Notes
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Textarea
              placeholder="Add any observations or notes..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={4}
            />
            {duty.status === 'completed' && (
              <Button variant="outline" size="sm" className="mt-2" onClick={handleSaveNotes}>
                <Save className="h-4 w-4 mr-1" />
                Save Notes
              </Button>
            )}
          </CardContent>
        </Card>

        {/* Complete button */}
        {duty.status === 'in_progress' && (
          <Button 
            onClick={handleComplete} 
            className="w-full" 
            size="lg"
            disabled={!allStepsComplete}
          >
            <CheckCircle2 className="h-5 w-5 mr-2" />
            Complete Duty
          </Button>
        )}

        {/* Reopen button for completed duties */}
        {duty.status === 'completed' && (
          <Button 
            onClick={handleUncomplete} 
            variant="outline"
            className="w-full" 
            size="lg"
          >
            <RotateCcw className="h-5 w-5 mr-2" />
            Reopen Duty
          </Button>
        )}
      </div>

      <AssignmentDialog
        open={showAssignDialog}
        onOpenChange={setShowAssignDialog}
        dutyInstanceId={duty.id}
        currentAssigneeId={duty.assigned_to_user_id}
        onAssigned={fetchDuty}
      />

      {/* Candling Dialog for per-egg status marking */}
      {isCandlingDuty && relatedBatchId && currentFarm && (
        <CandlingDialog
          open={showCandlingDialog}
          onOpenChange={setShowCandlingDialog}
          batchId={relatedBatchId}
          batchName={name}
          farmId={currentFarm.id}
          onComplete={() => {
            setShowCandlingDialog(false);
            // Auto-complete the duty after candling
            handleComplete();
          }}
        />
      )}
    </AppLayout>
  );
}
