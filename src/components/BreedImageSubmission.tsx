import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useFarm } from '@/hooks/useFarm';
import { useAuth } from '@/hooks/useAuth';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { Camera, Loader2, CheckCircle, XCircle, Clock } from 'lucide-react';

interface Props {
  breedId: string;
  breedName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface Submission {
  id: string;
  image_url: string;
  status: string;
  submission_notes: string | null;
  admin_notes: string | null;
  created_at: string;
}

export function BreedImageSubmission({ breedId, breedName, open, onOpenChange }: Props) {
  const { currentFarm } = useFarm();
  const { user } = useAuth();
  const { toast } = useToast();
  const [file, setFile] = useState<File | null>(null);
  const [notes, setNotes] = useState('');
  const [uploading, setUploading] = useState(false);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loadingSubs, setLoadingSubs] = useState(false);

  useEffect(() => {
    if (!open || !user) return;
    setLoadingSubs(true);
    supabase
      .from('breed_image_submissions')
      .select('id, image_url, status, submission_notes, admin_notes, created_at')
      .eq('global_breed_id', breedId)
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        setSubmissions(data || []);
        setLoadingSubs(false);
      });
  }, [open, breedId, user]);

  const handleSubmit = async () => {
    if (!file || !currentFarm || !user) return;
    setUploading(true);

    const ext = file.name.split('.').pop();
    const path = `breed-submissions/${currentFarm.id}/${breedId}/${Date.now()}.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from('bird-profile-photos')
      .upload(path, file);

    if (uploadError) {
      toast({ variant: 'destructive', title: 'Upload failed', description: uploadError.message });
      setUploading(false);
      return;
    }

    const { data: { publicUrl } } = supabase.storage.from('bird-profile-photos').getPublicUrl(path);

    const { error } = await supabase.from('breed_image_submissions').insert({
      farm_id: currentFarm.id,
      user_id: user.id,
      global_breed_id: breedId,
      image_url: publicUrl,
      submission_notes: notes.trim() || null,
    });

    if (error) {
      toast({ variant: 'destructive', title: 'Submission failed', description: error.message });
    } else {
      toast({ title: 'Photo submitted for review! 📸' });
      setFile(null);
      setNotes('');
      // Refresh submissions
      const { data } = await supabase
        .from('breed_image_submissions')
        .select('id, image_url, status, submission_notes, admin_notes, created_at')
        .eq('global_breed_id', breedId)
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });
      setSubmissions(data || []);
    }
    setUploading(false);
  };

  const statusIcon = (status: string) => {
    if (status === 'APPROVED') return <CheckCircle className="h-3.5 w-3.5 text-green-600" />;
    if (status === 'REJECTED') return <XCircle className="h-3.5 w-3.5 text-destructive" />;
    return <Clock className="h-3.5 w-3.5 text-yellow-600" />;
  };

  const statusVariant = (status: string): "default" | "secondary" | "destructive" | "outline" => {
    if (status === 'APPROVED') return 'default';
    if (status === 'REJECTED') return 'destructive';
    return 'secondary';
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-heading">Submit Photo: {breedName}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Upload form */}
          <div className="space-y-3">
            <div className="space-y-2">
              <Label>Photo</Label>
              <Input
                type="file"
                accept="image/*"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
              />
            </div>
            <div className="space-y-2">
              <Label>Notes <span className="text-muted-foreground text-xs">(optional)</span></Label>
              <Textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Taken at 6 months old, natural lighting"
                rows={2}
                maxLength={500}
              />
            </div>
            <Button
              onClick={handleSubmit}
              disabled={!file || uploading}
              className="w-full gap-2"
            >
              {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
              Submit for Review
            </Button>
          </div>

          {/* Past submissions */}
          {loadingSubs ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground py-4">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading submissions…
            </div>
          ) : submissions.length > 0 && (
            <div className="space-y-2 pt-2 border-t">
              <h4 className="text-sm font-medium">Your Submissions</h4>
              {submissions.map((sub) => (
                <div key={sub.id} className="flex items-start gap-3 p-2 rounded-lg bg-muted/50">
                  <img src={sub.image_url} alt="" className="w-12 h-12 rounded object-cover flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      {statusIcon(sub.status)}
                      <Badge variant={statusVariant(sub.status)} className="text-xs">{sub.status}</Badge>
                    </div>
                    {sub.admin_notes && (
                      <p className="text-xs text-muted-foreground mt-1">{sub.admin_notes}</p>
                    )}
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {new Date(sub.created_at).toLocaleDateString()}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
