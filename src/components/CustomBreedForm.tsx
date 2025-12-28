import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useFarm } from '@/hooks/useFarm';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { GitMerge, Egg, Thermometer, Scale, Bird, Feather, Baby, Loader2 } from 'lucide-react';

interface BreedOption {
  id: string;
  name: string;
  isGlobal: boolean;
  species_group?: string;
  eggs_per_year_estimate?: number;
  avg_male_weight_kg?: number;
  avg_female_weight_kg?: number;
  incubation_period_days?: number;
  egg_shell_color?: string;
  egg_size?: string;
  temperament_summary?: string;
}

interface CustomBreedFormProps {
  onSuccess: () => void;
  onCancel: () => void;
}

const SPECIES_GROUPS = ['Chicken', 'Duck', 'Goose', 'Turkey', 'Quail', 'Guinea Fowl'];
const PURPOSES = ['Eggs', 'Meat', 'Dual-Purpose', 'Ornamental', 'Guard', 'Pets'];
const EGG_SIZES = ['Tiny', 'Small', 'Medium', 'Large', 'Extra Large', 'Jumbo'];
const EGG_COLORS = ['White', 'Brown', 'Cream', 'Blue', 'Green', 'Olive', 'Pink', 'Speckled', 'Chocolate'];
const NOISE_LEVELS = ['Quiet', 'Low', 'Moderate', 'Loud', 'Very Loud'];
const BROODINESS_OPTIONS = ['Rarely', 'Sometimes', 'Often', 'Very Broody'];
const TOLERANCE_OPTIONS = ['Poor', 'Moderate', 'Good', 'Excellent'];

export function CustomBreedForm({ onSuccess, onCancel }: CustomBreedFormProps) {
  const { currentFarm } = useFarm();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [isCrossbreed, setIsCrossbreed] = useState(false);
  const [breedOptions, setBreedOptions] = useState<BreedOption[]>([]);

  // Form state
  const [form, setForm] = useState({
    local_name: '',
    species_group: '',
    primary_purpose: '',
    recognized_color_varieties: '',
    notes: '',
    sire_breed_id: '',
    dam_breed_id: '',
    avg_male_weight_kg: '',
    avg_female_weight_kg: '',
    eggs_per_year_estimate: '',
    egg_size: '',
    egg_shell_color: '',
    temperament_summary: '',
    noise_level: '',
    broodiness_tendency: '',
    beginner_friendly: false,
    heat_tolerance: '',
    cold_tolerance: '',
    incubation_period_days: '',
  });

  // Fetch available breeds for parent selection
  useEffect(() => {
    const fetchBreeds = async () => {
      // Get global breeds
      const { data: globalBreeds } = await supabase
        .from('global_breeds')
        .select('id, common_name, species_group, eggs_per_year_estimate, avg_male_weight_kg, avg_female_weight_kg, incubation_period_days, egg_shell_color, egg_size, temperament_summary')
        .order('common_name');

      // Get farm breeds (if farm exists)
      let farmBreedOptions: BreedOption[] = [];
      if (currentFarm) {
        const { data: farmBreeds } = await supabase
          .from('farm_breeds')
          .select('id, local_name, species_group, eggs_per_year_estimate, avg_male_weight_kg, avg_female_weight_kg, incubation_period_days, egg_shell_color, egg_size, temperament_summary, global_breeds(common_name)')
          .eq('farm_id', currentFarm.id);

        farmBreedOptions = (farmBreeds || []).map(fb => ({
          id: fb.id,
          name: fb.local_name || (fb.global_breeds as any)?.common_name || 'Unknown',
          isGlobal: false,
          species_group: fb.species_group || undefined,
          eggs_per_year_estimate: fb.eggs_per_year_estimate || undefined,
          avg_male_weight_kg: fb.avg_male_weight_kg || undefined,
          avg_female_weight_kg: fb.avg_female_weight_kg || undefined,
          incubation_period_days: fb.incubation_period_days || undefined,
          egg_shell_color: fb.egg_shell_color || undefined,
          egg_size: fb.egg_size || undefined,
          temperament_summary: fb.temperament_summary || undefined,
        }));
      }

      const globalOptions: BreedOption[] = (globalBreeds || []).map(gb => ({
        id: gb.id,
        name: gb.common_name,
        isGlobal: true,
        species_group: gb.species_group || undefined,
        eggs_per_year_estimate: gb.eggs_per_year_estimate || undefined,
        avg_male_weight_kg: gb.avg_male_weight_kg || undefined,
        avg_female_weight_kg: gb.avg_female_weight_kg || undefined,
        incubation_period_days: gb.incubation_period_days || undefined,
        egg_shell_color: gb.egg_shell_color || undefined,
        egg_size: gb.egg_size || undefined,
        temperament_summary: gb.temperament_summary || undefined,
      }));

      setBreedOptions([...farmBreedOptions, ...globalOptions]);
    };

    fetchBreeds();
  }, [currentFarm]);

  // Auto-suggest stats when both parents are selected
  useEffect(() => {
    if (!isCrossbreed || !form.sire_breed_id || !form.dam_breed_id) return;

    const sire = breedOptions.find(b => b.id === form.sire_breed_id);
    const dam = breedOptions.find(b => b.id === form.dam_breed_id);

    if (sire && dam) {
      const avgEggs = Math.round(((sire.eggs_per_year_estimate || 0) + (dam.eggs_per_year_estimate || 0)) / 2);
      const avgMaleWeight = ((sire.avg_male_weight_kg || 0) + (dam.avg_male_weight_kg || 0)) / 2;
      const avgFemaleWeight = ((sire.avg_female_weight_kg || 0) + (dam.avg_female_weight_kg || 0)) / 2;
      const avgIncubation = Math.round(((sire.incubation_period_days || 21) + (dam.incubation_period_days || 21)) / 2);

      setForm(prev => ({
        ...prev,
        species_group: prev.species_group || sire.species_group || dam.species_group || '',
        eggs_per_year_estimate: prev.eggs_per_year_estimate || (avgEggs > 0 ? avgEggs.toString() : ''),
        avg_male_weight_kg: prev.avg_male_weight_kg || (avgMaleWeight > 0 ? avgMaleWeight.toFixed(1) : ''),
        avg_female_weight_kg: prev.avg_female_weight_kg || (avgFemaleWeight > 0 ? avgFemaleWeight.toFixed(1) : ''),
        incubation_period_days: prev.incubation_period_days || avgIncubation.toString(),
        egg_shell_color: prev.egg_shell_color || sire.egg_shell_color || dam.egg_shell_color || '',
        egg_size: prev.egg_size || sire.egg_size || dam.egg_size || '',
      }));

      // Auto-generate breed name suggestion
      if (!form.local_name) {
        setForm(prev => ({
          ...prev,
          local_name: `${sire.name.split(' ')[0]} × ${dam.name.split(' ')[0]} Cross`,
        }));
      }
    }
  }, [form.sire_breed_id, form.dam_breed_id, isCrossbreed, breedOptions]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentFarm) return;

    if (!form.local_name.trim()) {
      toast({ variant: 'destructive', title: 'Error', description: 'Breed name is required' });
      return;
    }

    if (!form.species_group) {
      toast({ variant: 'destructive', title: 'Error', description: 'Species group is required' });
      return;
    }

    setIsLoading(true);

    // Find the farm_breed_id for parent breeds if they're global breeds
    let sireBreedId = form.sire_breed_id || null;
    let damBreedId = form.dam_breed_id || null;

    // For now, we store the breed reference directly
    // In a future iteration, we could resolve global breed IDs to farm_breed IDs

    const insertData: any = {
      farm_id: currentFarm.id,
      local_name: form.local_name.trim(),
      is_custom: true,
      species_group: form.species_group,
      primary_purpose: form.primary_purpose || null,
      recognized_color_varieties: form.recognized_color_varieties || null,
      notes: form.notes || null,
      sire_breed_id: isCrossbreed && sireBreedId ? sireBreedId : null,
      dam_breed_id: isCrossbreed && damBreedId ? damBreedId : null,
      avg_male_weight_kg: form.avg_male_weight_kg ? parseFloat(form.avg_male_weight_kg) : null,
      avg_female_weight_kg: form.avg_female_weight_kg ? parseFloat(form.avg_female_weight_kg) : null,
      eggs_per_year_estimate: form.eggs_per_year_estimate ? parseInt(form.eggs_per_year_estimate) : null,
      egg_size: form.egg_size || null,
      egg_shell_color: form.egg_shell_color || null,
      temperament_summary: form.temperament_summary || null,
      noise_level: form.noise_level || null,
      broodiness_tendency: form.broodiness_tendency || null,
      beginner_friendly: form.beginner_friendly,
      heat_tolerance: form.heat_tolerance || null,
      cold_tolerance: form.cold_tolerance || null,
      incubation_period_days: form.incubation_period_days ? parseInt(form.incubation_period_days) : null,
    };

    // Remove parent breed references if they're global breeds (not farm breeds yet)
    const sireOption = breedOptions.find(b => b.id === form.sire_breed_id);
    const damOption = breedOptions.find(b => b.id === form.dam_breed_id);
    if (sireOption?.isGlobal) insertData.sire_breed_id = null;
    if (damOption?.isGlobal) insertData.dam_breed_id = null;

    const { error } = await supabase.from('farm_breeds').insert(insertData);

    setIsLoading(false);

    if (error) {
      toast({ variant: 'destructive', title: 'Error', description: error.message });
    } else {
      toast({ title: 'Custom breed created!', description: `${form.local_name} has been added to your farm.` });
      onSuccess();
    }
  };

  const filteredSireBreeds = breedOptions.filter(b => 
    !form.species_group || !b.species_group || b.species_group === form.species_group
  );
  const filteredDamBreeds = breedOptions.filter(b => 
    !form.species_group || !b.species_group || b.species_group === form.species_group
  );

  return (
    <ScrollArea className="h-[75vh] pr-4">
      <form onSubmit={handleSubmit} className="space-y-6 pb-4">
        {/* Crossbreed Toggle */}
        <Card className="border-dashed">
          <CardContent className="pt-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <GitMerge className="h-5 w-5 text-primary" />
                <div>
                  <p className="font-medium">Is this a Crossbreed?</p>
                  <p className="text-sm text-muted-foreground">Select parent breeds to auto-calculate estimated stats</p>
                </div>
              </div>
              <Switch
                checked={isCrossbreed}
                onCheckedChange={setIsCrossbreed}
              />
            </div>
          </CardContent>
        </Card>

        {/* Basic Info Section */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Bird className="h-4 w-4" />
              Basic Information
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2">
                <Label htmlFor="local_name">Breed Name *</Label>
                <Input
                  id="local_name"
                  value={form.local_name}
                  onChange={(e) => setForm({ ...form, local_name: e.target.value })}
                  placeholder="e.g., Golden Comet, Olive Egger"
                  required
                />
              </div>

              <div>
                <Label htmlFor="species_group">Species *</Label>
                <Select value={form.species_group} onValueChange={(v) => setForm({ ...form, species_group: v })}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select species" />
                  </SelectTrigger>
                  <SelectContent>
                    {SPECIES_GROUPS.map(s => (
                      <SelectItem key={s} value={s}>{s}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="primary_purpose">Primary Purpose</Label>
                <Select value={form.primary_purpose} onValueChange={(v) => setForm({ ...form, primary_purpose: v })}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select purpose" />
                  </SelectTrigger>
                  <SelectContent>
                    {PURPOSES.map(p => (
                      <SelectItem key={p} value={p}>{p}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="col-span-2">
                <Label htmlFor="recognized_color_varieties">Color Varieties</Label>
                <Input
                  id="recognized_color_varieties"
                  value={form.recognized_color_varieties}
                  onChange={(e) => setForm({ ...form, recognized_color_varieties: e.target.value })}
                  placeholder="e.g., Black, White, Buff, Splash"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Parent Breeds Section (Crossbreed only) */}
        {isCrossbreed && (
          <Card className="border-primary/30 bg-primary/5">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <GitMerge className="h-4 w-4 text-primary" />
                Parent Breeds
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="sire_breed">Sire (Father)</Label>
                  <Select value={form.sire_breed_id} onValueChange={(v) => setForm({ ...form, sire_breed_id: v })}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select sire breed" />
                    </SelectTrigger>
                    <SelectContent>
                      {filteredSireBreeds.map(b => (
                        <SelectItem key={b.id} value={b.id}>
                          {b.name} {b.isGlobal && <span className="text-muted-foreground">(Global)</span>}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="dam_breed">Dam (Mother)</Label>
                  <Select value={form.dam_breed_id} onValueChange={(v) => setForm({ ...form, dam_breed_id: v })}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select dam breed" />
                    </SelectTrigger>
                    <SelectContent>
                      {filteredDamBreeds.map(b => (
                        <SelectItem key={b.id} value={b.id}>
                          {b.name} {b.isGlobal && <span className="text-muted-foreground">(Global)</span>}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {form.sire_breed_id && form.dam_breed_id && (
                <p className="text-sm text-muted-foreground bg-background/50 p-2 rounded">
                  ✨ Stats below have been estimated from parent breeds. Feel free to adjust!
                </p>
              )}
            </CardContent>
          </Card>
        )}

        {/* Physical Characteristics */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Scale className="h-4 w-4" />
              Physical Characteristics
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="avg_male_weight_kg">Avg Male Weight (kg)</Label>
                <Input
                  id="avg_male_weight_kg"
                  type="number"
                  step="0.1"
                  min="0"
                  value={form.avg_male_weight_kg}
                  onChange={(e) => setForm({ ...form, avg_male_weight_kg: e.target.value })}
                  placeholder="e.g., 3.5"
                />
              </div>

              <div>
                <Label htmlFor="avg_female_weight_kg">Avg Female Weight (kg)</Label>
                <Input
                  id="avg_female_weight_kg"
                  type="number"
                  step="0.1"
                  min="0"
                  value={form.avg_female_weight_kg}
                  onChange={(e) => setForm({ ...form, avg_female_weight_kg: e.target.value })}
                  placeholder="e.g., 2.5"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Egg Production */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Egg className="h-4 w-4" />
              Egg Production
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-3 gap-4">
              <div>
                <Label htmlFor="eggs_per_year_estimate">Eggs/Year</Label>
                <Input
                  id="eggs_per_year_estimate"
                  type="number"
                  min="0"
                  max="365"
                  value={form.eggs_per_year_estimate}
                  onChange={(e) => setForm({ ...form, eggs_per_year_estimate: e.target.value })}
                  placeholder="e.g., 280"
                />
              </div>

              <div>
                <Label htmlFor="egg_size">Egg Size</Label>
                <Select value={form.egg_size} onValueChange={(v) => setForm({ ...form, egg_size: v })}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select size" />
                  </SelectTrigger>
                  <SelectContent>
                    {EGG_SIZES.map(s => (
                      <SelectItem key={s} value={s}>{s}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="egg_shell_color">Shell Color</Label>
                <Select value={form.egg_shell_color} onValueChange={(v) => setForm({ ...form, egg_shell_color: v })}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select color" />
                  </SelectTrigger>
                  <SelectContent>
                    {EGG_COLORS.map(c => (
                      <SelectItem key={c} value={c}>{c}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Temperament & Care */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Feather className="h-4 w-4" />
              Temperament & Care
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="temperament_summary">Temperament</Label>
              <Textarea
                id="temperament_summary"
                value={form.temperament_summary}
                onChange={(e) => setForm({ ...form, temperament_summary: e.target.value })}
                placeholder="e.g., Docile, friendly, curious. Good foragers and winter layers."
                rows={2}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="noise_level">Noise Level</Label>
                <Select value={form.noise_level} onValueChange={(v) => setForm({ ...form, noise_level: v })}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select level" />
                  </SelectTrigger>
                  <SelectContent>
                    {NOISE_LEVELS.map(n => (
                      <SelectItem key={n} value={n}>{n}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="broodiness_tendency">Broodiness</Label>
                <Select value={form.broodiness_tendency} onValueChange={(v) => setForm({ ...form, broodiness_tendency: v })}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select tendency" />
                  </SelectTrigger>
                  <SelectContent>
                    {BROODINESS_OPTIONS.map(b => (
                      <SelectItem key={b} value={b}>{b}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <Switch
                id="beginner_friendly"
                checked={form.beginner_friendly}
                onCheckedChange={(checked) => setForm({ ...form, beginner_friendly: checked })}
              />
              <Label htmlFor="beginner_friendly" className="flex items-center gap-2 cursor-pointer">
                <Baby className="h-4 w-4 text-primary" />
                Beginner Friendly
              </Label>
            </div>
          </CardContent>
        </Card>

        {/* Climate & Incubation */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Thermometer className="h-4 w-4" />
              Climate & Incubation
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-4">
              <div>
                <Label htmlFor="heat_tolerance">Heat Tolerance</Label>
                <Select value={form.heat_tolerance} onValueChange={(v) => setForm({ ...form, heat_tolerance: v })}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select" />
                  </SelectTrigger>
                  <SelectContent>
                    {TOLERANCE_OPTIONS.map(t => (
                      <SelectItem key={t} value={t}>{t}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="cold_tolerance">Cold Tolerance</Label>
                <Select value={form.cold_tolerance} onValueChange={(v) => setForm({ ...form, cold_tolerance: v })}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select" />
                  </SelectTrigger>
                  <SelectContent>
                    {TOLERANCE_OPTIONS.map(t => (
                      <SelectItem key={t} value={t}>{t}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="incubation_period_days">Incubation (days)</Label>
                <Input
                  id="incubation_period_days"
                  type="number"
                  min="14"
                  max="40"
                  value={form.incubation_period_days}
                  onChange={(e) => setForm({ ...form, incubation_period_days: e.target.value })}
                  placeholder="e.g., 21"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Notes */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Additional Notes</CardTitle>
          </CardHeader>
          <CardContent>
            <Textarea
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Any other information about this breed..."
              rows={3}
            />
          </CardContent>
        </Card>

        {/* Actions */}
        <div className="flex gap-3 pt-2">
          <Button type="button" variant="outline" onClick={onCancel} className="flex-1">
            Cancel
          </Button>
          <Button type="submit" disabled={isLoading} className="flex-1">
            {isLoading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            Create Breed
          </Button>
        </div>
      </form>
    </ScrollArea>
  );
}
