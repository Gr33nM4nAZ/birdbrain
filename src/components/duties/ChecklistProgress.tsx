import { useState } from 'react';
import { Check, Circle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Progress } from '@/components/ui/progress';

export interface ChecklistStep {
  id: string;
  label: string;
  completed: boolean;
}

interface ChecklistProgressProps {
  steps: ChecklistStep[];
  onStepToggle: (stepId: string, completed: boolean) => void;
  disabled?: boolean;
  showProgress?: boolean;
  className?: string;
}

export function ChecklistProgress({ 
  steps, 
  onStepToggle, 
  disabled = false,
  showProgress = true,
  className 
}: ChecklistProgressProps) {
  const [animatingStep, setAnimatingStep] = useState<string | null>(null);
  
  const completedCount = steps.filter(s => s.completed).length;
  const progress = steps.length > 0 ? (completedCount / steps.length) * 100 : 0;

  const handleToggle = (step: ChecklistStep) => {
    if (disabled) return;
    
    setAnimatingStep(step.id);
    onStepToggle(step.id, !step.completed);
    
    setTimeout(() => setAnimatingStep(null), 300);
  };

  return (
    <div className={cn('space-y-3', className)}>
      {showProgress && (
        <div className="space-y-1">
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>{completedCount} of {steps.length} complete</span>
            <span>{Math.round(progress)}%</span>
          </div>
          <Progress value={progress} className="h-2" />
        </div>
      )}
      
      <div className="space-y-2">
        {steps.map((step, index) => (
          <button
            key={step.id}
            onClick={() => handleToggle(step)}
            disabled={disabled}
            className={cn(
              'w-full flex items-center gap-3 p-3 rounded-lg border transition-all text-left',
              step.completed 
                ? 'bg-farm-green/10 border-farm-green/30' 
                : 'bg-card border-border hover:border-primary/30 hover:bg-accent/30',
              disabled && 'opacity-50 cursor-not-allowed',
              animatingStep === step.id && 'scale-[1.02]'
            )}
          >
            <div className={cn(
              'h-6 w-6 rounded-full flex items-center justify-center shrink-0 transition-all',
              step.completed 
                ? 'bg-farm-green text-white' 
                : 'border-2 border-muted-foreground/30'
            )}>
              {step.completed ? (
                <Check className="h-4 w-4" />
              ) : (
                <span className="text-xs text-muted-foreground font-medium">{index + 1}</span>
              )}
            </div>
            <span className={cn(
              'flex-1 text-sm',
              step.completed && 'line-through text-muted-foreground'
            )}>
              {step.label}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

interface MiniChecklistProps {
  completedCount: number;
  totalCount: number;
  className?: string;
}

export function MiniChecklist({ completedCount, totalCount, className }: MiniChecklistProps) {
  const progress = totalCount > 0 ? (completedCount / totalCount) * 100 : 0;
  
  return (
    <div className={cn('flex items-center gap-2', className)}>
      <div className="flex gap-0.5">
        {Array.from({ length: totalCount }).map((_, i) => (
          <div
            key={i}
            className={cn(
              'h-1.5 w-3 rounded-full transition-colors',
              i < completedCount ? 'bg-farm-green' : 'bg-muted'
            )}
          />
        ))}
      </div>
      <span className="text-xs text-muted-foreground">
        {completedCount}/{totalCount}
      </span>
    </div>
  );
}
