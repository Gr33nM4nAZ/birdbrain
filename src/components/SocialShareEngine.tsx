import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useFarm } from '@/hooks/useFarm';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { 
  Share2, Facebook, Twitter, Copy, Check, 
  MessageCircle, Mail, Sparkles 
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

type TemplateType = 'new_bird' | 'first_egg' | 'for_sale' | 'health_update' | 'hatch_reveal';

interface ShareTemplate {
  id: string;
  template_name: string;
  template_type: string;
  template_text: string;
  required_fields: string[];
}

interface ContextData {
  birdId?: string;
  flockId?: string;
  eggId?: string;
  batchId?: string;
  quantity?: number;
  price?: number;
  hatchDate?: string;
}

interface SocialShareEngineProps {
  templateType: TemplateType;
  contextData: ContextData;
  onClose?: () => void;
  /** Inline mode hides internal share buttons - parent controls sharing */
  inline?: boolean;
  /** Callback when text is ready/updated for parent to use */
  onTextReady?: (text: string) => void;
}

/**
 * Mad-Lib style Social Share Engine
 * Fetches templates and fills them with context-specific data from the database
 */
export function SocialShareEngine({ templateType, contextData, onClose, inline, onTextReady }: SocialShareEngineProps) {
  const { currentFarm } = useFarm();
  const { toast } = useToast();
  
  const [templates, setTemplates] = useState<ShareTemplate[]>([]);
  const [selectedTemplate, setSelectedTemplate] = useState<ShareTemplate | null>(null);
  const [shareData, setShareData] = useState<Record<string, string>>({});
  const [processedText, setProcessedText] = useState('');
  const [editedText, setEditedText] = useState('');
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  // Fetch templates for this type
  useEffect(() => {
    const fetchTemplates = async () => {
      const { data, error } = await supabase
        .from('social_share_templates')
        .select('id, template_name, template_type, template_text, required_fields')
        .eq('template_type', templateType)
        .eq('is_active', true)
        .order('template_name');

      if (!error && data) {
        // Cast required_fields from Json to string[]
        const typedTemplates: ShareTemplate[] = data.map(t => ({
          ...t,
          template_text: t.template_text || '',
          required_fields: Array.isArray(t.required_fields) 
            ? t.required_fields as string[] 
            : [],
        }));
        setTemplates(typedTemplates);
        if (typedTemplates.length > 0) {
          setSelectedTemplate(typedTemplates[0]);
        }
      }
    };

    fetchTemplates();
  }, [templateType]);

  // Fetch context data when template is selected
  useEffect(() => {
    if (!selectedTemplate || !currentFarm) return;

    const fetchShareData = async () => {
      setLoading(true);
      const data: Record<string, string> = {
        farm_name: currentFarm.farm_name,
      };

      try {
        switch (templateType) {
          case 'first_egg':
          case 'new_bird': {
            if (contextData.birdId) {
              const { data: bird } = await supabase
                .from('farm_birds')
                .select(`
                  display_name, leg_band_id, color_description,
                  farm_breed:farm_breeds (
                    local_name,
                    global_breed:global_breeds (common_name)
                  )
                `)
                .eq('id', contextData.birdId)
                .single();

              if (bird) {
                data.bird_name = bird.display_name || bird.leg_band_id || 'Our hen';
                data.color_description = bird.color_description || 'beautiful';
                const farmBreed = bird.farm_breed as any;
                data.breed_name = farmBreed?.local_name || 
                                 farmBreed?.global_breed?.common_name || 
                                 'heritage breed';
              }
            }

            if (contextData.eggId) {
              const { data: egg } = await supabase
                .from('eggs')
                .select('shell_color')
                .eq('id', contextData.eggId)
                .single();

              if (egg) {
                data.egg_color = egg.shell_color || 'lovely';
              }
            }
            break;
          }

          case 'for_sale': {
            data.quantity = String(contextData.quantity || 1);
            data.price = String(contextData.price || 0);
            data.hatch_date = contextData.hatchDate || 'TBD';

            if (contextData.batchId) {
              const { data: batch } = await supabase
                .from('incubation_batches')
                .select(`
                  batch_name, expected_hatch_date, species_group
                `)
                .eq('id', contextData.batchId)
                .single();

              if (batch) {
                data.hatch_date = batch.expected_hatch_date || data.hatch_date;
              }
            }
            break;
          }

          case 'hatch_reveal': {
            if (contextData.batchId) {
              const { data: batch } = await supabase
                .from('incubation_batches')
                .select(`
                  batch_name, total_eggs_set, total_hatched, species_group
                `)
                .eq('id', contextData.batchId)
                .single();

              if (batch) {
                data.total_hatched = String(batch.total_hatched || 0);
                data.hatch_rate = batch.total_eggs_set 
                  ? String(Math.round((batch.total_hatched || 0) / batch.total_eggs_set * 100))
                  : '0';
              }
            }
            break;
          }

          case 'health_update': {
            if (contextData.birdId) {
              const { data: bird } = await supabase
                .from('farm_birds')
                .select(`
                  display_name, leg_band_id, health_status, current_weight_kg,
                  farm_breed:farm_breeds (
                    local_name,
                    global_breed:global_breeds (common_name)
                  )
                `)
                .eq('id', contextData.birdId)
                .single();

              if (bird) {
                data.bird_name = bird.display_name || bird.leg_band_id || 'Our bird';
                data.health_status = bird.health_status || 'great';
                data.weight = bird.current_weight_kg ? String(bird.current_weight_kg) : 'healthy';
                const farmBreed = bird.farm_breed as any;
                data.breed_name = farmBreed?.local_name || 
                                 farmBreed?.global_breed?.common_name || 
                                 'heritage breed';
              }
            }
            break;
          }
        }
      } catch (error) {
        console.error('Error fetching share data:', error);
      }

      setShareData(data);
      setLoading(false);
    };

    fetchShareData();
  }, [selectedTemplate, contextData, currentFarm, templateType]);

  // Process template with data
  useEffect(() => {
    if (!selectedTemplate?.template_text) return;

    let result = selectedTemplate.template_text;
    for (const [key, value] of Object.entries(shareData)) {
      const placeholder = `[${key.toUpperCase()}]`;
      result = result.replace(new RegExp(placeholder.replace(/[[\]]/g, '\\$&'), 'g'), value || '');
    }
    
    setProcessedText(result);
    setEditedText(result);
    onTextReady?.(result);
  }, [selectedTemplate, shareData, onTextReady]);

  // Notify parent when edited text changes
  useEffect(() => {
    if (editedText && editedText !== processedText) {
      onTextReady?.(editedText);
    }
  }, [editedText, processedText, onTextReady]);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(editedText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast({ title: 'Copied to clipboard!' });
  };

  const handleShareNative = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          text: editedText,
        });
      } catch (err) {
        // User cancelled or error
      }
    } else {
      handleCopy();
    }
  };

  const handleShareFacebook = () => {
    const url = `https://www.facebook.com/sharer/sharer.php?quote=${encodeURIComponent(editedText)}`;
    window.open(url, '_blank', 'width=600,height=400');
  };

  const handleShareTwitter = () => {
    const url = `https://twitter.com/intent/tweet?text=${encodeURIComponent(editedText)}`;
    window.open(url, '_blank', 'width=600,height=400');
  };

  const handleShareWhatsApp = () => {
    const url = `https://wa.me/?text=${encodeURIComponent(editedText)}`;
    window.open(url, '_blank');
  };

  const handleShareEmail = () => {
    const subject = `News from ${currentFarm?.farm_name || 'the farm'}!`;
    const url = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(editedText)}`;
    window.location.href = url;
  };

  if (loading && templates.length === 0) {
    return (
      <Card>
        <CardContent className="py-8 text-center">
          <div className="animate-pulse">Loading share templates...</div>
        </CardContent>
      </Card>
    );
  }

  if (templates.length === 0) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-muted-foreground">
          No share templates available for this type.
        </CardContent>
      </Card>
    );
  }

  // Inline mode - just the template selector and textarea, no buttons
  if (inline) {
    return (
      <div className="space-y-4">
        {/* Template selector */}
        {templates.length > 1 && (
          <div className="flex flex-wrap gap-2">
            {templates.map(template => (
              <Badge
                key={template.id}
                variant={selectedTemplate?.id === template.id ? "default" : "outline"}
                className="cursor-pointer"
                onClick={() => setSelectedTemplate(template)}
              >
                {template.template_name}
              </Badge>
            ))}
          </div>
        )}

        {/* Editable text */}
        <Textarea
          value={editedText}
          onChange={(e) => {
            setEditedText(e.target.value);
            onTextReady?.(e.target.value);
          }}
          rows={4}
          className="text-sm"
          placeholder="Your share text..."
        />
      </div>
    );
  }

  return (
    <Card className="shadow-warm">
      <CardHeader className="pb-2">
        <CardTitle className="font-heading flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-farm-gold" />
          Share Your News!
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Template selector */}
        {templates.length > 1 && (
          <div className="flex flex-wrap gap-2">
            {templates.map(template => (
              <Badge
                key={template.id}
                variant={selectedTemplate?.id === template.id ? "default" : "outline"}
                className="cursor-pointer"
                onClick={() => setSelectedTemplate(template)}
              >
                {template.template_name}
              </Badge>
            ))}
          </div>
        )}

        {/* Editable text */}
        <Textarea
          value={editedText}
          onChange={(e) => setEditedText(e.target.value)}
          rows={4}
          className="text-sm"
          placeholder="Your share text..."
        />

        {/* Share buttons */}
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
          {/* Native Share (most prominent) */}
          {'share' in navigator && (
            <Button
              variant="default"
              size="sm"
              onClick={handleShareNative}
              className="col-span-3 sm:col-span-2"
            >
              <Share2 className="h-4 w-4 mr-2" />
              Share
            </Button>
          )}

          {/* Copy */}
          <Button
            variant="outline"
            size="sm"
            onClick={handleCopy}
            className={cn(copied && "bg-green-100 text-green-700")}
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          </Button>

          {/* Facebook */}
          <Button
            variant="outline"
            size="sm"
            onClick={handleShareFacebook}
          >
            <Facebook className="h-4 w-4" />
          </Button>

          {/* Twitter/X */}
          <Button
            variant="outline"
            size="sm"
            onClick={handleShareTwitter}
          >
            <Twitter className="h-4 w-4" />
          </Button>

          {/* WhatsApp */}
          <Button
            variant="outline"
            size="sm"
            onClick={handleShareWhatsApp}
          >
            <MessageCircle className="h-4 w-4" />
          </Button>

          {/* Email */}
          <Button
            variant="outline"
            size="sm"
            onClick={handleShareEmail}
          >
            <Mail className="h-4 w-4" />
          </Button>
        </div>

        {/* Close button if onClose provided */}
        {onClose && (
          <Button variant="ghost" size="sm" onClick={onClose} className="w-full">
            Done
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
