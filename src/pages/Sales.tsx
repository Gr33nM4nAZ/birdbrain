import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { Plus, DollarSign, ShoppingBag, TrendingUp, Trash2, Edit, User, Tag, Package, ChevronDown, ChevronRight } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useFarm } from '@/hooks/useFarm';
import { useAuth } from '@/hooks/useAuth';
import { useSubscription } from '@/hooks/useSubscription';
import { AppLayout } from '@/components/AppLayout';
import { LockedFeaturePage } from '@/components/UpgradeDialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { toast } from 'sonner';

const ITEM_TYPES = [
  { value: 'bird', label: 'Bird', icon: '🐔' },
  { value: 'egg', label: 'Eggs', icon: '🥚' },
  { value: 'chick', label: 'Chick', icon: '🐣' },
  { value: 'product', label: 'Product', icon: '📦' },
  { value: 'service', label: 'Service', icon: '🔧' },
];

const PAYMENT_METHODS = ['cash', 'card', 'check', 'venmo', 'other'];
const PAYMENT_STATUSES = ['pending', 'completed', 'refunded'];

interface LineItem {
  id: string;
  item_type: string;
  item_description: string;
  related_bird_id: string;
  related_carton_id: string;
  quantity: string;
  price_per_unit: string;
}

const createEmptyLineItem = (): LineItem => ({
  id: crypto.randomUUID(),
  item_type: '',
  item_description: '',
  related_bird_id: '',
  related_carton_id: '',
  quantity: '1',
  price_per_unit: '',
});

export default function Sales() {
  const { currentFarm } = useFarm();
  const { user } = useAuth();
  const { isFreeTier, isFoundingMember, isAlphaFoundingMember } = useSubscription();
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingSale, setEditingSale] = useState<any>(null);
  const [isMultiItem, setIsMultiItem] = useState(false);
  const [expandedSales, setExpandedSales] = useState<Set<string>>(new Set());
  
  // Single item form data
  const [formData, setFormData] = useState({
    sale_date: format(new Date(), "yyyy-MM-dd'T'HH:mm"),
    item_type: '',
    item_description: '',
    quantity: '1',
    price_per_unit: '',
    customer_name: '',
    customer_email: '',
    customer_phone: '',
    payment_method: 'cash',
    payment_status: 'completed',
    notes: '',
    related_bird_id: '',
    related_carton_id: '',
  });

  // Multi-item line items
  const [lineItems, setLineItems] = useState<LineItem[]>([createEmptyLineItem()]);

  // Fetch active birds for sale
  const { data: birds = [] } = useQuery({
    queryKey: ['farm-birds-for-sale', currentFarm?.id],
    queryFn: async () => {
      if (!currentFarm?.id) return [];
      const { data, error } = await supabase
        .from('farm_birds')
        .select('id, leg_band_id, display_name')
        .eq('farm_id', currentFarm.id)
        .eq('current_status', 'active')
        .order('leg_band_id', { ascending: true, nullsFirst: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!currentFarm?.id,
  });

  // Fetch cartons marked for sale
  const { data: cartonsForSale = [] } = useQuery({
    queryKey: ['cartons-for-sale', currentFarm?.id],
    queryFn: async () => {
      if (!currentFarm?.id) return [];
      const { data, error } = await supabase
        .from('cartons')
        .select('id, carton_number, capacity_eggs')
        .eq('farm_id', currentFarm.id)
        .eq('is_for_sale', true)
        .eq('status', 'open')
        .order('carton_number');
      if (error) throw error;
      return data || [];
    },
    enabled: !!currentFarm?.id,
  });

  const { data: sales = [], isLoading } = useQuery({
    queryKey: ['sales-log', currentFarm?.id],
    queryFn: async () => {
      if (!currentFarm?.id) return [];
      const { data, error } = await supabase
        .from('sales_log')
        .select(`
          *,
          related_bird:farm_birds(id, leg_band_id, display_name),
          related_carton:cartons(id, carton_number),
          sale_items(*)
        `)
        .eq('farm_id', currentFarm.id)
        .order('sale_date', { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!currentFarm?.id,
  });

  // Clear related fields when item type changes (single item mode)
  useEffect(() => {
    if (formData.item_type !== 'bird') {
      setFormData(prev => ({ ...prev, related_bird_id: '' }));
    }
    if (formData.item_type !== 'egg') {
      setFormData(prev => ({ ...prev, related_carton_id: '' }));
    }
  }, [formData.item_type]);

  const createMutation = useMutation({
    mutationFn: async (data: { formData: typeof formData; lineItems: LineItem[]; isMultiItem: boolean }) => {
      const { formData: fd, lineItems: items, isMultiItem: multiItem } = data;
      
      if (multiItem) {
        // Multi-item sale
        const totalAmount = items.reduce((sum, item) => {
          return sum + (parseInt(item.quantity) * parseFloat(item.price_per_unit || '0'));
        }, 0);

        // Create main sales_log record
        const { data: saleData, error: saleError } = await supabase.from('sales_log').insert({
          farm_id: currentFarm!.id,
          sale_date: new Date(fd.sale_date).toISOString(),
          item_type: 'multiple',
          item_description: `${items.length} items`,
          quantity: items.reduce((sum, item) => sum + parseInt(item.quantity || '1'), 0),
          price_per_unit: 0,
          total_sale_amount: totalAmount,
          customer_name: fd.customer_name || null,
          customer_email: fd.customer_email || null,
          customer_phone: fd.customer_phone || null,
          payment_method: fd.payment_method,
          payment_status: fd.payment_status,
          notes: fd.notes || null,
          sold_by_user_id: user!.id,
          is_multi_item: true,
        }).select().single();
        
        if (saleError) throw saleError;

        // Create sale_items records
        const saleItemsToInsert = items.map(item => ({
          farm_id: currentFarm!.id,
          sale_id: saleData.id,
          item_type: item.item_type,
          item_description: item.item_description || null,
          related_bird_id: item.related_bird_id || null,
          related_carton_id: item.related_carton_id || null,
          quantity: parseInt(item.quantity),
          price_per_unit: parseFloat(item.price_per_unit),
          line_total: parseInt(item.quantity) * parseFloat(item.price_per_unit),
        }));

        const { error: itemsError } = await supabase.from('sale_items').insert(saleItemsToInsert);
        if (itemsError) throw itemsError;

        // Auto-mark birds as sold
        const birdIds = items.filter(i => i.related_bird_id).map(i => i.related_bird_id);
        for (const birdId of birdIds) {
          const item = items.find(i => i.related_bird_id === birdId);
          await supabase
            .from('farm_birds')
            .update({
              current_status: 'sold',
              sale_date: new Date(fd.sale_date).toISOString().split('T')[0],
              sale_price: item ? parseInt(item.quantity) * parseFloat(item.price_per_unit) : 0,
            })
            .eq('id', birdId);
        }

        // Auto-mark cartons as sold
        const cartonIds = items.filter(i => i.related_carton_id).map(i => i.related_carton_id);
        for (const cartonId of cartonIds) {
          await supabase
            .from('cartons')
            .update({ status: 'sold', is_for_sale: false })
            .eq('id', cartonId);
        }

        return saleData;
      } else {
        // Single item sale (existing logic)
        const quantity = parseInt(fd.quantity);
        const pricePerUnit = parseFloat(fd.price_per_unit);
        const relatedBirdId = fd.related_bird_id || null;
        const relatedCartonId = fd.related_carton_id || null;

        const { data: saleData, error } = await supabase.from('sales_log').insert({
          farm_id: currentFarm!.id,
          sale_date: new Date(fd.sale_date).toISOString(),
          item_type: fd.item_type,
          item_description: fd.item_description || null,
          quantity,
          price_per_unit: pricePerUnit,
          total_sale_amount: quantity * pricePerUnit,
          customer_name: fd.customer_name || null,
          customer_email: fd.customer_email || null,
          customer_phone: fd.customer_phone || null,
          payment_method: fd.payment_method,
          payment_status: fd.payment_status,
          notes: fd.notes || null,
          sold_by_user_id: user!.id,
          related_bird_id: relatedBirdId,
          related_carton_id: relatedCartonId,
          is_multi_item: false,
        }).select().single();
        
        if (error) throw error;

        // Auto-mark bird as sold
        if (relatedBirdId) {
          await supabase
            .from('farm_birds')
            .update({
              current_status: 'sold',
              sale_date: new Date(fd.sale_date).toISOString().split('T')[0],
              sale_price: quantity * pricePerUnit,
            })
            .eq('id', relatedBirdId);
        }

        // Auto-mark carton as sold
        if (relatedCartonId) {
          await supabase
            .from('cartons')
            .update({ status: 'sold', is_for_sale: false })
            .eq('id', relatedCartonId);
        }

        return saleData;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales-log'] });
      queryClient.invalidateQueries({ queryKey: ['farm-birds-for-sale'] });
      queryClient.invalidateQueries({ queryKey: ['farm_birds'] });
      queryClient.invalidateQueries({ queryKey: ['cartons-for-sale'] });
      queryClient.invalidateQueries({ queryKey: ['cartons'] });
      toast.success('Sale recorded successfully');
      resetForm();
      setIsDialogOpen(false);
    },
    onError: (error) => toast.error('Failed to record sale: ' + error.message),
  });

  const updateMutation = useMutation({
    mutationFn: async (data: typeof formData & { id: string }) => {
      const quantity = parseInt(data.quantity);
      const pricePerUnit = parseFloat(data.price_per_unit);
      const { error } = await supabase.from('sales_log').update({
        sale_date: new Date(data.sale_date).toISOString(),
        item_type: data.item_type,
        item_description: data.item_description || null,
        quantity,
        price_per_unit: pricePerUnit,
        total_sale_amount: quantity * pricePerUnit,
        customer_name: data.customer_name || null,
        customer_email: data.customer_email || null,
        customer_phone: data.customer_phone || null,
        payment_method: data.payment_method,
        payment_status: data.payment_status,
        notes: data.notes || null,
        related_bird_id: data.related_bird_id || null,
        related_carton_id: data.related_carton_id || null,
      }).eq('id', data.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales-log'] });
      toast.success('Sale updated');
      resetForm();
      setIsDialogOpen(false);
      setEditingSale(null);
    },
    onError: (error) => toast.error('Failed to update: ' + error.message),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('sales_log').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales-log'] });
      toast.success('Sale deleted');
    },
    onError: (error) => toast.error('Failed to delete: ' + error.message),
  });

  const resetForm = () => {
    setFormData({
      sale_date: format(new Date(), "yyyy-MM-dd'T'HH:mm"),
      item_type: '',
      item_description: '',
      quantity: '1',
      price_per_unit: '',
      customer_name: '',
      customer_email: '',
      customer_phone: '',
      payment_method: 'cash',
      payment_status: 'completed',
      notes: '',
      related_bird_id: '',
      related_carton_id: '',
    });
    setLineItems([createEmptyLineItem()]);
    setIsMultiItem(false);
  };

  const handleEdit = (sale: any) => {
    // Multi-item sales can't be edited through the simple form
    if (sale.is_multi_item) {
      toast.info('Multi-item sales cannot be edited. Delete and recreate if needed.');
      return;
    }
    setEditingSale(sale);
    setIsMultiItem(false);
    setFormData({
      sale_date: format(new Date(sale.sale_date), "yyyy-MM-dd'T'HH:mm"),
      item_type: sale.item_type,
      item_description: sale.item_description || '',
      quantity: sale.quantity.toString(),
      price_per_unit: sale.price_per_unit.toString(),
      customer_name: sale.customer_name || '',
      customer_email: sale.customer_email || '',
      customer_phone: sale.customer_phone || '',
      payment_method: sale.payment_method || 'cash',
      payment_status: sale.payment_status || 'completed',
      notes: sale.notes || '',
      related_bird_id: sale.related_bird_id || '',
      related_carton_id: sale.related_carton_id || '',
    });
    setIsDialogOpen(true);
  };

  const handleSubmit = () => {
    if (isMultiItem) {
      const validItems = lineItems.filter(item => item.item_type && item.price_per_unit);
      if (validItems.length === 0) {
        toast.error('Please add at least one valid line item');
        return;
      }
      createMutation.mutate({ formData, lineItems: validItems, isMultiItem: true });
    } else {
      if (!formData.item_type || !formData.price_per_unit) {
        toast.error('Please fill in required fields');
        return;
      }
      if (editingSale) {
        updateMutation.mutate({ ...formData, id: editingSale.id });
      } else {
        createMutation.mutate({ formData, lineItems: [], isMultiItem: false });
      }
    }
  };

  const addLineItem = () => {
    setLineItems([...lineItems, createEmptyLineItem()]);
  };

  const removeLineItem = (id: string) => {
    if (lineItems.length > 1) {
      setLineItems(lineItems.filter(item => item.id !== id));
    }
  };

  const updateLineItem = (id: string, field: keyof LineItem, value: string) => {
    setLineItems(lineItems.map(item => {
      if (item.id === id) {
        const updated = { ...item, [field]: value };
        // Clear related fields when item type changes
        if (field === 'item_type') {
          if (value !== 'bird') updated.related_bird_id = '';
          if (value !== 'egg') updated.related_carton_id = '';
        }
        return updated;
      }
      return item;
    }));
  };

  const getBirdDisplayName = (bird: { id: string; leg_band_id: string | null; display_name: string | null }) => {
    if (bird.leg_band_id && bird.display_name) {
      return `${bird.leg_band_id} - ${bird.display_name}`;
    }
    if (bird.leg_band_id) {
      return bird.leg_band_id;
    }
    if (bird.display_name) {
      return `${bird.display_name} (no tag)`;
    }
    return 'Unnamed bird';
  };

  const getCartonDisplayName = (carton: { id: string; carton_number: string; capacity_eggs: number }) => {
    return `${carton.carton_number} (${carton.capacity_eggs} eggs)`;
  };

  const calculateLineTotal = (item: LineItem) => {
    const qty = parseInt(item.quantity) || 0;
    const price = parseFloat(item.price_per_unit) || 0;
    return qty * price;
  };

  const calculateGrandTotal = () => {
    return lineItems.reduce((sum, item) => sum + calculateLineTotal(item), 0);
  };

  const toggleSaleExpanded = (saleId: string) => {
    const newExpanded = new Set(expandedSales);
    if (newExpanded.has(saleId)) {
      newExpanded.delete(saleId);
    } else {
      newExpanded.add(saleId);
    }
    setExpandedSales(newExpanded);
  };

  const totalRevenue = sales.reduce((sum, s) => sum + Number(s.total_sale_amount), 0);
  const thisMonthRevenue = sales
    .filter(s => new Date(s.sale_date).getMonth() === new Date().getMonth())
    .reduce((sum, s) => sum + Number(s.total_sale_amount), 0);

  const getItemIcon = (type: string) => {
    return ITEM_TYPES.find(t => t.value === type)?.icon || '📦';
  };

  const getStatusBadge = (status: string) => {
    const colors: Record<string, string> = {
      completed: 'bg-green-500',
      pending: 'bg-yellow-500',
      refunded: 'bg-red-500',
    };
    return colors[status] || 'bg-gray-500';
  };

  if (!currentFarm) {
    return (
      <AppLayout>
        <div className="text-muted-foreground">Please select a farm first.</div>
      </AppLayout>
    );
  }

  // Gate for free tier users
  if (isFreeTier && !isFoundingMember && !isAlphaFoundingMember) {
    return (
      <AppLayout>
        <LockedFeaturePage
          featureName="Sales"
          featureDescription="Track and manage your farm sales. This feature is available on paid plans."
        />
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-heading font-bold">Sales</h1>
          <p className="text-muted-foreground">Track and manage your farm sales</p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={(open) => {
          setIsDialogOpen(open);
          if (!open) {
            setEditingSale(null);
            resetForm();
          }
        }}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              Record Sale
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>{editingSale ? 'Edit Sale' : 'Record Sale'}</DialogTitle>
              <DialogDescription>Log a new sale transaction</DialogDescription>
            </DialogHeader>
            <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-2">
              {/* Multi-item toggle - only for new sales */}
              {!editingSale && (
                <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
                  <div>
                    <Label className="text-sm font-medium">Multi-Item Sale</Label>
                    <p className="text-xs text-muted-foreground">Sell multiple birds, cartons, or products in one transaction</p>
                  </div>
                  <Switch checked={isMultiItem} onCheckedChange={setIsMultiItem} />
                </div>
              )}

              {/* Date and Customer Info (shared) */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Date & Time *</Label>
                  <Input
                    type="datetime-local"
                    value={formData.sale_date}
                    onChange={(e) => setFormData({ ...formData, sale_date: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Customer Name</Label>
                  <Input
                    placeholder="Customer name"
                    value={formData.customer_name}
                    onChange={(e) => setFormData({ ...formData, customer_name: e.target.value })}
                  />
                </div>
              </div>

              {isMultiItem ? (
                /* Multi-Item Mode */
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <Label className="text-sm font-medium">Line Items</Label>
                    <Button type="button" variant="outline" size="sm" onClick={addLineItem}>
                      <Plus className="h-4 w-4 mr-1" /> Add Item
                    </Button>
                  </div>

                  {lineItems.map((item, index) => (
                    <div key={item.id} className="p-3 border rounded-lg space-y-3 bg-card">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-muted-foreground">Item {index + 1}</span>
                        {lineItems.length > 1 && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6 text-destructive"
                            onClick={() => removeLineItem(item.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <Label className="text-xs">Item Type *</Label>
                          <Select
                            value={item.item_type}
                            onValueChange={(v) => updateLineItem(item.id, 'item_type', v)}
                          >
                            <SelectTrigger>
                              <SelectValue placeholder="Select type" />
                            </SelectTrigger>
                            <SelectContent>
                              {ITEM_TYPES.map((type) => (
                                <SelectItem key={type.value} value={type.value}>
                                  {type.icon} {type.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>

                        {item.item_type === 'bird' && (
                          <div className="space-y-1">
                            <Label className="text-xs flex items-center gap-1">
                              <Tag className="h-3 w-3" /> Select Bird
                            </Label>
                            <Select
                              value={item.related_bird_id}
                              onValueChange={(v) => updateLineItem(item.id, 'related_bird_id', v === 'none' ? '' : v)}
                            >
                              <SelectTrigger>
                                <SelectValue placeholder="Select bird..." />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="none">None</SelectItem>
                                {birds
                                  .filter(b => !lineItems.some(li => li.related_bird_id === b.id && li.id !== item.id))
                                  .map((bird) => (
                                    <SelectItem key={bird.id} value={bird.id}>
                                      {getBirdDisplayName(bird)}
                                    </SelectItem>
                                  ))}
                              </SelectContent>
                            </Select>
                          </div>
                        )}

                        {item.item_type === 'egg' && (
                          <div className="space-y-1">
                            <Label className="text-xs flex items-center gap-1">
                              <Package className="h-3 w-3" /> Select Carton
                            </Label>
                            <Select
                              value={item.related_carton_id}
                              onValueChange={(v) => updateLineItem(item.id, 'related_carton_id', v === 'none' ? '' : v)}
                            >
                              <SelectTrigger>
                                <SelectValue placeholder="Select carton..." />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="none">None</SelectItem>
                                {cartonsForSale
                                  .filter(c => !lineItems.some(li => li.related_carton_id === c.id && li.id !== item.id))
                                  .map((carton) => (
                                    <SelectItem key={carton.id} value={carton.id}>
                                      {getCartonDisplayName(carton)}
                                    </SelectItem>
                                  ))}
                              </SelectContent>
                            </Select>
                          </div>
                        )}

                        {item.item_type && item.item_type !== 'bird' && item.item_type !== 'egg' && (
                          <div className="space-y-1">
                            <Label className="text-xs">Description</Label>
                            <Input
                              placeholder="Description"
                              value={item.item_description}
                              onChange={(e) => updateLineItem(item.id, 'item_description', e.target.value)}
                            />
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-3 gap-3">
                        <div className="space-y-1">
                          <Label className="text-xs">Qty *</Label>
                          <Input
                            type="number"
                            min="1"
                            value={item.quantity}
                            onChange={(e) => updateLineItem(item.id, 'quantity', e.target.value)}
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Price ($) *</Label>
                          <Input
                            type="number"
                            step="0.01"
                            placeholder="0.00"
                            value={item.price_per_unit}
                            onChange={(e) => updateLineItem(item.id, 'price_per_unit', e.target.value)}
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Line Total</Label>
                          <div className="h-10 px-3 py-2 bg-muted rounded-md text-sm font-medium">
                            ${calculateLineTotal(item).toFixed(2)}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}

                  {/* Grand Total */}
                  <div className="p-4 bg-primary/10 rounded-lg flex items-center justify-between">
                    <span className="font-medium">Grand Total</span>
                    <span className="text-xl font-bold text-primary">${calculateGrandTotal().toFixed(2)}</span>
                  </div>
                </div>
              ) : (
                /* Single Item Mode */
                <>
                  <div className="space-y-2">
                    <Label>Item Type *</Label>
                    <Select value={formData.item_type} onValueChange={(v) => setFormData({ ...formData, item_type: v })}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select type" />
                      </SelectTrigger>
                      <SelectContent>
                        {ITEM_TYPES.map((type) => (
                          <SelectItem key={type.value} value={type.value}>
                            {type.icon} {type.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Bird Selection - Only shown when item_type is 'bird' */}
                  {formData.item_type === 'bird' && (
                    <div className="space-y-2">
                      <Label className="flex items-center gap-2">
                        <Tag className="h-4 w-4" />
                        Select Bird (Tag Number)
                      </Label>
                      <Select 
                        value={formData.related_bird_id} 
                        onValueChange={(v) => setFormData({ ...formData, related_bird_id: v === 'none' ? '' : v })}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select a bird..." />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">None (no bird linked)</SelectItem>
                          {birds.map((bird) => (
                            <SelectItem key={bird.id} value={bird.id}>
                              {getBirdDisplayName(bird)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {birds.length === 0 && (
                        <p className="text-xs text-muted-foreground">No active birds available</p>
                      )}
                      {formData.related_bird_id && !editingSale && (
                        <p className="text-xs text-amber-600">Bird will be marked as "sold" when sale is recorded</p>
                      )}
                    </div>
                  )}

                  {/* Carton Selection - Only shown when item_type is 'egg' */}
                  {formData.item_type === 'egg' && (
                    <div className="space-y-2">
                      <Label className="flex items-center gap-2">
                        <Package className="h-4 w-4" />
                        Select Carton (For Sale)
                      </Label>
                      <Select 
                        value={formData.related_carton_id} 
                        onValueChange={(v) => setFormData({ ...formData, related_carton_id: v === 'none' ? '' : v })}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select a carton..." />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">None (no carton linked)</SelectItem>
                          {cartonsForSale.map((carton) => (
                            <SelectItem key={carton.id} value={carton.id}>
                              {getCartonDisplayName(carton)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {cartonsForSale.length === 0 && (
                        <p className="text-xs text-muted-foreground">No cartons marked for sale</p>
                      )}
                      {formData.related_carton_id && !editingSale && (
                        <p className="text-xs text-amber-600">Carton will be marked as "sold" when sale is recorded</p>
                      )}
                    </div>
                  )}

                  <div className="space-y-2">
                    <Label>Description</Label>
                    <Input
                      placeholder="e.g., Rhode Island Red hen, 12 eggs"
                      value={formData.item_description}
                      onChange={(e) => setFormData({ ...formData, item_description: e.target.value })}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Quantity *</Label>
                      <Input
                        type="number"
                        min="1"
                        value={formData.quantity}
                        onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Price per Unit ($) *</Label>
                      <Input
                        type="number"
                        step="0.01"
                        placeholder="0.00"
                        value={formData.price_per_unit}
                        onChange={(e) => setFormData({ ...formData, price_per_unit: e.target.value })}
                      />
                    </div>
                  </div>
                  {formData.quantity && formData.price_per_unit && (
                    <div className="p-3 bg-muted rounded-lg">
                      <p className="text-sm font-medium">
                        Total: ${(parseInt(formData.quantity) * parseFloat(formData.price_per_unit || '0')).toFixed(2)}
                      </p>
                    </div>
                  )}
                </>
              )}

              {/* Payment Info (shared) */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Payment Method</Label>
                  <Select value={formData.payment_method} onValueChange={(v) => setFormData({ ...formData, payment_method: v })}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PAYMENT_METHODS.map((method) => (
                        <SelectItem key={method} value={method} className="capitalize">{method}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Payment Status</Label>
                  <Select value={formData.payment_status} onValueChange={(v) => setFormData({ ...formData, payment_status: v })}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PAYMENT_STATUSES.map((status) => (
                        <SelectItem key={status} value={status} className="capitalize">{status}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-2">
                <Label>Notes</Label>
                <Textarea
                  placeholder="Additional notes..."
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsDialogOpen(false)}>Cancel</Button>
              <Button onClick={handleSubmit} disabled={createMutation.isPending || updateMutation.isPending}>
                {editingSale ? 'Update' : 'Record'} Sale
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">${totalRevenue.toFixed(2)}</div>
            <p className="text-xs text-muted-foreground">{sales.length} transactions</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">This Month</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">${thisMonthRevenue.toFixed(2)}</div>
            <p className="text-xs text-muted-foreground">{format(new Date(), 'MMMM yyyy')}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Top Item</CardTitle>
            <ShoppingBag className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold capitalize">
              {sales.length > 0 
                ? [...sales].sort((a, b) => {
                    const aTotal = sales.filter(s => s.item_type === a.item_type).length;
                    const bTotal = sales.filter(s => s.item_type === b.item_type).length;
                    return bTotal - aTotal;
                  })[0]?.item_type || 'N/A'
                : 'N/A'}
            </div>
            <p className="text-xs text-muted-foreground">Most sold type</p>
          </CardContent>
        </Card>
      </div>

      {/* Sales Table */}
      <Card>
        <CardHeader>
          <CardTitle>Sales History</CardTitle>
          <CardDescription>All recorded sales for {currentFarm.farm_name}</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-muted-foreground">Loading...</p>
          ) : sales.length === 0 ? (
            <div className="text-center py-8">
              <ShoppingBag className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground">No sales recorded yet</p>
              <p className="text-sm text-muted-foreground">Record your first sale to start tracking revenue</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-8"></TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Item</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Qty</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sales.map((sale) => (
                  <>
                    <TableRow key={sale.id}>
                      <TableCell>
                        {sale.is_multi_item && sale.sale_items && sale.sale_items.length > 0 && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6"
                            onClick={() => toggleSaleExpanded(sale.id)}
                          >
                            {expandedSales.has(sale.id) ? (
                              <ChevronDown className="h-4 w-4" />
                            ) : (
                              <ChevronRight className="h-4 w-4" />
                            )}
                          </Button>
                        )}
                      </TableCell>
                      <TableCell>{format(new Date(sale.sale_date), 'MMM d, yyyy')}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <span>{getItemIcon(sale.item_type)}</span>
                          <span className="capitalize">
                            {sale.is_multi_item ? `${sale.sale_items?.length || 0} items` : sale.item_type}
                          </span>
                        </div>
                        {sale.related_bird && (
                          <div className="flex items-center gap-1 text-xs text-primary mt-0.5">
                            <Tag className="h-3 w-3" />
                            {sale.related_bird.leg_band_id || sale.related_bird.display_name || 'Bird'}
                          </div>
                        )}
                        {sale.related_carton && (
                          <div className="flex items-center gap-1 text-xs text-primary mt-0.5">
                            <Package className="h-3 w-3" />
                            {sale.related_carton.carton_number}
                          </div>
                        )}
                        {sale.item_description && !sale.is_multi_item && (
                          <p className="text-xs text-muted-foreground">{sale.item_description}</p>
                        )}
                      </TableCell>
                      <TableCell>
                        {sale.customer_name ? (
                          <div className="flex items-center gap-1">
                            <User className="h-3 w-3" />
                            {sale.customer_name}
                          </div>
                        ) : '-'}
                      </TableCell>
                      <TableCell>{sale.quantity}</TableCell>
                      <TableCell className="text-right font-medium text-green-600">
                        ${Number(sale.total_sale_amount).toFixed(2)}
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary" className={`${getStatusBadge(sale.payment_status)} text-white capitalize`}>
                          {sale.payment_status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="icon" onClick={() => handleEdit(sale)}>
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          onClick={() => deleteMutation.mutate(sale.id)}
                          className="text-destructive"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                    {/* Expanded line items for multi-item sales */}
                    {sale.is_multi_item && expandedSales.has(sale.id) && sale.sale_items?.map((item: any) => (
                      <TableRow key={item.id} className="bg-muted/50">
                        <TableCell></TableCell>
                        <TableCell></TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2 pl-4">
                            <span className="text-muted-foreground">└</span>
                            <span>{getItemIcon(item.item_type)}</span>
                            <span className="capitalize">{item.item_type}</span>
                            {item.item_description && (
                              <span className="text-muted-foreground">- {item.item_description}</span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell></TableCell>
                        <TableCell>{item.quantity}</TableCell>
                        <TableCell className="text-right text-muted-foreground">
                          ${Number(item.line_total).toFixed(2)}
                        </TableCell>
                        <TableCell></TableCell>
                        <TableCell></TableCell>
                      </TableRow>
                    ))}
                  </>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
      </div>
    </AppLayout>
  );
}
