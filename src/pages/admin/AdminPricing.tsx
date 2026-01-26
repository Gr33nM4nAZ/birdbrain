import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { useAdminAudit } from '@/hooks/useAdminAudit';
import { ArrowLeft, DollarSign, Save, Loader2, GripVertical, Coins } from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

interface PricingItem {
  id: string;
  feature_key: string;
  feature_name: string;
  monthly_price: string;
  yearly_price: string;
  description: string | null;
  is_active: boolean;
  sort_order: number;
  credit_cost: number;
}

export default function AdminPricing() {
  const { toast } = useToast();
  const { logAction } = useAdminAudit();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [pricing, setPricing] = useState<PricingItem[]>([]);
  const [editedPricing, setEditedPricing] = useState<Record<string, Partial<PricingItem>>>({});

  useEffect(() => {
    logAction('MANAGE_PRICING');
    fetchPricing();
  }, [logAction]);

  const fetchPricing = async () => {
    try {
      const { data, error } = await supabase
        .from('upgrade_pricing')
        .select('*')
        .order('sort_order');

      if (error) throw error;
      setPricing((data as PricingItem[]) || []);
    } catch (error) {
      console.error('Error fetching pricing:', error);
      toast({ variant: 'destructive', title: 'Error loading pricing' });
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (id: string, field: keyof PricingItem, value: string | boolean | number) => {
    setEditedPricing(prev => ({
      ...prev,
      [id]: { ...prev[id], [field]: value }
    }));
  };

  const getValue = (item: PricingItem, field: keyof PricingItem) => {
    if (editedPricing[item.id] && field in editedPricing[item.id]) {
      return editedPricing[item.id][field];
    }
    return item[field];
  };

  const hasChanges = (id: string) => {
    return Object.keys(editedPricing[id] || {}).length > 0;
  };

  const handleSave = async (item: PricingItem) => {
    if (!hasChanges(item.id)) return;
    
    setSaving(item.id);
    try {
      const updates = editedPricing[item.id];
      const { error } = await supabase
        .from('upgrade_pricing')
        .update(updates)
        .eq('id', item.id);

      if (error) throw error;

      // Update local state
      setPricing(prev => prev.map(p => 
        p.id === item.id ? { ...p, ...updates } : p
      ));
      
      // Clear edited state for this item
      setEditedPricing(prev => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });

      toast({ title: 'Pricing updated', description: `${item.feature_name} pricing saved successfully` });
    } catch (error) {
      console.error('Error saving pricing:', error);
      toast({ variant: 'destructive', title: 'Error saving pricing' });
    } finally {
      setSaving(null);
    }
  };

  const handleSaveAll = async () => {
    const itemsToSave = Object.keys(editedPricing);
    if (itemsToSave.length === 0) return;

    setSaving('all');
    try {
      for (const id of itemsToSave) {
        const updates = editedPricing[id];
        const { error } = await supabase
          .from('upgrade_pricing')
          .update(updates)
          .eq('id', id);

        if (error) throw error;
      }

      // Refetch all data
      await fetchPricing();
      setEditedPricing({});
      toast({ title: 'All pricing updated', description: `${itemsToSave.length} items saved successfully` });
    } catch (error) {
      console.error('Error saving pricing:', error);
      toast({ variant: 'destructive', title: 'Error saving pricing' });
    } finally {
      setSaving(null);
    }
  };

  const totalChanges = Object.keys(editedPricing).length;

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto py-8 px-4 max-w-6xl">
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-4">
            <Link to="/admin">
              <Button variant="ghost" size="icon">
                <ArrowLeft className="h-5 w-5" />
              </Button>
            </Link>
            <div>
              <h1 className="text-3xl font-heading font-bold">Upgrade Pricing</h1>
              <p className="text-muted-foreground">Configure pricing for upgrade prompts across the app</p>
            </div>
          </div>
          {totalChanges > 0 && (
            <Button onClick={handleSaveAll} disabled={saving === 'all'}>
              {saving === 'all' ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Save className="h-4 w-4 mr-2" />
              )}
              Save All ({totalChanges})
            </Button>
          )}
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <DollarSign className="h-5 w-5" />
                Feature Pricing
              </CardTitle>
              <CardDescription>
                Edit pricing displayed in upgrade dialogs. Users can unlock with credits or pay when subscriptions launch.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12"></TableHead>
                    <TableHead>Feature</TableHead>
                    <TableHead>Credit Cost</TableHead>
                    <TableHead>Monthly Price</TableHead>
                    <TableHead>Yearly Price</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead className="w-20">Active</TableHead>
                    <TableHead className="w-24"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pricing.map((item) => (
                    <TableRow key={item.id} className={hasChanges(item.id) ? 'bg-muted/50' : ''}>
                      <TableCell>
                        <GripVertical className="h-4 w-4 text-muted-foreground" />
                      </TableCell>
                      <TableCell>
                        <div>
                          <p className="font-medium">{getValue(item, 'feature_name') as string}</p>
                          <p className="text-xs text-muted-foreground font-mono">{item.feature_key}</p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <Coins className="h-4 w-4 text-amber-500" />
                          <Input
                            type="number"
                            value={getValue(item, 'credit_cost') as number}
                            onChange={(e) => handleChange(item.id, 'credit_cost', parseInt(e.target.value) || 0)}
                            className="w-24"
                            placeholder="0"
                          />
                        </div>
                      </TableCell>
                      <TableCell>
                        <Input
                          value={getValue(item, 'monthly_price') as string}
                          onChange={(e) => handleChange(item.id, 'monthly_price', e.target.value)}
                          className="w-28"
                          placeholder="$3/mo"
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          value={getValue(item, 'yearly_price') as string}
                          onChange={(e) => handleChange(item.id, 'yearly_price', e.target.value)}
                          className="w-28"
                          placeholder="$24/yr"
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          value={(getValue(item, 'description') as string) || ''}
                          onChange={(e) => handleChange(item.id, 'description', e.target.value)}
                          className="min-w-[200px]"
                          placeholder="Description..."
                        />
                      </TableCell>
                      <TableCell>
                        <Switch
                          checked={getValue(item, 'is_active') as boolean}
                          onCheckedChange={(checked) => handleChange(item.id, 'is_active', checked)}
                        />
                      </TableCell>
                      <TableCell>
                        {hasChanges(item.id) && (
                          <Button
                            size="sm"
                            onClick={() => handleSave(item)}
                            disabled={saving === item.id}
                          >
                            {saving === item.id ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              'Save'
                            )}
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
