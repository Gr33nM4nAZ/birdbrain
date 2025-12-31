import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { Plus, DollarSign, ShoppingBag, TrendingUp, Trash2, Edit, User } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useFarm } from '@/hooks/useFarm';
import { useAuth } from '@/hooks/useAuth';
import { AppLayout } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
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

export default function Sales() {
  const { currentFarm } = useFarm();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingSale, setEditingSale] = useState<any>(null);
  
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
  });

  const { data: sales = [], isLoading } = useQuery({
    queryKey: ['sales-log', currentFarm?.id],
    queryFn: async () => {
      if (!currentFarm?.id) return [];
      const { data, error } = await supabase
        .from('sales_log')
        .select('*')
        .eq('farm_id', currentFarm.id)
        .order('sale_date', { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!currentFarm?.id,
  });

  const createMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      const quantity = parseInt(data.quantity);
      const pricePerUnit = parseFloat(data.price_per_unit);
      const { error } = await supabase.from('sales_log').insert({
        farm_id: currentFarm!.id,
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
        sold_by_user_id: user!.id,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales-log'] });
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
    });
  };

  const handleEdit = (sale: any) => {
    setEditingSale(sale);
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
    });
    setIsDialogOpen(true);
  };

  const handleSubmit = () => {
    if (!formData.item_type || !formData.price_per_unit) {
      toast.error('Please fill in required fields');
      return;
    }
    if (editingSale) {
      updateMutation.mutate({ ...formData, id: editingSale.id });
    } else {
      createMutation.mutate(formData);
    }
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
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>{editingSale ? 'Edit Sale' : 'Record Sale'}</DialogTitle>
              <DialogDescription>Log a new sale transaction</DialogDescription>
            </DialogHeader>
            <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-2">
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
              </div>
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
              <div className="space-y-2">
                <Label>Customer Name</Label>
                <Input
                  placeholder="Customer name"
                  value={formData.customer_name}
                  onChange={(e) => setFormData({ ...formData, customer_name: e.target.value })}
                />
              </div>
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
                  <TableRow key={sale.id}>
                    <TableCell>{format(new Date(sale.sale_date), 'MMM d, yyyy')}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span>{getItemIcon(sale.item_type)}</span>
                        <span className="capitalize">{sale.item_type}</span>
                      </div>
                      {sale.item_description && (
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
