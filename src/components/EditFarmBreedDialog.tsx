import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

interface FarmBreed {
  id: string;
  local_name: string | null;
  is_custom: boolean;
  notes: string | null;
  egg_shell_color: string | null;
  egg_size: string | null;
  eggs_per_year_estimate: number | null;
  avg_male_weight_kg: number | null;
  avg_female_weight_kg: number | null;
  temperament_summary: string | null;
  heat_tolerance: string | null;
  cold_tolerance: string | null;
  incubation_period_days: number | null;
  global_breeds?: {
    common_name: string;
    egg_shell_color: string | null;
  } | null;
}

interface EditFarmBreedDialogProps {
  breed: FarmBreed | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (breedId: string, updates: Partial<FarmBreed>) => Promise<void>;
}

const EGG_SIZES = ['Small', 'Medium', 'Large', 'Extra Large', 'Jumbo'];
const EGG_COLORS = ['White', 'Brown', 'Light Brown', 'Dark Brown', 'Blue', 'Green', 'Cream', 'Speckled', 'Olive'];
const TOLERANCE_LEVELS = ['Low', 'Moderate', 'High', 'Extreme'];
const KG_TO_LBS = 2.205;

export function EditFarmBreedDialog({ breed, open, onOpenChange, onSave }: EditFarmBreedDialogProps) {
  const [localName, setLocalName] = useState('');
  const [notes, setNotes] = useState('');
  const [eggShellColor, setEggShellColor] = useState('');
  const [eggSize, setEggSize] = useState('');
  const [eggsPerYear, setEggsPerYear] = useState('');
  const [maleWeight, setMaleWeight] = useState('');
  const [femaleWeight, setFemaleWeight] = useState('');
  const [temperament, setTemperament] = useState('');
  const [heatTolerance, setHeatTolerance] = useState('');
  const [coldTolerance, setColdTolerance] = useState('');
  const [incubationDays, setIncubationDays] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (breed) {
      setLocalName(breed.local_name || '');
      setNotes(breed.notes || '');
      setEggShellColor(breed.egg_shell_color || '');
      setEggSize(breed.egg_size || '');
      setEggsPerYear(breed.eggs_per_year_estimate?.toString() || '');
      setMaleWeight(breed.avg_male_weight_kg 
        ? (breed.avg_male_weight_kg * KG_TO_LBS).toFixed(1) 
        : '');
      setFemaleWeight(breed.avg_female_weight_kg 
        ? (breed.avg_female_weight_kg * KG_TO_LBS).toFixed(1) 
        : '');
      setTemperament(breed.temperament_summary || '');
      setHeatTolerance(breed.heat_tolerance || '');
      setColdTolerance(breed.cold_tolerance || '');
      setIncubationDays(breed.incubation_period_days?.toString() || '');
    }
  }, [breed]);

  const handleSave = async () => {
    if (!breed) return;
    setSaving(true);
    try {
      const updates: Partial<FarmBreed> = {
        local_name: localName || null,
        notes: notes || null,
      };

      // For custom breeds, allow editing more fields
      if (breed.is_custom) {
        updates.egg_shell_color = eggShellColor || null;
        updates.egg_size = eggSize || null;
        updates.eggs_per_year_estimate = eggsPerYear ? parseInt(eggsPerYear) : null;
        updates.avg_male_weight_kg = maleWeight ? parseFloat(maleWeight) / KG_TO_LBS : null;
        updates.avg_female_weight_kg = femaleWeight ? parseFloat(femaleWeight) / KG_TO_LBS : null;
        updates.temperament_summary = temperament || null;
        updates.heat_tolerance = heatTolerance || null;
        updates.cold_tolerance = coldTolerance || null;
        updates.incubation_period_days = incubationDays ? parseInt(incubationDays) : null;
      }

      await onSave(breed.id, updates);
      onOpenChange(false);
    } finally {
      setSaving(false);
    }
  };

  if (!breed) return null;

  const displayName = breed.global_breeds?.common_name || 'Custom Breed';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh]">
        <DialogHeader>
          <DialogTitle>Edit {displayName}</DialogTitle>
        </DialogHeader>

        <ScrollArea className="max-h-[60vh] pr-4">
          <div className="space-y-4 py-2">
            {/* Local nickname - always editable */}
            <div className="space-y-2">
              <Label htmlFor="localName">Local Nickname</Label>
              <Input
                id="localName"
                placeholder="e.g., The Speckled Girls"
                value={localName}
                onChange={(e) => setLocalName(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Give this breed a farm-specific name
              </p>
            </div>

            {/* Notes - always editable */}
            <div className="space-y-2">
              <Label htmlFor="notes">Notes</Label>
              <Textarea
                id="notes"
                placeholder="Farm-specific notes about this breed..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={3}
              />
            </div>

            {/* Custom breed specific fields */}
            {breed.is_custom && (
              <>
                <div className="border-t pt-4 mt-4">
                  <p className="text-sm font-medium text-muted-foreground mb-4">
                    Breed Characteristics
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="eggColor">Egg Color</Label>
                    <Select value={eggShellColor} onValueChange={setEggShellColor}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select..." />
                      </SelectTrigger>
                      <SelectContent>
                        {EGG_COLORS.map((color) => (
                          <SelectItem key={color} value={color}>
                            {color}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="eggSize">Egg Size</Label>
                    <Select value={eggSize} onValueChange={setEggSize}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select..." />
                      </SelectTrigger>
                      <SelectContent>
                        {EGG_SIZES.map((size) => (
                          <SelectItem key={size} value={size}>
                            {size}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="eggsPerYear">Eggs Per Year (estimate)</Label>
                  <Input
                    id="eggsPerYear"
                    type="number"
                    placeholder="e.g., 250"
                    value={eggsPerYear}
                    onChange={(e) => setEggsPerYear(e.target.value)}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="maleWeight">Male Weight (lbs)</Label>
                    <Input
                      id="maleWeight"
                      type="number"
                      step="0.1"
                      placeholder="e.g., 7.5"
                      value={maleWeight}
                      onChange={(e) => setMaleWeight(e.target.value)}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="femaleWeight">Female Weight (lbs)</Label>
                    <Input
                      id="femaleWeight"
                      type="number"
                      step="0.1"
                      placeholder="e.g., 5.5"
                      value={femaleWeight}
                      onChange={(e) => setFemaleWeight(e.target.value)}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="temperament">Temperament</Label>
                  <Input
                    id="temperament"
                    placeholder="e.g., Calm and friendly"
                    value={temperament}
                    onChange={(e) => setTemperament(e.target.value)}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="heatTolerance">Heat Tolerance</Label>
                    <Select value={heatTolerance} onValueChange={setHeatTolerance}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select..." />
                      </SelectTrigger>
                      <SelectContent>
                        {TOLERANCE_LEVELS.map((level) => (
                          <SelectItem key={level} value={level}>
                            {level}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="coldTolerance">Cold Tolerance</Label>
                    <Select value={coldTolerance} onValueChange={setColdTolerance}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select..." />
                      </SelectTrigger>
                      <SelectContent>
                        {TOLERANCE_LEVELS.map((level) => (
                          <SelectItem key={level} value={level}>
                            {level}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="incubationDays">Incubation Period (days)</Label>
                  <Input
                    id="incubationDays"
                    type="number"
                    placeholder="e.g., 21"
                    value={incubationDays}
                    onChange={(e) => setIncubationDays(e.target.value)}
                  />
                </div>
              </>
            )}
          </div>
        </ScrollArea>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? 'Saving...' : 'Save Changes'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
