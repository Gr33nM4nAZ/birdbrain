import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, MessageSquareText } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { AppLayout } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { TemplateCard } from '@/components/templates/TemplateCard';
import { TemplateEditorDialog } from '@/components/templates/TemplateEditorDialog';
import { toast } from 'sonner';

export interface ShareTemplate {
  id: string;
  template_name: string;
  template_key: string;
  template_type: string;
  template_text: string;
  description: string | null;
  required_fields: string[];
  is_active: boolean;
  sort_order: number;
  farm_id: string | null;
}

const templateTypes = [
  { value: 'new_bird', label: 'New Bird' },
  { value: 'first_egg', label: 'First Egg' },
  { value: 'for_sale', label: 'For Sale' },
  { value: 'hatch_reveal', label: 'Hatch Reveal' },
  { value: 'health_update', label: 'Health Update' },
  { value: 'milestone', label: 'Milestone' },
];

export default function ShareTemplates() {
  const queryClient = useQueryClient();
  const [selectedType, setSelectedType] = useState('all');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<ShareTemplate | null>(null);

  const { data: templates = [], isLoading } = useQuery({
    queryKey: ['share-templates'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('social_share_templates')
        .select('*')
        .order('sort_order', { ascending: true });
      
      if (error) throw error;
      return data as ShareTemplate[];
    },
  });

  const toggleActiveMutation = useMutation({
    mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) => {
      const { error } = await supabase
        .from('social_share_templates')
        .update({ is_active })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['share-templates'] });
      toast.success('Template updated');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('social_share_templates')
        .delete()
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['share-templates'] });
      toast.success('Template deleted');
    },
  });

  const filteredTemplates = selectedType === 'all' 
    ? templates 
    : templates.filter(t => t.template_type === selectedType);

  const handleEdit = (template: ShareTemplate) => {
    setEditingTemplate(template);
    setEditorOpen(true);
  };

  const handleCreate = () => {
    setEditingTemplate(null);
    setEditorOpen(true);
  };

  const handleEditorClose = () => {
    setEditorOpen(false);
    setEditingTemplate(null);
  };

  return (
    <AppLayout>
      <div className="container max-w-5xl py-6 space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10">
              <MessageSquareText className="h-6 w-6 text-primary" />
            </div>
            <div>
              <h1 className="text-2xl font-heading font-bold">Share Templates</h1>
              <p className="text-sm text-muted-foreground">
                Manage your Mad-Lib story templates for social sharing
              </p>
            </div>
          </div>
          <Button onClick={handleCreate}>
            <Plus className="h-4 w-4 mr-2" />
            New Template
          </Button>
        </div>

        <Tabs value={selectedType} onValueChange={setSelectedType}>
          <TabsList className="flex-wrap h-auto gap-1">
            <TabsTrigger value="all">All</TabsTrigger>
            {templateTypes.map((type) => (
              <TabsTrigger key={type.value} value={type.value}>
                {type.label}
              </TabsTrigger>
            ))}
          </TabsList>

          <TabsContent value={selectedType} className="mt-6">
            {isLoading ? (
              <div className="grid gap-4 md:grid-cols-2">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-48 rounded-lg bg-muted animate-pulse" />
                ))}
              </div>
            ) : filteredTemplates.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <MessageSquareText className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>No templates found</p>
                <Button variant="outline" className="mt-4" onClick={handleCreate}>
                  Create one
                </Button>
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {filteredTemplates.map((template) => (
                  <TemplateCard
                    key={template.id}
                    template={template}
                    onEdit={() => handleEdit(template)}
                    onToggleActive={(active) => 
                      toggleActiveMutation.mutate({ id: template.id, is_active: active })
                    }
                    onDelete={() => deleteMutation.mutate(template.id)}
                  />
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>

        <TemplateEditorDialog
          open={editorOpen}
          onOpenChange={handleEditorClose}
          template={editingTemplate}
          templateTypes={templateTypes}
        />
      </div>
    </AppLayout>
  );
}
