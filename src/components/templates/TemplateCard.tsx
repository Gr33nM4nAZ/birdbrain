import { Edit2, Trash2 } from 'lucide-react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import type { ShareTemplate } from '@/pages/ShareTemplates';

interface TemplateCardProps {
  template: ShareTemplate;
  onEdit: () => void;
  onToggleActive: (active: boolean) => void;
  onDelete: () => void;
}

// Highlight placeholders in template text
function HighlightedText({ text }: { text: string }) {
  const parts = text.split(/(\[[A-Z_]+\])/g);
  
  return (
    <span>
      {parts.map((part, i) => {
        if (/^\[[A-Z_]+\]$/.test(part)) {
          return (
            <span key={i} className="text-primary font-medium bg-primary/10 px-1 rounded">
              {part}
            </span>
          );
        }
        return <span key={i}>{part}</span>;
      })}
    </span>
  );
}

export function TemplateCard({ template, onEdit, onToggleActive, onDelete }: TemplateCardProps) {
  const typeLabels: Record<string, string> = {
    new_bird: 'New Bird',
    first_egg: 'First Egg',
    for_sale: 'For Sale',
    hatch_reveal: 'Hatch Reveal',
    health_update: 'Health Update',
    milestone: 'Milestone',
  };

  return (
    <Card className={`transition-opacity ${!template.is_active ? 'opacity-60' : ''}`}>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-semibold truncate">{template.template_name}</h3>
              <Badge variant="secondary" className="text-xs">
                {typeLabels[template.template_type] || template.template_type}
              </Badge>
            </div>
            {template.description && (
              <p className="text-sm text-muted-foreground mt-1 line-clamp-1">
                {template.description}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Switch
              checked={template.is_active}
              onCheckedChange={onToggleActive}
              aria-label="Toggle active"
            />
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="text-sm leading-relaxed bg-muted/50 p-3 rounded-md line-clamp-4">
          <HighlightedText text={template.template_text} />
        </div>
        
        {template.required_fields && template.required_fields.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {template.required_fields.map((field) => (
              <Badge key={field} variant="outline" className="text-xs font-mono">
                {field}
              </Badge>
            ))}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-2 border-t">
          <Button variant="ghost" size="sm" onClick={onEdit}>
            <Edit2 className="h-4 w-4 mr-1" />
            Edit
          </Button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive">
                <Trash2 className="h-4 w-4 mr-1" />
                Delete
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete Template?</AlertDialogTitle>
                <AlertDialogDescription>
                  This will permanently delete "{template.template_name}". This action cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={onDelete} className="bg-destructive text-destructive-foreground">
                  Delete
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </CardContent>
    </Card>
  );
}
