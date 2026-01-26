import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useAdminAudit } from "@/hooks/useAdminAudit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { 
  Shield, 
  Home, 
  Search, 
  Loader2, 
  Edit, 
  Trash2,
  Plus,
  ChevronLeft,
  Save,
  X,
  Eye,
  Heart,
  Lightbulb
} from "lucide-react";
import { toast } from "sonner";

interface Tip {
  id: string;
  title: string;
  slug: string;
  summary: string;
  content_markdown: string;
  category: string;
  species_tags: string[] | null;
  symptom_tags: string[] | null;
  featured_image_url: string | null;
  is_published: boolean | null;
  is_featured: boolean | null;
  helpful_count: number | null;
  view_count: number | null;
  display_order: number | null;
  created_at: string;
}

const categoryOptions = [
  { value: "HEALTH", label: "Health" },
  { value: "BEHAVIOR", label: "Behavior" },
  { value: "EGG_ISSUES", label: "Egg Issues" },
  { value: "HOUSING", label: "Housing" },
  { value: "FEEDING", label: "Feeding" },
  { value: "INCUBATION", label: "Incubation" },
  { value: "PREDATORS", label: "Predators" },
  { value: "WEATHER", label: "Weather" },
  { value: "GENERAL", label: "General" },
];

const speciesOptions = ["Chicken", "Duck", "Goose", "Turkey", "Quail", "Guinea Fowl"];

const emptyTip: Omit<Tip, "id" | "created_at"> = {
  title: "",
  slug: "",
  summary: "",
  content_markdown: "",
  category: "GENERAL",
  species_tags: [],
  symptom_tags: [],
  featured_image_url: null,
  is_published: false,
  is_featured: false,
  helpful_count: 0,
  view_count: 0,
  display_order: null,
};

export default function AdminTips() {
  const { user } = useAuth();
  const { logAction } = useAdminAudit();
  const [tips, setTips] = useState<Tip[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [editingTip, setEditingTip] = useState<Partial<Tip> | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const fetchTips = async () => {
    const { data, error } = await supabase
      .from("poultry_tips")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error fetching tips:", error);
      toast.error("Failed to load tips");
    } else {
      setTips(data || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    logAction('MANAGE_TIPS');
    fetchTips();
  }, [logAction]);

  const filteredTips = tips.filter((tip) =>
    tip.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    tip.category.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const generateSlug = (title: string) => {
    return title
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, "")
      .replace(/\s+/g, "-")
      .slice(0, 100);
  };

  const openNewTip = () => {
    setEditingTip({ ...emptyTip });
    setIsNew(true);
  };

  const openEditTip = (tip: Tip) => {
    setEditingTip({ ...tip });
    setIsNew(false);
  };

  const saveTip = async () => {
    if (!editingTip?.title || !editingTip?.summary || !editingTip?.content_markdown) {
      toast.error("Please fill in all required fields");
      return;
    }

    setSaving(true);

    const tipData = {
      title: editingTip.title,
      slug: editingTip.slug || generateSlug(editingTip.title),
      summary: editingTip.summary,
      content_markdown: editingTip.content_markdown,
      category: editingTip.category,
      species_tags: editingTip.species_tags || [],
      symptom_tags: editingTip.symptom_tags || [],
      featured_image_url: editingTip.featured_image_url || null,
      is_published: editingTip.is_published || false,
      is_featured: editingTip.is_featured || false,
      display_order: editingTip.display_order || null,
    };

    if (isNew) {
      const { data, error } = await supabase
        .from("poultry_tips")
        .insert({ ...tipData, created_by: user?.id })
        .select()
        .single();

      if (error) {
        toast.error("Failed to create tip: " + error.message);
      } else {
        setTips([data, ...tips]);
        setEditingTip(null);
        toast.success("Tip created!");
      }
    } else {
      const { error } = await supabase
        .from("poultry_tips")
        .update(tipData)
        .eq("id", editingTip.id);

      if (error) {
        toast.error("Failed to save tip: " + error.message);
      } else {
        setTips(tips.map(t => t.id === editingTip.id ? { ...t, ...tipData } : t));
        setEditingTip(null);
        toast.success("Tip updated!");
      }
    }
    setSaving(false);
  };

  const deleteTip = async () => {
    if (!deleteId) return;

    const { error } = await supabase
      .from("poultry_tips")
      .delete()
      .eq("id", deleteId);

    if (error) {
      toast.error("Failed to delete tip");
    } else {
      setTips(tips.filter(t => t.id !== deleteId));
      toast.success("Tip deleted");
    }
    setDeleteId(null);
  };

  const togglePublished = async (tip: Tip) => {
    const newValue = !tip.is_published;
    const { error } = await supabase
      .from("poultry_tips")
      .update({ is_published: newValue })
      .eq("id", tip.id);

    if (error) {
      toast.error("Failed to update");
    } else {
      setTips(tips.map(t => t.id === tip.id ? { ...t, is_published: newValue } : t));
      toast.success(newValue ? "Tip published!" : "Tip unpublished");
    }
  };

  const publishedCount = tips.filter(t => t.is_published).length;
  const totalViews = tips.reduce((sum, t) => sum + (t.view_count || 0), 0);

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Lightbulb className="h-8 w-8 text-primary" />
              <div>
                <h1 className="text-2xl font-bold">Tips & Troubleshooting</h1>
                <p className="text-sm text-muted-foreground">Manage help articles and guides</p>
              </div>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" asChild>
                <Link to="/admin">
                  <ChevronLeft className="h-4 w-4 mr-2" />
                  Back to Admin
                </Link>
              </Button>
              <Button variant="outline" asChild>
                <Link to="/">
                  <Home className="h-4 w-4 mr-2" />
                  Back to App
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-8">
        {/* Stats */}
        <div className="grid gap-4 md:grid-cols-3 mb-8">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Total Tips</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{tips.length}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Published</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{publishedCount}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Total Views</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{totalViews.toLocaleString()}</div>
            </CardContent>
          </Card>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-4 mb-6">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search tips..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
          <Button onClick={openNewTip}>
            <Plus className="h-4 w-4 mr-2" />
            New Tip
          </Button>
        </div>

        {/* Table */}
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : filteredTips.length === 0 ? (
          <div className="text-center py-20 text-muted-foreground">
            <Lightbulb className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p>No tips yet. Create your first tip!</p>
          </div>
        ) : (
          <div className="border rounded-lg">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Title</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead className="text-center">Views</TableHead>
                  <TableHead className="text-center">Helpful</TableHead>
                  <TableHead className="text-center">Published</TableHead>
                  <TableHead className="w-24"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredTips.map((tip) => (
                  <TableRow key={tip.id}>
                    <TableCell>
                      <div>
                        <p className="font-medium">{tip.title}</p>
                        <p className="text-sm text-muted-foreground truncate max-w-md">{tip.summary}</p>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{categoryOptions.find(c => c.value === tip.category)?.label}</Badge>
                    </TableCell>
                    <TableCell className="text-center">
                      <span className="flex items-center justify-center gap-1">
                        <Eye className="h-3 w-3" />
                        {tip.view_count || 0}
                      </span>
                    </TableCell>
                    <TableCell className="text-center">
                      <span className="flex items-center justify-center gap-1">
                        <Heart className="h-3 w-3" />
                        {tip.helpful_count || 0}
                      </span>
                    </TableCell>
                    <TableCell className="text-center">
                      <Switch
                        checked={tip.is_published || false}
                        onCheckedChange={() => togglePublished(tip)}
                      />
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Button 
                          variant="ghost" 
                          size="icon"
                          onClick={() => openEditTip(tip)}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="icon"
                          className="text-destructive hover:text-destructive"
                          onClick={() => setDeleteId(tip.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      {/* Edit Dialog */}
      <Dialog open={!!editingTip} onOpenChange={() => setEditingTip(null)}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{isNew ? "Create New Tip" : "Edit Tip"}</DialogTitle>
            <DialogDescription>
              {isNew ? "Add a new troubleshooting guide or tip" : "Update tip information"}
            </DialogDescription>
          </DialogHeader>
          
          {editingTip && (
            <div className="grid gap-4 py-4">
              <div className="space-y-2">
                <Label>Title *</Label>
                <Input
                  value={editingTip.title || ""}
                  onChange={(e) => setEditingTip({ 
                    ...editingTip, 
                    title: e.target.value,
                    slug: isNew ? generateSlug(e.target.value) : editingTip.slug
                  })}
                  placeholder="e.g., Why Is My Chicken Limping?"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Slug</Label>
                  <Input
                    value={editingTip.slug || ""}
                    onChange={(e) => setEditingTip({ ...editingTip, slug: e.target.value })}
                    placeholder="auto-generated-from-title"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Category</Label>
                  <Select
                    value={editingTip.category || "GENERAL"}
                    onValueChange={(v) => setEditingTip({ ...editingTip, category: v })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {categoryOptions.map(cat => (
                        <SelectItem key={cat.value} value={cat.value}>{cat.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Summary * (short preview for cards)</Label>
                <Textarea
                  value={editingTip.summary || ""}
                  onChange={(e) => setEditingTip({ ...editingTip, summary: e.target.value })}
                  rows={2}
                  placeholder="A brief summary that appears on tip cards..."
                />
              </div>

              <div className="space-y-2">
                <Label>Content * (Markdown supported)</Label>
                <Textarea
                  value={editingTip.content_markdown || ""}
                  onChange={(e) => setEditingTip({ ...editingTip, content_markdown: e.target.value })}
                  rows={10}
                  placeholder="## Common Causes&#10;&#10;- Injury from jumping&#10;- Bumblefoot infection&#10;&#10;## What To Do&#10;&#10;First, examine the foot carefully..."
                  className="font-mono text-sm"
                />
              </div>

              <div className="space-y-2">
                <Label>Featured Image URL</Label>
                <Input
                  value={editingTip.featured_image_url || ""}
                  onChange={(e) => setEditingTip({ ...editingTip, featured_image_url: e.target.value })}
                  placeholder="https://..."
                />
              </div>

              <div className="space-y-2">
                <Label>Species Tags</Label>
                <div className="flex flex-wrap gap-2">
                  {speciesOptions.map(species => (
                    <Badge
                      key={species}
                      variant={editingTip.species_tags?.includes(species) ? "default" : "outline"}
                      className="cursor-pointer"
                      onClick={() => {
                        const current = editingTip.species_tags || [];
                        const updated = current.includes(species)
                          ? current.filter(s => s !== species)
                          : [...current, species];
                        setEditingTip({ ...editingTip, species_tags: updated });
                      }}
                    >
                      {species}
                    </Badge>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <Label>Symptom Tags (comma-separated)</Label>
                <Input
                  value={editingTip.symptom_tags?.join(", ") || ""}
                  onChange={(e) => setEditingTip({ 
                    ...editingTip, 
                    symptom_tags: e.target.value.split(",").map(s => s.trim()).filter(Boolean)
                  })}
                  placeholder="limping, swollen foot, not walking"
                />
              </div>

              <div className="flex items-center gap-6">
                <div className="flex items-center gap-2">
                  <Switch
                    checked={editingTip.is_published || false}
                    onCheckedChange={(v) => setEditingTip({ ...editingTip, is_published: v })}
                  />
                  <Label>Published</Label>
                </div>
                <div className="flex items-center gap-2">
                  <Switch
                    checked={editingTip.is_featured || false}
                    onCheckedChange={(v) => setEditingTip({ ...editingTip, is_featured: v })}
                  />
                  <Label>Featured</Label>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-4">
                <Button variant="outline" onClick={() => setEditingTip(null)}>
                  <X className="h-4 w-4 mr-2" />
                  Cancel
                </Button>
                <Button onClick={saveTip} disabled={saving}>
                  {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
                  {isNew ? "Create Tip" : "Save Changes"}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Tip?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. The tip will be permanently removed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={deleteTip} className="bg-destructive text-destructive-foreground">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
