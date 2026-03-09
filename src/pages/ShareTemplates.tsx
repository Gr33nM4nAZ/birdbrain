import { useEffect } from 'react';
import { AppLayout } from '@/components/AppLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { useStoryBuilder, EVENT_TYPES, TONES } from '@/hooks/useStoryBuilder';
import { Share2, RefreshCw, Copy, Loader2, Sparkles } from 'lucide-react';

export default function ShareTemplates() {
  const { toast } = useToast();
  const {
    eventType, setEventType,
    tone, setTone,
    selectedBird, setSelectedBird,
    birds, fetchBirds, birdsLoading,
    generatedText, setGeneratedText,
    generate, regenerate, loading,
  } = useStoryBuilder();

  useEffect(() => {
    fetchBirds();
  }, [fetchBirds]);

  const handleGenerate = () => {
    if (!eventType || !tone) {
      toast({ variant: 'destructive', title: 'Pick an event and tone first' });
      return;
    }
    generate();
  };

  const handleCopy = async () => {
    if (!generatedText) return;
    try {
      await navigator.clipboard.writeText(generatedText);
      toast({ title: 'Copied to clipboard! 📋' });
    } catch {
      toast({ variant: 'destructive', title: 'Could not copy — try selecting and copying manually' });
    }
  };

  const canGenerate = eventType && tone;

  return (
    <AppLayout>
      <div className="space-y-6 animate-fade-in">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <Share2 className="h-7 w-7 text-primary" />
            <h1 className="text-3xl font-heading font-bold">Story Builder</h1>
          </div>
          <p className="text-muted-foreground">Create shareable social posts about your farm events using the Mad-Lib engine</p>
        </div>

        {/* Step 1: Event Type */}
        <Card className="shadow-warm">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-heading">1. What happened?</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {EVENT_TYPES.map((evt) => (
                <Button
                  key={evt.value}
                  variant={eventType === evt.value ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setEventType(evt.value)}
                  className="gap-1.5"
                >
                  <span>{evt.emoji}</span>
                  {evt.label}
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Step 2: Tone */}
        <Card className="shadow-warm">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-heading">2. Pick a tone</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {TONES.map((t) => (
                <Button
                  key={t.value}
                  variant={tone === t.value ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setTone(t.value)}
                  className="gap-1.5"
                >
                  <span>{t.emoji}</span>
                  {t.label}
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Step 3: Bird (optional) */}
        <Card className="shadow-warm">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-heading">3. Pick a bird <span className="text-muted-foreground font-normal text-sm">(optional)</span></CardTitle>
          </CardHeader>
          <CardContent>
            {birdsLoading ? (
              <div className="flex items-center gap-2 text-muted-foreground text-sm">
                <Loader2 className="h-4 w-4 animate-spin" /> Loading birds…
              </div>
            ) : birds.length === 0 ? (
              <p className="text-sm text-muted-foreground">No active birds found. Placeholders will use generic names.</p>
            ) : (
              <Select
                value={selectedBird?.id || ''}
                onValueChange={(id) => setSelectedBird(birds.find(b => b.id === id) || null)}
              >
                <SelectTrigger className="max-w-sm">
                  <SelectValue placeholder="Select a bird…" />
                </SelectTrigger>
                <SelectContent>
                  {birds.map((bird) => (
                    <SelectItem key={bird.id} value={bird.id}>
                      {bird.display_name || 'Unnamed'} — {bird.breed_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </CardContent>
        </Card>

        {/* Generate */}
        <div className="flex gap-2">
          <Button onClick={handleGenerate} disabled={!canGenerate || loading} className="gap-2">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            Generate Story
          </Button>
          {generatedText && (
            <Button variant="outline" onClick={regenerate} disabled={loading} className="gap-2">
              <RefreshCw className="h-4 w-4" />
              Re-roll
            </Button>
          )}
        </div>

        {/* Output */}
        {generatedText && (
          <Card className="shadow-warm border-primary/20">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base font-heading">Your Story</CardTitle>
                <div className="flex items-center gap-1.5">
                  {eventType && <Badge variant="secondary" className="text-xs">{EVENT_TYPES.find(e => e.value === eventType)?.label}</Badge>}
                  {tone && <Badge variant="outline" className="text-xs">{TONES.find(t => t.value === tone)?.label}</Badge>}
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <Textarea
                value={generatedText}
                onChange={(e) => setGeneratedText(e.target.value)}
                rows={5}
                className="text-base"
              />
              <Button variant="outline" onClick={handleCopy} className="gap-2">
                <Copy className="h-4 w-4" />
                Copy to Clipboard
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    </AppLayout>
  );
}
