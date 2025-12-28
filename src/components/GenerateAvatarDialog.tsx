import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Sparkles, RefreshCw, Check } from 'lucide-react';

interface GenerateAvatarDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  birdDetails: {
    name?: string;
    breedName?: string;
    speciesGroup: string;
    colorDescription?: string;
    sex?: string;
    traits?: string;
  };
  farmId: string;
  onAvatarGenerated: (url: string) => void;
}

export function GenerateAvatarDialog({
  open,
  onOpenChange,
  birdDetails,
  farmId,
  onAvatarGenerated,
}: GenerateAvatarDialogProps) {
  const [isGenerating, setIsGenerating] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const { toast } = useToast();

  const generateAvatar = async () => {
    setIsGenerating(true);
    setPreviewUrl(null);

    try {
      const { data, error } = await supabase.functions.invoke('generate-bird-avatar', {
        body: {
          birdName: birdDetails.name,
          breedName: birdDetails.breedName,
          speciesGroup: birdDetails.speciesGroup,
          colorDescription: birdDetails.colorDescription,
          sex: birdDetails.sex,
          traits: birdDetails.traits,
        },
      });

      if (error) {
        throw new Error(error.message || 'Failed to generate avatar');
      }

      if (data?.error) {
        throw new Error(data.error);
      }

      if (data?.imageUrl) {
        setPreviewUrl(data.imageUrl);
      } else {
        throw new Error('No image returned');
      }
    } catch (error) {
      console.error('Avatar generation error:', error);
      toast({
        title: 'Generation failed',
        description: error instanceof Error ? error.message : 'Failed to generate avatar',
        variant: 'destructive',
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleUseImage = async () => {
    if (!previewUrl) return;

    setIsUploading(true);

    try {
      // Convert base64 to blob
      const base64Data = previewUrl.split(',')[1];
      const byteCharacters = atob(base64Data);
      const byteNumbers = new Array(byteCharacters.length);
      for (let i = 0; i < byteCharacters.length; i++) {
        byteNumbers[i] = byteCharacters.charCodeAt(i);
      }
      const byteArray = new Uint8Array(byteNumbers);
      const blob = new Blob([byteArray], { type: 'image/png' });

      // Upload to storage
      const fileName = `${farmId}/ai-avatar-${crypto.randomUUID()}.png`;
      const { error: uploadError } = await supabase.storage
        .from('bird-profile-photos')
        .upload(fileName, blob, { cacheControl: '3600', upsert: false });

      if (uploadError) {
        throw uploadError;
      }

      const { data: { publicUrl } } = supabase.storage
        .from('bird-profile-photos')
        .getPublicUrl(fileName);

      onAvatarGenerated(publicUrl);
      toast({
        title: 'Avatar saved!',
        description: 'Your AI-generated avatar has been added to the photos.',
      });
      handleClose();
    } catch (error) {
      console.error('Upload error:', error);
      toast({
        title: 'Upload failed',
        description: 'Failed to save the avatar. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsUploading(false);
    }
  };

  const handleClose = () => {
    setPreviewUrl(null);
    setIsGenerating(false);
    onOpenChange(false);
  };

  // Auto-generate when dialog opens
  const handleOpenChange = (newOpen: boolean) => {
    if (newOpen && !previewUrl && !isGenerating) {
      generateAvatar();
    }
    if (!newOpen) {
      handleClose();
    } else {
      onOpenChange(newOpen);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-accent" />
            AI Avatar Generator
          </DialogTitle>
          <DialogDescription>
            Generate a fun cartoon avatar for your bird based on their characteristics.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col items-center py-6">
          {isGenerating ? (
            <div className="w-64 h-64 rounded-lg bg-muted flex flex-col items-center justify-center gap-4">
              <Loader2 className="h-12 w-12 animate-spin text-primary" />
              <p className="text-sm text-muted-foreground">Creating your bird's avatar...</p>
            </div>
          ) : previewUrl ? (
            <div className="relative">
              <img
                src={previewUrl}
                alt="Generated avatar preview"
                className="w-64 h-64 rounded-lg object-cover shadow-warm"
              />
              <div className="absolute -top-2 -right-2 bg-accent text-accent-foreground text-xs px-2 py-1 rounded-full">
                AI Generated
              </div>
            </div>
          ) : (
            <div className="w-64 h-64 rounded-lg bg-muted flex items-center justify-center">
              <p className="text-sm text-muted-foreground">No preview available</p>
            </div>
          )}
        </div>

        <DialogFooter className="flex-col sm:flex-row gap-2">
          {previewUrl && !isGenerating && (
            <>
              <Button
                variant="outline"
                onClick={generateAvatar}
                disabled={isUploading}
                className="flex-1"
              >
                <RefreshCw className="h-4 w-4 mr-2" />
                Try Again
              </Button>
              <Button
                onClick={handleUseImage}
                disabled={isUploading}
                className="flex-1"
              >
                {isUploading ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Check className="h-4 w-4 mr-2" />
                )}
                Use This Image
              </Button>
            </>
          )}
          {!previewUrl && !isGenerating && (
            <Button onClick={generateAvatar} className="w-full">
              <Sparkles className="h-4 w-4 mr-2" />
              Generate Avatar
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
