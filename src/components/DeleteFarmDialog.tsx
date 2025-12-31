import { useState } from 'react';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { AlertTriangle } from 'lucide-react';

interface DeleteFarmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  farmName: string;
  onConfirm: () => void;
  isDeleting?: boolean;
}

export function DeleteFarmDialog({
  open,
  onOpenChange,
  farmName,
  onConfirm,
  isDeleting = false,
}: DeleteFarmDialogProps) {
  const [confirmText, setConfirmText] = useState('');

  const isConfirmDisabled = confirmText !== farmName || isDeleting;

  const handleConfirm = () => {
    if (confirmText === farmName) {
      onConfirm();
    }
  };

  const handleOpenChange = (newOpen: boolean) => {
    if (!newOpen) {
      setConfirmText('');
    }
    onOpenChange(newOpen);
  };

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogContent className="max-w-md">
        <AlertDialogHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-destructive/10">
              <AlertTriangle className="h-5 w-5 text-destructive" />
            </div>
            <AlertDialogTitle className="text-lg">Delete Farm</AlertDialogTitle>
          </div>
          <AlertDialogDescription className="pt-3 text-left">
            <span className="font-semibold text-destructive">This action cannot be undone.</span>
            {' '}Deleting this farm will permanently remove:
            <ul className="mt-2 list-inside list-disc space-y-1 text-muted-foreground">
              <li>All birds and their records</li>
              <li>All flocks and flock members</li>
              <li>All housing and nesting boxes</li>
              <li>All duties and completion history</li>
              <li>All incubation batches and brooders</li>
              <li>All egg collection logs and cartons</li>
              <li>All team member associations</li>
            </ul>
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="mt-4 space-y-3">
          <Label htmlFor="confirm-farm-name" className="text-sm">
            To confirm, type <span className="font-semibold text-foreground">"{farmName}"</span> below:
          </Label>
          <Input
            id="confirm-farm-name"
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            placeholder="Type farm name to confirm"
            className="border-destructive/50 focus-visible:ring-destructive/50"
            autoComplete="off"
            autoFocus
          />
        </div>

        <AlertDialogFooter className="mt-6">
          <Button
            variant="outline"
            onClick={() => handleOpenChange(false)}
            disabled={isDeleting}
          >
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={handleConfirm}
            disabled={isConfirmDisabled}
          >
            {isDeleting ? 'Deleting...' : 'Delete Farm'}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
