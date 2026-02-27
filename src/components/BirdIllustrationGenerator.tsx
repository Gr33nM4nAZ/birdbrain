import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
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
    <Card className="shadow-warm border-dashed border-2 border-primary/20 bg-gradient-to-br from-primary/5 to-accent/5">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-lg">
          <Sparkles className="h-5 w-5 text-primary" />
          Flock Card Portrait
        </CardTitle>
        <CardDescription>
          Generate an AI illustration from your bird's photo for Flock Cards & Virtual Farm
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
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
      </CardContent>
    </Card>
  );
}
