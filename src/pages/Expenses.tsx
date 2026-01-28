import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { Plus, DollarSign, TrendingDown, Calendar, Tag, Trash2, Edit, Settings, X } from 'lucide-react';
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
import { toast } from 'sonner';

const DEFAULT_CATEGORIES = [
  { name: 'Transportation', color: 'bg-sky-500' },
  { name: 'Feed', color: 'bg-amber-500' },
  { name: 'Maintenance', color: 'bg-slate-500' },
  { name: 'Medicine', color: 'bg-red-500' },
  { name: 'Supplies', color: 'bg-emerald-500' },
];

const AVAILABLE_COLORS = [
  { value: 'bg-sky-500', label: 'Sky Blue' },
  { value: 'bg-amber-500', label: 'Amber' },
  { value: 'bg-slate-500', label: 'Slate' },
  { value: 'bg-red-500', label: 'Red' },
  { value: 'bg-emerald-500', label: 'Emerald' },
  { value: 'bg-purple-500', label: 'Purple' },
  { value: 'bg-pink-500', label: 'Pink' },
  { value: 'bg-orange-500', label: 'Orange' },
  { value: 'bg-teal-500', label: 'Teal' },
  { value: 'bg-indigo-500', label: 'Indigo' },
  { value: 'bg-gray-500', label: 'Gray' },
];

type ExpenseCategory = {
  id: string;
  farm_id: string;
  name: string;
  color: string;
  is_active: boolean;
  sort_order: number;
};

export default function Expenses() {
  const { currentFarm } = useFarm();
  const { user } = useAuth();
  const { isFreeTier, isFoundingMember, isAlphaFoundingMember } = useSubscription();
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isCategoryDialogOpen, setIsCategoryDialogOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<any>(null);
  const [editingCategory, setEditingCategory] = useState<ExpenseCategory | null>(null);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryColor, setNewCategoryColor] = useState('bg-gray-500');
  
  const [formData, setFormData] = useState({
    expense_date: format(new Date(), 'yyyy-MM-dd'),
    category: '',
    description: '',
    amount: '',
    notes: '',
  });

  // Fetch categories
  const { data: categories = [], isLoading: categoriesLoading } = useQuery({
    queryKey: ['expense-categories', currentFarm?.id],
    queryFn: async () => {
      if (!currentFarm?.id) return [];
      const { data, error } = await supabase
        .from('expense_categories')
        .select('*')
        .eq('farm_id', currentFarm.id)
        .eq('is_active', true)
        .order('sort_order', { ascending: true });
      if (error) throw error;
      return data as ExpenseCategory[];
    },
    enabled: !!currentFarm?.id,
  });

  // Seed default categories if none exist
  useEffect(() => {
    const seedDefaultCategories = async () => {
      if (!currentFarm?.id || categoriesLoading || categories.length > 0) return;
      
      const categoriesToInsert = DEFAULT_CATEGORIES.map((cat, index) => ({
        farm_id: currentFarm.id,
        name: cat.name,
        color: cat.color,
        sort_order: index,
      }));
      
      const { error } = await supabase.from('expense_categories').insert(categoriesToInsert);
      if (error) {
        console.error('Error seeding categories:', error);
      } else {
        queryClient.invalidateQueries({ queryKey: ['expense-categories'] });
      }
    };
    
    seedDefaultCategories();
  }, [currentFarm?.id, categories.length, categoriesLoading, queryClient]);

  const { data: expenses = [], isLoading } = useQuery({
    queryKey: ['farm-expenses', currentFarm?.id],
    queryFn: async () => {
      if (!currentFarm?.id) return [];
      const { data, error } = await supabase
        .from('farm_expenses')
        .select('*')
        .eq('farm_id', currentFarm.id)
        .order('expense_date', { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!currentFarm?.id,
  });

  // Category mutations
  const createCategoryMutation = useMutation({
    mutationFn: async ({ name, color }: { name: string; color: string }) => {
      const { error } = await supabase.from('expense_categories').insert({
        farm_id: currentFarm!.id,
        name,
        color,
        sort_order: categories.length,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['expense-categories'] });
      toast.success('Category added');
      setNewCategoryName('');
      setNewCategoryColor('bg-gray-500');
    },
    onError: (error) => toast.error('Failed to add category: ' + error.message),
  });

  const updateCategoryMutation = useMutation({
    mutationFn: async ({ id, name, color }: { id: string; name: string; color: string }) => {
      const { error } = await supabase.from('expense_categories').update({ name, color }).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['expense-categories'] });
      toast.success('Category updated');
      setEditingCategory(null);
    },
    onError: (error) => toast.error('Failed to update: ' + error.message),
  });

  const deleteCategoryMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('expense_categories').update({ is_active: false }).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['expense-categories'] });
      toast.success('Category deleted');
    },
    onError: (error) => toast.error('Failed to delete: ' + error.message),
  });

  const createMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      const { error } = await supabase.from('farm_expenses').insert({
        farm_id: currentFarm!.id,
        expense_date: data.expense_date,
        category: data.category,
        description: data.description,
        amount: parseFloat(data.amount),
        notes: data.notes || null,
        incurred_by_user_id: user!.id,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['farm-expenses'] });
      toast.success('Expense added successfully');
      resetForm();
      setIsDialogOpen(false);
    },
    onError: (error) => toast.error('Failed to add expense: ' + error.message),
  });

  const updateMutation = useMutation({
    mutationFn: async (data: typeof formData & { id: string }) => {
      const { error } = await supabase.from('farm_expenses').update({
        expense_date: data.expense_date,
        category: data.category,
        description: data.description,
        amount: parseFloat(data.amount),
        notes: data.notes || null,
      }).eq('id', data.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['farm-expenses'] });
      toast.success('Expense updated');
      resetForm();
      setIsDialogOpen(false);
      setEditingExpense(null);
    },
    onError: (error) => toast.error('Failed to update: ' + error.message),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('farm_expenses').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['farm-expenses'] });
      toast.success('Expense deleted');
    },
    onError: (error) => toast.error('Failed to delete: ' + error.message),
  });

  const resetForm = () => {
    setFormData({
      expense_date: format(new Date(), 'yyyy-MM-dd'),
      category: '',
      description: '',
      amount: '',
      notes: '',
    });
  };

  const handleEdit = (expense: any) => {
    setEditingExpense(expense);
    setFormData({
      expense_date: expense.expense_date,
      category: expense.category,
      description: expense.description || '',
      amount: expense.amount.toString(),
      notes: expense.notes || '',
    });
    setIsDialogOpen(true);
  };

  const handleSubmit = () => {
    if (!formData.category || !formData.amount) {
      toast.error('Please fill in required fields');
      return;
    }
    if (editingExpense) {
      updateMutation.mutate({ ...formData, id: editingExpense.id });
    } else {
      createMutation.mutate(formData);
    }
  };

  const handleAddCategory = () => {
    if (!newCategoryName.trim()) {
      toast.error('Please enter a category name');
      return;
    }
    createCategoryMutation.mutate({ name: newCategoryName.trim(), color: newCategoryColor });
  };

  const handleUpdateCategory = () => {
    if (!editingCategory) return;
    updateCategoryMutation.mutate({
      id: editingCategory.id,
      name: editingCategory.name,
      color: editingCategory.color,
    });
  };

  const totalExpenses = expenses.reduce((sum, e) => sum + Number(e.amount), 0);
  const thisMonthExpenses = expenses
    .filter(e => new Date(e.expense_date).getMonth() === new Date().getMonth())
    .reduce((sum, e) => sum + Number(e.amount), 0);

  const getCategoryColor = (category: string) => {
    return categories.find(c => c.name === category)?.color || 'bg-gray-500';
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
          featureName="Expenses"
          featureDescription="Track and manage farm expenses. This feature is available on paid plans."
        />
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-6 animate-fade-in">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-3xl font-heading font-bold">Expenses</h1>
            <p className="text-muted-foreground">Track and manage farm expenses</p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            {/* Add Expense Dialog */}
            <Dialog open={isDialogOpen} onOpenChange={(open) => {
              setIsDialogOpen(open);
              if (!open) {
                setEditingExpense(null);
                resetForm();
              }
            }}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="h-4 w-4 mr-2" />
                  Add Expense
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>{editingExpense ? 'Edit Expense' : 'Add Expense'}</DialogTitle>
                  <DialogDescription>Record a new farm expense</DialogDescription>
                </DialogHeader>
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Date *</Label>
                      <Input
                        type="date"
                        value={formData.expense_date}
                        onChange={(e) => setFormData({ ...formData, expense_date: e.target.value })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Category *</Label>
                      <Select value={formData.category} onValueChange={(v) => setFormData({ ...formData, category: v })}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select category" />
                        </SelectTrigger>
                        <SelectContent>
                          {categories.map((cat) => (
                            <SelectItem key={cat.id} value={cat.name}>
                              <div className="flex items-center gap-2">
                                <div className={`w-3 h-3 rounded-full ${cat.color}`} />
                                {cat.name}
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Amount ($) *</Label>
                    <Input
                      type="number"
                      step="0.01"
                      placeholder="0.00"
                      value={formData.amount}
                      onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Description</Label>
                    <Input
                      placeholder="What was this expense for?"
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    />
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
                    {editingExpense ? 'Update' : 'Add'} Expense
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>

            {/* Manage Categories Dialog */}
            <Dialog open={isCategoryDialogOpen} onOpenChange={setIsCategoryDialogOpen}>
              <DialogTrigger asChild>
                <Button variant="outline">
                  <Settings className="h-4 w-4 mr-2" />
                  Manage Categories
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-lg">
                <DialogHeader>
                  <DialogTitle>Expense Categories</DialogTitle>
                  <DialogDescription>Add, edit, or remove expense categories for your farm</DialogDescription>
                </DialogHeader>
                <div className="space-y-4">
                  {/* Category List */}
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {categories.map((cat) => (
                      <div key={cat.id} className="flex items-center justify-between p-2 border rounded-lg">
                        {editingCategory?.id === cat.id ? (
                          <div className="flex items-center gap-2 flex-1">
                            <Input
                              value={editingCategory.name}
                              onChange={(e) => setEditingCategory({ ...editingCategory, name: e.target.value })}
                              className="h-8"
                            />
                            <Select
                              value={editingCategory.color}
                              onValueChange={(v) => setEditingCategory({ ...editingCategory, color: v })}
                            >
                              <SelectTrigger className="w-32 h-8">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {AVAILABLE_COLORS.map((c) => (
                                  <SelectItem key={c.value} value={c.value}>
                                    <div className="flex items-center gap-2">
                                      <div className={`w-3 h-3 rounded-full ${c.value}`} />
                                      {c.label}
                                    </div>
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <Button size="sm" onClick={handleUpdateCategory} disabled={updateCategoryMutation.isPending}>
                              Save
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => setEditingCategory(null)}>
                              <X className="h-4 w-4" />
                            </Button>
                          </div>
                        ) : (
                          <>
                            <div className="flex items-center gap-2">
                              <div className={`w-3 h-3 rounded-full ${cat.color}`} />
                              <span>{cat.name}</span>
                            </div>
                            <div className="flex gap-1">
                              <Button size="icon" variant="ghost" onClick={() => setEditingCategory(cat)}>
                                <Edit className="h-4 w-4" />
                              </Button>
                              <Button
                                size="icon"
                                variant="ghost"
                                onClick={() => deleteCategoryMutation.mutate(cat.id)}
                                className="text-destructive"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </>
                        )}
                      </div>
                    ))}
                    {categories.length === 0 && !categoriesLoading && (
                      <p className="text-muted-foreground text-center py-4">No categories yet. Add your first one below.</p>
                    )}
                  </div>

                  {/* Add New Category */}
                  <div className="border-t pt-4">
                    <Label className="mb-2 block">Add New Category</Label>
                    <div className="flex gap-2">
                      <Input
                        placeholder="Category name"
                        value={newCategoryName}
                        onChange={(e) => setNewCategoryName(e.target.value)}
                        className="flex-1"
                      />
                      <Select value={newCategoryColor} onValueChange={setNewCategoryColor}>
                        <SelectTrigger className="w-32">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {AVAILABLE_COLORS.map((c) => (
                            <SelectItem key={c.value} value={c.value}>
                              <div className="flex items-center gap-2">
                                <div className={`w-3 h-3 rounded-full ${c.value}`} />
                                {c.label}
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Button onClick={handleAddCategory} disabled={createCategoryMutation.isPending}>
                        <Plus className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Total Expenses</CardTitle>
              <DollarSign className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">${totalExpenses.toFixed(2)}</div>
              <p className="text-xs text-muted-foreground">{expenses.length} records</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">This Month</CardTitle>
              <Calendar className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">${thisMonthExpenses.toFixed(2)}</div>
              <p className="text-xs text-muted-foreground">{format(new Date(), 'MMMM yyyy')}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Top Category</CardTitle>
              <Tag className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {expenses.length > 0 
                  ? [...expenses].sort((a, b) => {
                      const aTotal = expenses.filter(e => e.category === a.category).reduce((s, e) => s + Number(e.amount), 0);
                      const bTotal = expenses.filter(e => e.category === b.category).reduce((s, e) => s + Number(e.amount), 0);
                      return bTotal - aTotal;
                    })[0]?.category || 'N/A'
                  : 'N/A'}
              </div>
              <p className="text-xs text-muted-foreground">Highest spending</p>
            </CardContent>
          </Card>
        </div>

        {/* Expenses Table */}
        <Card>
          <CardHeader>
            <CardTitle>Expense History</CardTitle>
            <CardDescription>All recorded expenses for {currentFarm.farm_name}</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <p className="text-muted-foreground">Loading...</p>
            ) : expenses.length === 0 ? (
              <div className="text-center py-8">
                <TrendingDown className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <p className="text-muted-foreground">No expenses recorded yet</p>
                <p className="text-sm text-muted-foreground">Add your first expense to start tracking</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {expenses.map((expense) => (
                    <TableRow key={expense.id}>
                      <TableCell>{format(new Date(expense.expense_date), 'MMM d, yyyy')}</TableCell>
                      <TableCell>
                        <Badge variant="secondary" className={`${getCategoryColor(expense.category)} text-white`}>
                          {expense.category}
                        </Badge>
                      </TableCell>
                      <TableCell>{expense.description || '-'}</TableCell>
                      <TableCell className="text-right font-medium">${Number(expense.amount).toFixed(2)}</TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="icon" onClick={() => handleEdit(expense)}>
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          onClick={() => deleteMutation.mutate(expense.id)}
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
