import { useState, useEffect, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useFarm } from '@/hooks/useFarm';
import { useAuth } from '@/hooks/useAuth';
import { useSubscription } from '@/hooks/useSubscription';
import { AppLayout } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { ArrowLeft, Save, Loader2, Plus, Trash2, Users } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { CalendarIcon } from 'lucide-react';

const SEX_OPTIONS = ['Male', 'Female', 'Unknown'];
const HATCH_SOURCE_TYPES = ['Hatched on Farm', 'Purchased', 'Gifted', 'Rescued', 'Other'];
const BAND_COLORS = ['Red', 'Blue', 'Green', 'Yellow', 'Black', 'White', 'Orange', 'Pink', 'Purple', 'None'];
const HOUSING_TYPES = ['Coop', 'Barn', 'Run', 'Pen', 'Other'];
const FLOCK_PURPOSES = ['Breeding', 'Production', 'Show', 'Pets'];

const FUN_BIRD_NAMES = [
  'Clucky', 'Nugget', 'Henrietta', 'Colonel', 'Pecky', 'Ginger', 'Rosie',
  'Daisy', 'Maple', 'Pepper', 'Sunny', 'Hazel', 'Wren', 'Birdie', 'Sage',
  'Honey', 'Cricket', 'Poppy', 'Olive', 'Goldie', 'Fern', 'Biscuit',
  'Truffle', 'Cinnamon', 'Buttercup', 'Pebbles', 'Patches', 'Dottie',
];

const generateAutoName = (): string => {
  const name = FUN_BIRD_NAMES[Math.floor(Math.random() * FUN_BIRD_NAMES.length)];
  const suffix = Math.floor(Math.random() * 99) + 1;
  return `${name} #${suffix}`;
};

interface BirdRow {
  id: string;
  displayName: string;
  bandColor: string;
  legBandId: string;
  weightLbs: string;
  sexOverride: string;
  breedOverride: string;
}

const createRow = (): BirdRow => ({
  id: crypto.randomUUID(),
  displayName: generateAutoName(),
  bandColor: '',
  legBandId: '',
  weightLbs: '',
  sexOverride: '',
  breedOverride: '',
});

export default function BulkAddBirds() {
  const navigate = useNavigate();
  const { currentFarm } = useFarm();
  const { user } = useAuth();
  const { canAddMoreBirds, plan } = useSubscription();
  const { toast } = useToast();

  const [saving, setSaving] = useState(false);

  // Shared defaults
  const [farmBreedId, setFarmBreedId] = useState('');
  const [sex, setSex] = useState('');
  const [housingId, setHousingId] = useState('');
  const [flockId, setFlockId] = useState('');
  const [hatchSourceType, setHatchSourceType] = useState('');
  const [hatchDate, setHatchDate] = useState<Date | undefined>();
  const [sireId, setSireId] = useState('');
  const [damId, setDamId] = useState('');

  // Bird rows
  const [rows, setRows] = useState<BirdRow[]>([createRow(), createRow()]);

  // Dropdown data
  const [breeds, setBreeds] = useState<any[]>([]);
  const [housing, setHousing] = useState<any[]>([]);
  const [flocks, setFlocks] = useState<any[]>([]);
  const [maleBirds, setMaleBirds] = useState<any[]>([]);
  const [femaleBirds, setFemaleBirds] = useState<any[]>([]);

  // Quick-add dialogs
  const [showAddHousingDialog, setShowAddHousingDialog] = useState(false);
  const [showAddFlockDialog, setShowAddFlockDialog] = useState(false);
  const [savingHousing, setSavingHousing] = useState(false);
  const [savingFlock, setSavingFlock] = useState(false);
  const [newHousingName, setNewHousingName] = useState('');
  const [newHousingType, setNewHousingType] = useState('');
  const [newFlockName, setNewFlockName] = useState('');
  const [newFlockPurpose, setNewFlockPurpose] = useState('');

  useEffect(() => {
    if (!currentFarm) return;
    Promise.all([
      supabase.from('farm_breeds').select('*, global_breeds(common_name, species_group)').eq('farm_id', currentFarm.id),
      supabase.from('housing').select('*').eq('farm_id', currentFarm.id).eq('current_status', 'in use'),
      supabase.from('flocks').select('*').eq('farm_id', currentFarm.id),
      supabase.from('farm_birds').select('id, display_name, leg_band_id, sex, farm_breeds(local_name, global_breeds(common_name))').eq('farm_id', currentFarm.id).eq('sex', 'male'),
      supabase.from('farm_birds').select('id, display_name, leg_band_id, sex, farm_breeds(local_name, global_breeds(common_name))').eq('farm_id', currentFarm.id).eq('sex', 'female'),
    ]).then(([breedsRes, housingRes, flocksRes, malesRes, femalesRes]) => {
      setBreeds(breedsRes.data || []);
      setHousing(housingRes.data || []);
      setFlocks(flocksRes.data || []);
      setMaleBirds(malesRes.data || []);
      setFemaleBirds(femalesRes.data || []);
    });
  }, [currentFarm]);

  const refreshHousing = async () => {
    if (!currentFarm) return;
    const { data } = await supabase.from('housing').select('*').eq('farm_id', currentFarm.id).eq('current_status', 'in use');
    setHousing(data || []);
  };

  const refreshFlocks = async () => {
    if (!currentFarm) return;
    const { data } = await supabase.from('flocks').select('*').eq('farm_id', currentFarm.id);
    setFlocks(data || []);
  };

  const handleAddHousing = async () => {
    if (!currentFarm || !user || !newHousingName || !newHousingType) {
      toast({ title: 'Missing fields', description: 'Please enter name and type', variant: 'destructive' });
      return;
    }
    setSavingHousing(true);
    try {
      const { data, error } = await supabase.from('housing').insert({ farm_id: currentFarm.id, created_by_user_id: user.id, name: newHousingName, type: newHousingType }).select().single();
      if (error) throw error;
      await refreshHousing();
      setHousingId(data.id);
      setShowAddHousingDialog(false);
      setNewHousingName('');
      setNewHousingType('');
      toast({ title: 'Housing added!' });
    } catch {
      toast({ title: 'Error', description: 'Failed to add housing', variant: 'destructive' });
    } finally {
      setSavingHousing(false);
    }
  };

  const handleAddFlock = async () => {
    if (!currentFarm || !user || !newFlockName) {
      toast({ title: 'Missing fields', description: 'Please enter a name', variant: 'destructive' });
      return;
    }
    setSavingFlock(true);
    try {
      const { data, error } = await supabase.from('flocks').insert({ farm_id: currentFarm.id, created_by_user_id: user.id, name: newFlockName, purpose: newFlockPurpose || null }).select().single();
      if (error) throw error;
      await refreshFlocks();
      setFlockId(data.id);
      setShowAddFlockDialog(false);
      setNewFlockName('');
      setNewFlockPurpose('');
      toast({ title: 'Flock added!' });
    } catch {
      toast({ title: 'Error', description: 'Failed to add flock', variant: 'destructive' });
    } finally {
      setSavingFlock(false);
    }
  };

  const addRows = (count: number) => {
    setRows(prev => [...prev, ...Array.from({ length: count }, () => createRow())]);
  };

  const removeRow = (id: string) => {
    setRows(prev => prev.length > 1 ? prev.filter(r => r.id !== id) : prev);
  };

  const updateRow = (id: string, field: keyof BirdRow, value: string) => {
    setRows(prev => prev.map(r => r.id === id ? { ...r, [field]: value } : r));
  };

  const getBreedName = (b: any) => b.local_name || b.global_breeds?.common_name || 'Unnamed Breed';
  const getBirdLabel = (b: any) => {
    const name = b.display_name || b.leg_band_id || 'Unnamed';
    const breed = b.farm_breeds?.local_name || b.farm_breeds?.global_breeds?.common_name || '';
    return breed ? `${name} (${breed})` : name;
  };

  // Check existing bird count for limit enforcement
  const [existingBirdCount, setExistingBirdCount] = useState(0);
  useEffect(() => {
    if (!currentFarm) return;
    supabase.from('farm_birds').select('id', { count: 'exact', head: true }).eq('farm_id', currentFarm.id)
      .then(({ count }) => setExistingBirdCount(count || 0));
  }, [currentFarm]);

  const maxCanAdd = plan?.max_birds ? Math.max(0, plan.max_birds - existingBirdCount) : Infinity;
  const overLimit = rows.length > maxCanAdd;

  const handleSubmit = async () => {
    if (!currentFarm || !user) return;

    if (!farmBreedId || !sex) {
      toast({ title: 'Missing defaults', description: 'Please select at least a breed and sex in the shared defaults.', variant: 'destructive' });
      return;
    }

    if (overLimit) {
      toast({ title: 'Over limit', description: `You can only add ${maxCanAdd} more bird(s) on your current plan.`, variant: 'destructive' });
      return;
    }

    setSaving(true);
    try {
      const birdsToInsert = rows.map(row => {
        const effectiveBreedId = row.breedOverride || farmBreedId;
        const effectiveSex = row.sexOverride || sex;
        const breed = breeds.find(b => b.id === effectiveBreedId);
        const speciesGroup = breed?.global_breeds?.species_group || 'Chicken';

        return {
          farm_id: currentFarm.id,
          created_by_user_id: user.id,
          display_name: row.displayName || generateAutoName(),
          species_group: speciesGroup,
          sex: effectiveSex.toLowerCase(),
          farm_breed_id: effectiveBreedId,
          location_id: housingId || null,
          flock_id: flockId || null,
          hatch_source_type: hatchSourceType || null,
          hatch_date: hatchDate ? format(hatchDate, 'yyyy-MM-dd') : null,
          band_color: row.bandColor || null,
          leg_band_id: row.legBandId || null,
          current_weight_kg: row.weightLbs ? parseFloat(row.weightLbs) / 2.205 : null,
          current_status: 'active',
          pedigree_sire_bird_id: sireId || null,
          pedigree_dam_bird_id: damId || null,
        };
      });

      const { error } = await supabase.from('farm_birds').insert(birdsToInsert);
      if (error) throw error;

      toast({ title: 'Birds added!', description: `${rows.length} bird(s) have been added to your farm.` });
      navigate('/birds');
    } catch (error) {
      console.error('Bulk save error:', error);
      toast({ title: 'Error', description: error instanceof Error ? error.message : 'Failed to save birds', variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  if (!currentFarm) {
    return (
      <AppLayout>
        <div className="flex items-center justify-center h-64">
          <p className="text-muted-foreground">Please select a farm first.</p>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="max-w-4xl mx-auto space-y-6 animate-fade-in">
        {/* Header */}
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild>
            <Link to="/birds"><ArrowLeft className="h-5 w-5" /></Link>
          </Button>
          <div className="flex-1">
            <h1 className="text-3xl font-heading font-bold">Bulk Add Birds</h1>
            <p className="text-muted-foreground">Add multiple birds to {currentFarm.farm_name} at once</p>
          </div>
          <Badge variant="secondary" className="text-base px-3 py-1">
            <Users className="h-4 w-4 mr-1.5" />
            Adding {rows.length} bird{rows.length !== 1 ? 's' : ''}
          </Badge>
        </div>

        {/* Shared Defaults */}
        <Card className="shadow-warm">
          <CardHeader>
            <CardTitle>Shared Defaults</CardTitle>
            <CardDescription>Set once — applies to all birds below. Individual overrides available per row.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {/* Breed */}
            <div className="space-y-2">
              <Label>Breed *</Label>
              <Select value={farmBreedId} onValueChange={setFarmBreedId}>
                <SelectTrigger><SelectValue placeholder="Select breed" /></SelectTrigger>
                <SelectContent>
                  {breeds.map(b => (
                    <SelectItem key={b.id} value={b.id}>{getBreedName(b)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {breeds.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  No breeds yet. <Link to="/breeds" className="text-primary hover:underline">Add a breed first</Link>
                </p>
              )}
            </div>

            {/* Sex */}
            <div className="space-y-2">
              <Label>Sex *</Label>
              <Select value={sex} onValueChange={setSex}>
                <SelectTrigger><SelectValue placeholder="Select sex" /></SelectTrigger>
                <SelectContent>
                  {SEX_OPTIONS.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            {/* Housing */}
            <div className="space-y-2">
              <Label>Housing</Label>
              <Select value={housingId} onValueChange={val => val === '__add_new__' ? setShowAddHousingDialog(true) : setHousingId(val)}>
                <SelectTrigger><SelectValue placeholder="Select housing" /></SelectTrigger>
                <SelectContent>
                  {housing.map(h => <SelectItem key={h.id} value={h.id}>{h.name}</SelectItem>)}
                  <div className="border-t my-1" />
                  <SelectItem value="__add_new__" className="text-primary font-medium">
                    <span className="flex items-center gap-2"><Plus className="h-4 w-4" /> Add New Housing</span>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Flock */}
            <div className="space-y-2">
              <Label>Flock</Label>
              <Select value={flockId} onValueChange={val => val === '__add_new__' ? setShowAddFlockDialog(true) : setFlockId(val)}>
                <SelectTrigger><SelectValue placeholder="Select flock" /></SelectTrigger>
                <SelectContent>
                  {flocks.map(f => <SelectItem key={f.id} value={f.id}>{f.name}</SelectItem>)}
                  <div className="border-t my-1" />
                  <SelectItem value="__add_new__" className="text-primary font-medium">
                    <span className="flex items-center gap-2"><Plus className="h-4 w-4" /> Add New Flock</span>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Hatch Source */}
            <div className="space-y-2">
              <Label>Source</Label>
              <Select value={hatchSourceType} onValueChange={setHatchSourceType}>
                <SelectTrigger><SelectValue placeholder="How acquired" /></SelectTrigger>
                <SelectContent>
                  {HATCH_SOURCE_TYPES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            {/* Hatch Date */}
            <div className="space-y-2">
              <Label>Hatch Date</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className={cn("w-full justify-start text-left font-normal", !hatchDate && "text-muted-foreground")}>
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {hatchDate ? format(hatchDate, 'PPP') : 'Pick a date'}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar mode="single" selected={hatchDate} onSelect={setHatchDate} disabled={d => d > new Date()} initialFocus className="p-3 pointer-events-auto" />
                </PopoverContent>
              </Popover>
            </div>

            {/* Sire */}
            <div className="space-y-2">
              <Label>Sire (Father)</Label>
              <Select value={sireId} onValueChange={setSireId}>
                <SelectTrigger><SelectValue placeholder="None / Unknown" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">None / Unknown</SelectItem>
                  {maleBirds.map(b => <SelectItem key={b.id} value={b.id}>{getBirdLabel(b)}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            {/* Dam */}
            <div className="space-y-2">
              <Label>Dam (Mother)</Label>
              <Select value={damId} onValueChange={setDamId}>
                <SelectTrigger><SelectValue placeholder="None / Unknown" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">None / Unknown</SelectItem>
                  {femaleBirds.map(b => <SelectItem key={b.id} value={b.id}>{getBirdLabel(b)}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Bird Rows */}
        <Card className="shadow-warm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
            <div>
              <CardTitle>Individual Birds</CardTitle>
              <CardDescription>Per-bird details. Override sex or breed per row if needed.</CardDescription>
            </div>
            <div className="flex gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => addRows(1)}>
                <Plus className="h-4 w-4 mr-1" /> Add Row
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => addRows(5)}>+5</Button>
              <Button type="button" variant="outline" size="sm" onClick={() => addRows(10)}>+10</Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {/* Column headers — desktop only */}
            <div className="hidden lg:grid lg:grid-cols-[2rem_1fr_8rem_8rem_6rem_8rem_8rem_2.5rem] gap-2 text-xs font-medium text-muted-foreground px-1">
              <span>#</span>
              <span>Nickname</span>
              <span>Band Color</span>
              <span>Band ID</span>
              <span>Wt (lbs)</span>
              <span>Sex ↕</span>
              <span>Breed ↕</span>
              <span />
            </div>

            {rows.map((row, idx) => (
              <div key={row.id} className="rounded-lg border bg-card p-3 lg:p-0 lg:border-0 lg:bg-transparent">
                <div className="grid gap-2 lg:grid-cols-[2rem_1fr_8rem_8rem_6rem_8rem_8rem_2.5rem] lg:items-center">
                  {/* Row number */}
                  <span className="hidden lg:block text-sm text-muted-foreground font-medium">{idx + 1}</span>

                  {/* Nickname */}
                  <div className="space-y-1 lg:space-y-0">
                    <Label className="lg:hidden text-xs">Nickname</Label>
                    <Input
                      value={row.displayName}
                      onChange={e => updateRow(row.id, 'displayName', e.target.value)}
                      placeholder="Auto-generated"
                      className="h-9"
                    />
                  </div>

                  {/* Band Color */}
                  <div className="space-y-1 lg:space-y-0">
                    <Label className="lg:hidden text-xs">Band Color</Label>
                    <Select value={row.bandColor} onValueChange={v => updateRow(row.id, 'bandColor', v)}>
                      <SelectTrigger className="h-9"><SelectValue placeholder="Color" /></SelectTrigger>
                      <SelectContent>
                        {BAND_COLORS.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Leg Band ID */}
                  <div className="space-y-1 lg:space-y-0">
                    <Label className="lg:hidden text-xs">Band ID</Label>
                    <Input value={row.legBandId} onChange={e => updateRow(row.id, 'legBandId', e.target.value)} placeholder="Band ID" className="h-9" />
                  </div>

                  {/* Weight */}
                  <div className="space-y-1 lg:space-y-0">
                    <Label className="lg:hidden text-xs">Weight (lbs)</Label>
                    <Input value={row.weightLbs} onChange={e => updateRow(row.id, 'weightLbs', e.target.value)} placeholder="lbs" type="number" step="0.1" className="h-9" />
                  </div>

                  {/* Sex override */}
                  <div className="space-y-1 lg:space-y-0">
                    <Label className="lg:hidden text-xs">Sex (override)</Label>
                    <Select value={row.sexOverride} onValueChange={v => updateRow(row.id, 'sexOverride', v)}>
                      <SelectTrigger className="h-9"><SelectValue placeholder="Default" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__default__">Default ({sex || '—'})</SelectItem>
                        {SEX_OPTIONS.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Breed override */}
                  <div className="space-y-1 lg:space-y-0">
                    <Label className="lg:hidden text-xs">Breed (override)</Label>
                    <Select value={row.breedOverride} onValueChange={v => updateRow(row.id, 'breedOverride', v)}>
                      <SelectTrigger className="h-9"><SelectValue placeholder="Default" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__default__">Default</SelectItem>
                        {breeds.map(b => <SelectItem key={b.id} value={b.id}>{getBreedName(b)}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Remove */}
                  <Button type="button" variant="ghost" size="icon" className="h-9 w-9 text-muted-foreground hover:text-destructive" onClick={() => removeRow(row.id)} disabled={rows.length <= 1}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Limit warning */}
        {overLimit && (
          <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-4 text-sm text-destructive">
            You can only add <strong>{maxCanAdd}</strong> more bird(s) on your current plan. Please remove {rows.length - maxCanAdd} row(s) or upgrade.
          </div>
        )}

        {/* Submit */}
        <div className="flex justify-end gap-3 pb-8">
          <Button variant="outline" asChild>
            <Link to="/birds">Cancel</Link>
          </Button>
          <Button onClick={handleSubmit} disabled={saving || overLimit || !farmBreedId || !sex}>
            {saving ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Saving...</> : <><Save className="h-4 w-4 mr-2" /> Save All {rows.length} Bird{rows.length !== 1 ? 's' : ''}</>}
          </Button>
        </div>
      </div>

      {/* Quick-Add Housing Dialog */}
      <Dialog open={showAddHousingDialog} onOpenChange={setShowAddHousingDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add New Housing</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Name</Label>
              <Input value={newHousingName} onChange={e => setNewHousingName(e.target.value)} placeholder="e.g., Back Coop" />
            </div>
            <div className="space-y-2">
              <Label>Type</Label>
              <Select value={newHousingType} onValueChange={setNewHousingType}>
                <SelectTrigger><SelectValue placeholder="Select type" /></SelectTrigger>
                <SelectContent>
                  {HOUSING_TYPES.map(t => <SelectItem key={t} value={t.toLowerCase()}>{t}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddHousingDialog(false)}>Cancel</Button>
            <Button onClick={handleAddHousing} disabled={savingHousing}>
              {savingHousing ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Plus className="h-4 w-4 mr-2" />} Add
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Quick-Add Flock Dialog */}
      <Dialog open={showAddFlockDialog} onOpenChange={setShowAddFlockDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add New Flock</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Name</Label>
              <Input value={newFlockName} onChange={e => setNewFlockName(e.target.value)} placeholder="e.g., Spring Hatch 2026" />
            </div>
            <div className="space-y-2">
              <Label>Purpose</Label>
              <Select value={newFlockPurpose} onValueChange={setNewFlockPurpose}>
                <SelectTrigger><SelectValue placeholder="Select purpose" /></SelectTrigger>
                <SelectContent>
                  {FLOCK_PURPOSES.map(p => <SelectItem key={p} value={p}>{p}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddFlockDialog(false)}>Cancel</Button>
            <Button onClick={handleAddFlock} disabled={savingFlock}>
              {savingFlock ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Plus className="h-4 w-4 mr-2" />} Add
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}
