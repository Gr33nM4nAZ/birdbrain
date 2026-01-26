import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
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
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useAdminAudit } from "@/hooks/useAdminAudit";
import { 
  ArrowLeft, 
  Loader2, 
  CheckCircle, 
  XCircle, 
  Clock, 
  UserCheck,
  RefreshCw,
  Search
} from "lucide-react";
import { format } from "date-fns";

interface Application {
  id: string;
  email: string;
  full_name: string | null;
  reason: string | null;
  how_found: string | null;
  status: string;
  notes: string | null;
  created_at: string;
  whitelisted_at: string | null;
  claimed_at: string | null;
}

const statusConfig: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline"; icon: React.ComponentType<{ className?: string }> }> = {
  pending: { label: "Pending", variant: "secondary", icon: Clock },
  whitelisted: { label: "Whitelisted", variant: "default", icon: CheckCircle },
  rejected: { label: "Rejected", variant: "destructive", icon: XCircle },
  claimed: { label: "Claimed", variant: "outline", icon: UserCheck },
};

export default function AdminApplications() {
  const { toast } = useToast();
  const { logAction } = useAdminAudit();
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [selectedApp, setSelectedApp] = useState<Application | null>(null);
  const [adminNotes, setAdminNotes] = useState("");
  const [actionLoading, setActionLoading] = useState(false);
  const [slots, setSlots] = useState({ total: 33, claimed: 0, whitelisted: 0 });

  const fetchApplications = async () => {
    setLoading(true);
    
    let query = supabase
      .from("founding_member_applications")
      .select("*")
      .order("created_at", { ascending: false });
    
    if (filter !== "all") {
      query = query.eq("status", filter);
    }

    const { data, error } = await query;
    
    if (error) {
      toast({ variant: "destructive", title: "Error loading applications", description: error.message });
    } else {
      setApplications(data || []);
    }
    
    setLoading(false);
  };

  const fetchSlots = async () => {
    const { data: slotsData } = await supabase
      .from("founding_member_slots")
      .select("total_slots, claimed_count")
      .single();
    
    const { count: whitelistedCount } = await supabase
      .from("founding_member_applications")
      .select("*", { count: "exact", head: true })
      .eq("status", "whitelisted");

    if (slotsData) {
      setSlots({
        total: slotsData.total_slots,
        claimed: slotsData.claimed_count,
        whitelisted: whitelistedCount || 0,
      });
    }
  };

  useEffect(() => {
    logAction('MANAGE_APPLICATIONS');
    fetchApplications();
    fetchSlots();
  }, [filter, logAction]);

  const handleAction = async (action: "whitelist" | "reject") => {
    if (!selectedApp) return;
    
    setActionLoading(true);
    
    const updates: Record<string, unknown> = {
      status: action === "whitelist" ? "whitelisted" : "rejected",
      notes: adminNotes || null,
    };
    
    if (action === "whitelist") {
      updates.whitelisted_at = new Date().toISOString();
    }

    const { error } = await supabase
      .from("founding_member_applications")
      .update(updates)
      .eq("id", selectedApp.id);
    
    setActionLoading(false);
    
    if (error) {
      toast({ variant: "destructive", title: "Error updating application", description: error.message });
    } else {
      toast({
        title: action === "whitelist" ? "Application whitelisted" : "Application rejected",
        description: `${selectedApp.email} has been ${action === "whitelist" ? "approved to sign up" : "rejected"}.`,
      });
      setSelectedApp(null);
      setAdminNotes("");
      fetchApplications();
      fetchSlots();
    }
  };

  const filteredApps = applications.filter(app => 
    app.email.toLowerCase().includes(search.toLowerCase()) ||
    (app.full_name?.toLowerCase() || "").includes(search.toLowerCase())
  );

  const availableSlots = slots.total - slots.claimed - slots.whitelisted;

  return (
    <div className="min-h-screen bg-background p-4 md:p-8">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" asChild>
              <Link to="/admin"><ArrowLeft className="h-4 w-4" /></Link>
            </Button>
            <div>
              <h1 className="font-heading text-2xl font-bold">Founding Member Applications</h1>
              <p className="text-sm text-muted-foreground">Review and approve early access requests</p>
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={() => { fetchApplications(); fetchSlots(); }}>
            <RefreshCw className="h-4 w-4 mr-2" /> Refresh
          </Button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <Card>
            <CardContent className="pt-4">
              <div className="text-2xl font-bold">{slots.total}</div>
              <p className="text-xs text-muted-foreground">Total Slots</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4">
              <div className="text-2xl font-bold text-primary">{availableSlots}</div>
              <p className="text-xs text-muted-foreground">Available</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4">
              <div className="text-2xl font-bold text-amber-500">{slots.whitelisted}</div>
              <p className="text-xs text-muted-foreground">Whitelisted</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4">
              <div className="text-2xl font-bold text-green-600">{slots.claimed}</div>
              <p className="text-xs text-muted-foreground">Claimed</p>
            </CardContent>
          </Card>
        </div>

        {/* Filters */}
        <Card className="mb-6">
          <CardContent className="pt-4">
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search by email or name..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-9"
                />
              </div>
              <Select value={filter} onValueChange={setFilter}>
                <SelectTrigger className="w-full sm:w-40">
                  <SelectValue placeholder="Filter by status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="whitelisted">Whitelisted</SelectItem>
                  <SelectItem value="rejected">Rejected</SelectItem>
                  <SelectItem value="claimed">Claimed</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Applications Table */}
        <Card>
          <CardHeader>
            <CardTitle>Applications ({filteredApps.length})</CardTitle>
            <CardDescription>Click on a row to view details and take action</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : filteredApps.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                No applications found
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Email</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Applied</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredApps.map((app) => {
                    const config = statusConfig[app.status] || statusConfig.pending;
                    const StatusIcon = config.icon;
                    
                    return (
                      <TableRow 
                        key={app.id} 
                        className="cursor-pointer"
                        onClick={() => { setSelectedApp(app); setAdminNotes(app.notes || ""); }}
                      >
                        <TableCell className="font-medium">{app.email}</TableCell>
                        <TableCell>{app.full_name || "—"}</TableCell>
                        <TableCell>
                          <Badge variant={config.variant} className="gap-1">
                            <StatusIcon className="h-3 w-3" />
                            {config.label}
                          </Badge>
                        </TableCell>
                        <TableCell>{format(new Date(app.created_at), "MMM d, yyyy")}</TableCell>
                        <TableCell className="text-right">
                          {app.status === "pending" && (
                            <div className="flex gap-2 justify-end">
                              <Button 
                                size="sm" 
                                variant="outline"
                                onClick={(e) => { e.stopPropagation(); setSelectedApp(app); setAdminNotes(""); }}
                              >
                                Review
                              </Button>
                            </div>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Detail Dialog */}
      <Dialog open={!!selectedApp} onOpenChange={(open) => !open && setSelectedApp(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Application Details</DialogTitle>
            <DialogDescription>{selectedApp?.email}</DialogDescription>
          </DialogHeader>
          
          {selectedApp && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-muted-foreground">Name</p>
                  <p className="font-medium">{selectedApp.full_name || "Not provided"}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Status</p>
                  <Badge variant={statusConfig[selectedApp.status]?.variant || "secondary"}>
                    {statusConfig[selectedApp.status]?.label || selectedApp.status}
                  </Badge>
                </div>
                <div>
                  <p className="text-muted-foreground">Applied</p>
                  <p className="font-medium">{format(new Date(selectedApp.created_at), "MMM d, yyyy 'at' h:mm a")}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">How Found</p>
                  <p className="font-medium">{selectedApp.how_found || "Not provided"}</p>
                </div>
              </div>
              
              {selectedApp.reason && (
                <div>
                  <p className="text-sm text-muted-foreground mb-1">Reason for applying</p>
                  <p className="text-sm bg-muted p-3 rounded-md">{selectedApp.reason}</p>
                </div>
              )}

              {selectedApp.status === "pending" && (
                <>
                  <div>
                    <p className="text-sm text-muted-foreground mb-1">Admin Notes (optional)</p>
                    <Textarea
                      placeholder="Add notes about this applicant..."
                      value={adminNotes}
                      onChange={(e) => setAdminNotes(e.target.value)}
                      rows={2}
                    />
                  </div>
                  
                  <DialogFooter className="gap-2 sm:gap-0">
                    <Button 
                      variant="destructive" 
                      onClick={() => handleAction("reject")}
                      disabled={actionLoading}
                    >
                      {actionLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <XCircle className="h-4 w-4 mr-2" />}
                      Reject
                    </Button>
                    <Button 
                      onClick={() => handleAction("whitelist")}
                      disabled={actionLoading || availableSlots <= 0}
                    >
                      {actionLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle className="h-4 w-4 mr-2" />}
                      Whitelist
                    </Button>
                  </DialogFooter>
                  
                  {availableSlots <= 0 && (
                    <p className="text-xs text-destructive text-center">
                      No slots available. All spots are whitelisted or claimed.
                    </p>
                  )}
                </>
              )}
              
              {selectedApp.status !== "pending" && selectedApp.notes && (
                <div>
                  <p className="text-sm text-muted-foreground mb-1">Admin Notes</p>
                  <p className="text-sm bg-muted p-3 rounded-md">{selectedApp.notes}</p>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
