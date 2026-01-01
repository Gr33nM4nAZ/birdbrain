import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { toast } from 'sonner';
import type { ShareTemplate } from '@/pages/ShareTemplates';

interface TemplateEditorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  template: ShareTemplate | null;
  templateTypes: { value: string; label: string }[];
}

interface FormValues {
  template_name: string;
  template_key: string;
  template_type: string;
  template_text: string;
  description: string;
  is_active: boolean;
}

const availablePlaceholders = [
  { key: 'FARM_NAME', description: 'Your farm name' },
  { key: 'BIRD_NAME', description: 'Bird display name' },
  { key: 'BREED_NAME', description: 'Breed name' },
  { key: 'COLOR_DESCRIPTION', description: 'Bird color' },
  { key: 'EGG_COLOR', description: 'Egg shell color' },
  { key: 'QUANTITY', description: 'Number of items' },
  { key: 'PRICE', description: 'Sale price' },
  { key: 'HATCH_DATE', description: 'Expected hatch date' },
  { key: 'TOTAL_HATCHED', description: 'Total chicks hatched' },
  { key: 'HATCH_RATE', description: 'Hatch success rate %' },
  { key: 'HEALTH_STATUS', description: 'Bird health status' },
];

export function TemplateEditorDialog({
  open,
  onOpenChange,
  template,
  templateTypes,
}: TemplateEditorDialogProps) {
  const queryClient = useQueryClient();
  const isEditing = !!template;

  const form = useForm<FormValues>({
    defaultValues: {
      template_name: '',
      template_key: '',
      template_type: 'new_bird',
      template_text: '',
      description: '',
      is_active: true,
    },
  });

  useEffect(() => {
    if (template) {
      form.reset({
        template_name: template.template_name,
        template_key: template.template_key,
        template_type: template.template_type,
        template_text: template.template_text,
        description: template.description || '',
        is_active: template.is_active,
      });
    } else {
      form.reset({
        template_name: '',
        template_key: '',
        template_type: 'new_bird',
        template_text: '',
        description: '',
        is_active: true,
      });
    }
  }, [template, form]);

  // Extract placeholders from template text
  const templateText = form.watch('template_text');
  const extractedPlaceholders = templateText.match(/\[([A-Z_]+)\]/g)?.map(p => p.slice(1, -1)) || [];

  const mutation = useMutation({
    mutationFn: async (values: FormValues) => {
      const data = {
        template_name: values.template_name,
        template_key: values.template_key || values.template_name.toLowerCase().replace(/\s+/g, '_'),
        template_type: values.template_type,
        template_text: values.template_text,
        description: values.description || null,
        is_active: values.is_active,
        required_fields: extractedPlaceholders.map(p => p.toLowerCase()),
      };

      if (isEditing && template) {
        const { error } = await supabase
          .from('social_share_templates')
          .update(data)
          .eq('id', template.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('social_share_templates')
          .insert(data);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['share-templates'] });
      toast.success(isEditing ? 'Template updated' : 'Template created');
      onOpenChange(false);
    },
    onError: (error) => {
      toast.error('Failed to save template');
      console.error(error);
    },
  });

  const insertPlaceholder = (key: string) => {
    const current = form.getValues('template_text');
    form.setValue('template_text', current + `[${key}]`);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? 'Edit Template' : 'Create Template'}
          </DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit((v) => mutation.mutate(v))} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="template_name"
                rules={{ required: 'Name is required' }}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Template Name</FormLabel>
                    <FormControl>
                      <Input placeholder="First Egg Celebration" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="template_type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Type</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {templateTypes.map((type) => (
                          <SelectItem key={type.value} value={type.value}>
                            {type.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description (optional)</FormLabel>
                  <FormControl>
                    <Input placeholder="A brief description of when to use this template" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="template_text"
              rules={{ required: 'Template text is required' }}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Template Text</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Welcome to the flock! Meet [BIRD_NAME], our newest [BREED_NAME]!"
                      className="min-h-[120px] font-mono text-sm"
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>
                    Use [PLACEHOLDER] syntax for dynamic content
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="space-y-2">
              <FormLabel>Available Placeholders</FormLabel>
              <div className="flex flex-wrap gap-1">
                {availablePlaceholders.map((p) => (
                  <Badge
                    key={p.key}
                    variant="outline"
                    className="cursor-pointer hover:bg-primary/10 transition-colors"
                    onClick={() => insertPlaceholder(p.key)}
                    title={p.description}
                  >
                    [{p.key}]
                  </Badge>
                ))}
              </div>
            </div>

            {extractedPlaceholders.length > 0 && (
              <div className="p-3 bg-muted rounded-md space-y-1">
                <p className="text-sm font-medium">Detected Placeholders:</p>
                <div className="flex flex-wrap gap-1">
                  {extractedPlaceholders.map((p) => (
                    <Badge key={p} variant="secondary" className="font-mono text-xs">
                      {p.toLowerCase()}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            <FormField
              control={form.control}
              name="is_active"
              render={({ field }) => (
                <FormItem className="flex items-center justify-between rounded-lg border p-3">
                  <div>
                    <FormLabel className="text-base">Active</FormLabel>
                    <FormDescription>
                      Active templates appear in the share dialog
                    </FormDescription>
                  </div>
                  <FormControl>
                    <Switch checked={field.value} onCheckedChange={field.onChange} />
                  </FormControl>
                </FormItem>
              )}
            />

            <div className="flex justify-end gap-2 pt-4">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={mutation.isPending}>
                {mutation.isPending ? 'Saving...' : isEditing ? 'Update' : 'Create'}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
