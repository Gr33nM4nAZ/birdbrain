import { useState, useEffect } from 'react';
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
import { supabase } from '@/integrations/supabase/client';
import { AlertTriangle } from 'lucide-react';

interface FarmBreed {
  id: string;
  local_name: string | null;
  is_custom: boolean;
  global_breeds?: {
    common_name: string;
  } | null;
}

interface RemoveFarmBreedDialogProps {
  breed: FarmBreed | null;
  farmId: string | undefined;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (breedId: string) => Promise<void>;
}

export function RemoveFarmBreedDialog({
  breed,
  farmId,
  open,
  onOpenChange,
  onConfirm,
}: RemoveFarmBreedDialogProps) {
  const [birdCount, setBirdCount] = useState<number>(0);
  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (breed && farmId && open) {
      setLoading(true);
      supabase
        .from('farm_birds')
        .select('id', { count: 'exact', head: true })
        .eq('farm_id', farmId)
        .eq('farm_breed_id', breed.id)
        .then(({ count }) => {
          setBirdCount(count || 0);
          setLoading(false);
        });
    }
  }, [breed, farmId, open]);

  const handleConfirm = async () => {
    if (!breed) return;
    setDeleting(true);
    try {
      await onConfirm(breed.id);
      onOpenChange(false);
    } finally {
      setDeleting(false);
    }
  };

  if (!breed) return null;

  const displayName = breed.local_name || breed.global_breeds?.common_name || 'this breed';

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-destructive" />
            Remove {displayName}?
          </AlertDialogTitle>
          <AlertDialogDescription className="space-y-3">
            {loading ? (
              <span>Checking for linked birds...</span>
            ) : birdCount > 0 ? (
              <>
                <span className="block text-destructive font-medium">
                  Warning: {birdCount} bird{birdCount !== 1 ? 's are' : ' is'} linked to this breed.
                </span>
                <span className="block">
                  Removing this breed will clear the breed assignment from these birds. 
                  You can reassign them to a different breed later.
                </span>
              </>
            ) : (
              <span>
                This will remove the breed from your farm. This action cannot be undone.
              </span>
            )}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleConfirm}
            disabled={loading || deleting}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {deleting ? 'Removing...' : 'Remove Breed'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
