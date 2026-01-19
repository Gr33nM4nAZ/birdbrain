import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { EggIcon } from '@/components/EggIcon';
import { Pencil, Trash2 } from 'lucide-react';

interface FarmBreed {
  id: string;
  local_name: string | null;
  is_custom: boolean;
  egg_shell_color: string | null;
  notes: string | null;
  global_breeds?: {
    common_name: string;
    egg_shell_color: string | null;
  } | null;
}

interface FarmBreedCardProps {
  breed: FarmBreed;
  onEdit: () => void;
  onDelete: () => void;
}

export function FarmBreedCard({ breed, onEdit, onDelete }: FarmBreedCardProps) {
  const displayName = breed.local_name || breed.global_breeds?.common_name || 'Unknown Breed';
  const eggColor = breed.egg_shell_color || breed.global_breeds?.egg_shell_color;

  return (
    <Card className="shadow-warm hover:shadow-warm-lg transition-shadow">
      <CardContent className="p-3 flex items-center gap-3">
        <div className="shrink-0">
          <EggIcon color={eggColor} size="md" />
        </div>
        
        <div className="flex-1 min-w-0">
          <p className="font-medium text-sm truncate">{displayName}</p>
          <div className="flex items-center gap-1.5">
            {breed.is_custom && (
              <span className="text-xs text-muted-foreground">(custom)</span>
            )}
            {breed.local_name && breed.global_breeds?.common_name && (
              <span className="text-xs text-muted-foreground truncate">
                {breed.global_breeds.common_name}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={(e) => {
              e.stopPropagation();
              onEdit();
            }}
          >
            <Pencil className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-destructive hover:text-destructive"
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
