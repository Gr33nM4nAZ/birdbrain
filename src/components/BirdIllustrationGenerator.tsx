import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Loader2, Sparkles, RefreshCw } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

const STYLES = [
  { id: 'watercolor', label: '🎨 Watercolor', desc: 'Soft, flowing painting' },
  { id: 'cartoon', label: '✏️ Cartoon', desc: 'Bold & expressive' },
  { id: 'storybook', label: '📖 Storybook', desc: 'Classic children\'s book' },
  { id: 'pixel', label: '👾 Pixel Art', desc: 'Retro game style' },
] as const;

interface BirdIllustrationGeneratorProps {
  birdId: string;
  farmId: string;
  photoUrl: string | null;
  breedName: string;
  speciesGroup: string;
  displayName?: string;
  sex?: string;
  colorDescription?: string;
  notes?: string;
  eggShellColor?: string;
  currentIllustrationUrl?: string | null;
  currentStyle?: string | null;
  onIllustrationGenerated: (url: string, style: string) => void;
}

export function BirdIllustrationGenerator({
  birdId,
  farmId,
  photoUrl,
  breedName,
  speciesGroup,
  displayName,
  sex,
  colorDescription,
  notes,
  eggShellColor,
  currentIllustrationUrl,
  currentStyle,
  onIllustrationGenerated,
}: BirdIllustrationGeneratorProps) {
  const [selectedStyle, setSelectedStyle] = useState(currentStyle || 'watercolor');
  const [generating, setGenerating] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(currentIllustrationUrl || null);
  const { toast } = useToast();

  const handleGenerate = async () => {
    if (!photoUrl) {
      toast({ title: 'Photo required', description: 'Upload a photo first to generate an illustration', variant: 'destructive' });
      return;
    }

    setGenerating(true);
    try {
      const { data, error } = await supabase.functions.invoke('generate-bird-illustration', {
        body: {
          photoUrl,
          breedName,
          speciesGroup,
          displayName,
          sex,
          colorDescription,
          notes,
          eggShellColor,
          style: selectedStyle,
          birdId,
          farmId,
        },
      });

      if (error) throw error;

      if (data?.error) {
        toast({ title: 'Generation failed', description: data.error, variant: 'destructive' });
        return;
      }

      setPreviewUrl(data.illustrationUrl);
      onIllustrationGenerated(data.illustrationUrl, data.style);
      toast({ title: '✨ Illustration created!', description: `Your ${selectedStyle} Flock Card portrait is ready.` });
    } catch (err) {
      console.error('Illustration generation error:', err);
      toast({
        title: 'Error',
        description: err instanceof Error ? err.message : 'Failed to generate illustration',
        variant: 'destructive',
      });
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Sparkles className="h-5 w-5 text-primary" />
        <div>
          <h4 className="text-sm font-semibold">Flock Card Portrait</h4>
          <p className="text-xs text-muted-foreground">Generate an AI illustration from your photo</p>
        </div>
      </div>
        {/* Style Picker */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {STYLES.map((style) => (
            <button
              key={style.id}
              type="button"
              onClick={() => setSelectedStyle(style.id)}
              className={`p-3 rounded-lg border-2 text-left transition-all ${
                selectedStyle === style.id
                  ? 'border-primary bg-primary/10 shadow-md'
                  : 'border-border hover:border-primary/40 hover:bg-muted/50'
              }`}
            >
              <div className="text-sm font-medium">{style.label}</div>
              <div className="text-xs text-muted-foreground">{style.desc}</div>
            </button>
          ))}
        </div>

        {/* Preview */}
        {previewUrl && (
          <div className="relative aspect-square max-w-[280px] mx-auto rounded-xl overflow-hidden shadow-lg border-2 border-primary/20">
            <img
              src={previewUrl}
              alt="Bird illustration"
              className="w-full h-full object-cover"
            />
            <div className="absolute top-2 right-2">
              <Badge className="bg-primary/90 text-primary-foreground text-xs capitalize">
                {currentStyle || selectedStyle}
              </Badge>
            </div>
          </div>
        )}

        {/* Generate Button */}
        <Button
          type="button"
          onClick={handleGenerate}
          disabled={generating || !photoUrl}
          className="w-full"
          variant={previewUrl ? 'outline' : 'default'}
        >
          {generating ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Creating illustration...
            </>
          ) : previewUrl ? (
            <>
              <RefreshCw className="h-4 w-4 mr-2" />
              Regenerate in {STYLES.find(s => s.id === selectedStyle)?.label}
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4 mr-2" />
              Generate Illustration
            </>
          )}
        </Button>

        {!photoUrl && (
          <p className="text-xs text-muted-foreground text-center">
            Upload a photo above first, then generate your Flock Card portrait
          </p>
        )}
    </div>
  );
}
