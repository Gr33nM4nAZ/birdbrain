import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAdminAudit } from "@/hooks/useAdminAudit";
import { 
  Shield, Home, Search, Loader2, Edit, Star, Image as ImageIcon,
  ChevronLeft, ChevronRight, Save, X, CheckCircle, XCircle, Camera
} from "lucide-react";
import { toast } from "sonner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
interface Breed {
  id: string;
  common_name: string;
  species_group: string;
  primary_purpose: string | null;
  egg_shell_color: string | null;
  eggs_per_year_estimate: number | null;
  beginner_friendly: boolean | null;
  is_featured: boolean | null;
  display_order: number | null;
  image_url: string | null;
  verified_image_url: string | null;
  temperament_summary: string | null;
}

interface Submission {
  id: string;
  farm_id: string;
  user_id: string;
  global_breed_id: string;
  image_url: string;
  status: string;
  submission_notes: string | null;
  admin_notes: string | null;
  created_at: string;
  global_breeds?: { common_name: string } | null;
}

const speciesOptions = ["Chicken", "Duck", "Goose", "Turkey", "Quail", "Guinea Fowl", "Peafowl", "Pheasant"];

export default function AdminBreeds() {
  const { logAction } = useAdminAudit();
  const [breeds, setBreeds] = useState<Breed[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [editingBreed, setEditingBreed] = useState<Breed | null>(null);
  const [saving, setSaving] = useState(false);
  const [page, setPage] = useState(0);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [submissionsLoading, setSubmissionsLoading] = useState(true);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [adminNotes, setAdminNotes] = useState('');
  const pageSize = 20;

  const fetchBreeds = async () => {
    const { data, error } = await supabase
      .from("global_breeds")
      .select("id, common_name, species_group, primary_purpose, egg_shell_color, eggs_per_year_estimate, beginner_friendly, is_featured, display_order, image_url, verified_image_url, temperament_summary")
      .order("common_name");

    if (error) {
      console.error("Error fetching breeds:", error);
      toast.error("Failed to load breeds");
    } else {
      setBreeds(data || []);
    }
    setLoading(false);
  };

  const fetchSubmissions = async () => {
    setSubmissionsLoading(true);
    const { data } = await supabase
      .from('breed_image_submissions')
      .select('*, global_breeds(common_name)')
      .eq('status', 'PENDING')
      .order('created_at', { ascending: true });
    setSubmissions(data || []);
    setSubmissionsLoading(false);
  };

  useEffect(() => {
    logAction('MANAGE_BREEDS');
    fetchBreeds();
    fetchSubmissions();
  }, [logAction]);

  const approveSubmission = async (sub: Submission) => {
    setReviewingId(sub.id);
    // Update submission status
    await supabase.from('breed_image_submissions').update({
      status: 'APPROVED',
      admin_notes: adminNotes.trim() || null,
    }).eq('id', sub.id);

    // Set verified image on global breed
    await supabase.from('global_breeds').update({
      verified_image_url: sub.image_url,
      verified_contributor_id: sub.user_id,
    }).eq('id', sub.global_breed_id);

    // Award credits
    await supabase.from('user_credits').insert({
      user_id: sub.user_id,
      farm_id: sub.farm_id,
      amount: 10,
      reason: 'Breed image approved: ' + (sub.global_breeds?.common_name || 'Unknown'),
    });

    toast.success('Submission approved & credits awarded!');
    setAdminNotes('');
    setReviewingId(null);
    fetchSubmissions();
    fetchBreeds();
  };

  const rejectSubmission = async (sub: Submission) => {
    setReviewingId(sub.id);
    await supabase.from('breed_image_submissions').update({
      status: 'REJECTED',
      admin_notes: adminNotes.trim() || null,
    }).eq('id', sub.id);

    toast.success('Submission rejected');
    setAdminNotes('');
    setReviewingId(null);
    fetchSubmissions();
  };

  const filteredBreeds = breeds.filter((breed) =>
    breed.common_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    breed.species_group?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const paginatedBreeds = filteredBreeds.slice(page * pageSize, (page + 1) * pageSize);
  const totalPages = Math.ceil(filteredBreeds.length / pageSize);

  const toggleFeatured = async (breed: Breed) => {
    const newValue = !breed.is_featured;
    const { error } = await supabase
      .from("global_breeds")
      .update({ is_featured: newValue })
      .eq("id", breed.id);

    if (error) {
      toast.error("Failed to update");
    } else {
      setBreeds(breeds.map(b => b.id === breed.id ? { ...b, is_featured: newValue } : b));
      toast.success(newValue ? "Breed featured!" : "Breed unfeatured");
    }
  };

  const saveBreed = async () => {
    if (!editingBreed) return;
    setSaving(true);

    const { error } = await supabase
      .from("global_breeds")
      .update({
        common_name: editingBreed.common_name,
        species_group: editingBreed.species_group,
        primary_purpose: editingBreed.primary_purpose,
        egg_shell_color: editingBreed.egg_shell_color,
        eggs_per_year_estimate: editingBreed.eggs_per_year_estimate,
        beginner_friendly: editingBreed.beginner_friendly,
        temperament_summary: editingBreed.temperament_summary,
        image_url: editingBreed.image_url,
        display_order: editingBreed.display_order,
      })
      .eq("id", editingBreed.id);

    if (error) {
      toast.error("Failed to save breed");
    } else {
      setBreeds(breeds.map(b => b.id === editingBreed.id ? editingBreed : b));
      setEditingBreed(null);
      toast.success("Breed updated!");
    }
    setSaving(false);
  };

  const featuredCount = breeds.filter(b => b.is_featured).length;

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Shield className="h-8 w-8 text-primary" />
              <div>
                <h1 className="text-2xl font-bold">Breed Encyclopedia</h1>
                <p className="text-sm text-muted-foreground">Manage global breed database</p>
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
        <Tabs defaultValue="breeds" className="space-y-6">
          <TabsList>
            <TabsTrigger value="breeds">Breeds</TabsTrigger>
            <TabsTrigger value="submissions" className="gap-1.5">
              <Camera className="h-3.5 w-3.5" />
              Submissions
              {submissions.length > 0 && (
                <Badge variant="destructive" className="ml-1 text-xs h-5 min-w-5 flex items-center justify-center">{submissions.length}</Badge>
              )}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="breeds">
        {/* Stats */}
        <div className="grid gap-4 md:grid-cols-3 mb-8">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Total Breeds</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{breeds.length}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Featured</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{featuredCount}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">With Images</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {breeds.filter(b => b.image_url || b.verified_image_url).length}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Search */}
        <div className="relative mb-6 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search breeds..."
            value={searchQuery}
            onChange={(e) => { setSearchQuery(e.target.value); setPage(0); }}
            className="pl-10"
          />
        </div>

        {/* Table */}
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : (
          <>
            <div className="border rounded-lg">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12"></TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Species</TableHead>
                    <TableHead>Purpose</TableHead>
                    <TableHead>Eggs/Year</TableHead>
                    <TableHead className="text-center">Beginner</TableHead>
                    <TableHead className="text-center">Featured</TableHead>
                    <TableHead className="w-20"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedBreeds.map((breed) => (
                    <TableRow key={breed.id}>
                      <TableCell>
                        {(breed.image_url || breed.verified_image_url) ? (
                          <img 
                            src={breed.verified_image_url || breed.image_url || ""} 
                            alt="" 
                            className="w-10 h-10 rounded object-cover"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded bg-muted flex items-center justify-center">
                            <ImageIcon className="h-4 w-4 text-muted-foreground" />
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="font-medium">{breed.common_name}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{breed.species_group}</Badge>
                      </TableCell>
                      <TableCell>{breed.primary_purpose || "-"}</TableCell>
                      <TableCell>{breed.eggs_per_year_estimate || "-"}</TableCell>
                      <TableCell className="text-center">
                        {breed.beginner_friendly ? "✓" : "-"}
                      </TableCell>
                      <TableCell className="text-center">
                        <Switch
                          checked={breed.is_featured || false}
                          onCheckedChange={() => toggleFeatured(breed)}
                        />
                      </TableCell>
                      <TableCell>
                        <Button 
                          variant="ghost" 
                          size="icon"
                          onClick={() => setEditingBreed(breed)}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between mt-4">
                <p className="text-sm text-muted-foreground">
                  Showing {page * pageSize + 1}-{Math.min((page + 1) * pageSize, filteredBreeds.length)} of {filteredBreeds.length}
                </p>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage(p => Math.max(0, p - 1))}
                    disabled={page === 0}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))}
                    disabled={page >= totalPages - 1}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Edit Dialog */}
      <Dialog open={!!editingBreed} onOpenChange={() => setEditingBreed(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Breed</DialogTitle>
            <DialogDescription>Update breed information</DialogDescription>
          </DialogHeader>
          
          {editingBreed && (
            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Common Name</Label>
                  <Input
                    value={editingBreed.common_name}
                    onChange={(e) => setEditingBreed({ ...editingBreed, common_name: e.target.value })}
                  />
      </TabsContent>

          <TabsContent value="submissions">
            {submissionsLoading ? (
              <div className="flex items-center justify-center py-20">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            ) : submissions.length === 0 ? (
              <Card>
                <CardContent className="py-12 text-center text-muted-foreground">
                  <CheckCircle className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>No pending submissions</p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {submissions.map((sub) => (
                  <Card key={sub.id}>
                    <CardContent className="p-4 space-y-3">
                      <img src={sub.image_url} alt="" className="w-full h-48 rounded object-cover" />
                      <div>
                        <p className="font-medium">{sub.global_breeds?.common_name || 'Unknown Breed'}</p>
                        <p className="text-xs text-muted-foreground">Submitted {new Date(sub.created_at).toLocaleDateString()}</p>
                        {sub.submission_notes && <p className="text-sm text-muted-foreground mt-1">{sub.submission_notes}</p>}
                      </div>
                      <Textarea
                        placeholder="Admin notes (optional)"
                        value={reviewingId === sub.id ? adminNotes : ''}
                        onChange={(e) => { setReviewingId(sub.id); setAdminNotes(e.target.value); }}
                        rows={2}
                        className="text-sm"
                      />
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          onClick={() => approveSubmission(sub)}
                          disabled={reviewingId === sub.id && reviewingId !== sub.id}
                          className="flex-1 gap-1.5"
                        >
                          <CheckCircle className="h-3.5 w-3.5" /> Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => rejectSubmission(sub)}
                          className="flex-1 gap-1.5"
                        >
                          <XCircle className="h-3.5 w-3.5" /> Reject
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>
                <div className="space-y-2">
                  <Label>Species Group</Label>
                  <Select
                    value={editingBreed.species_group}
                    onValueChange={(v) => setEditingBreed({ ...editingBreed, species_group: v })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {speciesOptions.map(s => (
                        <SelectItem key={s} value={s}>{s}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Primary Purpose</Label>
                  <Input
                    value={editingBreed.primary_purpose || ""}
                    onChange={(e) => setEditingBreed({ ...editingBreed, primary_purpose: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Egg Shell Color</Label>
                  <Input
                    value={editingBreed.egg_shell_color || ""}
                    onChange={(e) => setEditingBreed({ ...editingBreed, egg_shell_color: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Eggs Per Year</Label>
                  <Input
                    type="number"
                    value={editingBreed.eggs_per_year_estimate || ""}
                    onChange={(e) => setEditingBreed({ ...editingBreed, eggs_per_year_estimate: parseInt(e.target.value) || null })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Display Order</Label>
                  <Input
                    type="number"
                    value={editingBreed.display_order || ""}
                    onChange={(e) => setEditingBreed({ ...editingBreed, display_order: parseInt(e.target.value) || null })}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Image URL</Label>
                <Input
                  value={editingBreed.image_url || ""}
                  onChange={(e) => setEditingBreed({ ...editingBreed, image_url: e.target.value })}
                  placeholder="https://..."
                />
              </div>

              <div className="space-y-2">
                <Label>Temperament Summary</Label>
                <Textarea
                  value={editingBreed.temperament_summary || ""}
                  onChange={(e) => setEditingBreed({ ...editingBreed, temperament_summary: e.target.value })}
                  rows={3}
                />
              </div>

              <div className="flex items-center gap-2">
                <Switch
                  checked={editingBreed.beginner_friendly || false}
                  onCheckedChange={(v) => setEditingBreed({ ...editingBreed, beginner_friendly: v })}
                />
                <Label>Beginner Friendly</Label>
              </div>

              <div className="flex justify-end gap-2 pt-4">
                <Button variant="outline" onClick={() => setEditingBreed(null)}>
                  <X className="h-4 w-4 mr-2" />
                  Cancel
                </Button>
                <Button onClick={saveBreed} disabled={saving}>
                  {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
                  Save Changes
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
