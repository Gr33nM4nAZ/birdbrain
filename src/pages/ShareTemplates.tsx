import { AppLayout } from '@/components/AppLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Share2, Sparkles, MessageSquare, Palette } from 'lucide-react';

export default function ShareTemplates() {
  return (
    <AppLayout>
      <div className="space-y-6 animate-fade-in">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <h1 className="text-3xl font-heading font-bold">Story Builder</h1>
              <Badge variant="secondary" className="text-xs">Coming Soon</Badge>
            </div>
            <p className="text-muted-foreground">Create engaging social media posts with our Mad-Lib style engine</p>
          </div>
        </div>

        <Card className="border-dashed">
          <CardHeader className="text-center pb-4">
            <div className="mx-auto w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-4">
              <Share2 className="h-8 w-8 text-primary" />
            </div>
            <CardTitle className="text-xl">Social Sharing Made Fun</CardTitle>
            <CardDescription className="max-w-md mx-auto">
              The Story Builder will help you create shareable content about your farm events with customizable templates and tones.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-3 max-w-2xl mx-auto">
              <div className="text-center p-4 rounded-lg bg-muted/50">
                <Sparkles className="h-6 w-6 mx-auto mb-2 text-primary" />
                <h3 className="font-medium text-sm mb-1">Event Templates</h3>
                <p className="text-xs text-muted-foreground">First egg, hatch reveals, new birds & more</p>
              </div>
              <div className="text-center p-4 rounded-lg bg-muted/50">
                <Palette className="h-6 w-6 mx-auto mb-2 text-primary" />
                <h3 className="font-medium text-sm mb-1">Choose Your Tone</h3>
                <p className="text-xs text-muted-foreground">Enthusiastic, scientific, funny, or proud</p>
              </div>
              <div className="text-center p-4 rounded-lg bg-muted/50">
                <MessageSquare className="h-6 w-6 mx-auto mb-2 text-primary" />
                <h3 className="font-medium text-sm mb-1">Mad-Lib Magic</h3>
                <p className="text-xs text-muted-foreground">Auto-fill with your bird's real data</p>
              </div>
            </div>
            <p className="text-center text-sm text-muted-foreground mt-6">
              We're working hard to bring this feature to you. Stay tuned!
            </p>
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
