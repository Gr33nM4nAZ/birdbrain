import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { PublicNav } from "@/components/public/PublicNav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { CheckCircle, Star, Loader2, ArrowLeft } from "lucide-react";

export default function Apply() {
  const { toast } = useToast();
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [slotsRemaining, setSlotsRemaining] = useState<number | null>(null);
  const [form, setForm] = useState({
    email: "",
    full_name: "",
    reason: "",
    how_found: "",
  });

  // Pre-fill email if user is logged in
  useEffect(() => {
    if (user?.email) {
      setForm(prev => ({ ...prev, email: user.email || "" }));
    }
  }, [user]);

  useEffect(() => {
    const fetchSlots = async () => {
      const { data } = await supabase
        .from("founding_member_slots")
        .select("total_slots, claimed_count")
        .single();
      
      if (data) {
        setSlotsRemaining(data.total_slots - data.claimed_count);
      }
    };
    fetchSlots();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!form.email || !form.full_name) {
      toast({
        variant: "destructive",
        title: "Required fields missing",
        description: "Please enter your email and name.",
      });
      return;
    }

    setLoading(true);

    const { error } = await supabase
      .from("founding_member_applications")
      .insert({
        email: form.email.toLowerCase().trim(),
        full_name: form.full_name.trim(),
        reason: form.reason.trim() || null,
        how_found: form.how_found.trim() || null,
      });

    setLoading(false);

    if (error) {
      if (error.code === "23505") {
        toast({
          variant: "destructive",
          title: "Already applied",
          description: "This email has already submitted an application.",
        });
      } else {
        toast({
          variant: "destructive",
          title: "Error submitting",
          description: "Something went wrong. Please try again.",
        });
      }
      return;
    }

    setSubmitted(true);
  };

  if (submitted) {
    return (
      <div className="min-h-screen bg-background">
        <PublicNav />
        <div className="container mx-auto px-4 py-20">
          <Card className="max-w-lg mx-auto text-center">
            <CardContent className="pt-8 pb-8">
              <CheckCircle className="h-16 w-16 text-primary mx-auto mb-4" />
              <h2 className="font-heading text-2xl font-bold mb-2">Application Received!</h2>
              <p className="text-muted-foreground mb-6">
                Thanks for your interest in becoming a Founding Member. We'll review your application and email you at <strong>{form.email}</strong> if you're approved.
              </p>
              <Button asChild variant="outline">
                <Link to="/"><ArrowLeft className="mr-2 h-4 w-4" /> Back to Home</Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <PublicNav />
      
      <div className="container mx-auto px-4 py-12">
        <div className="max-w-2xl mx-auto">
          {/* Header */}
          <div className="text-center mb-8">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 text-primary mb-4">
              <Star className="h-4 w-4" />
              <span className="text-sm font-medium">Limited Founding Tester Spots</span>
            </div>
            <h1 className="font-heading text-3xl md:text-4xl font-bold mb-4">
              {user ? "Request Founding Tester Status" : "Apply for Founding Tester Status"}
            </h1>
            <p className="text-lg text-muted-foreground">
              {user 
                ? "Upgrade your account to unlock unlimited access and help shape the future of BirdBrain."
                : "Join our exclusive group of early testers and help shape the future of BirdBrain."
              }
            </p>
            {slotsRemaining !== null && (
              <p className="mt-2 text-sm font-medium text-primary">
                Only {slotsRemaining} spots remaining!
              </p>
            )}
          </div>

          {/* Benefits */}
          <Card className="mb-8 bg-muted/30">
            <CardHeader>
              <CardTitle className="text-lg">Founding Member Benefits</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2 text-sm">
                <li className="flex items-start gap-2">
                  <CheckCircle className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                  <span>Lifetime access to all premium features</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                  <span>Direct line to the development team</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                  <span>Your feedback shapes new features</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                  <span>Exclusive Founding Member badge</span>
                </li>
              </ul>
            </CardContent>
          </Card>

          {/* Application Form */}
          <Card>
            <CardHeader>
              <CardTitle>Your Application</CardTitle>
              <CardDescription>
                Tell us a bit about yourself and why you're interested.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="email">Email *</Label>
                    <Input
                      id="email"
                      type="email"
                      placeholder="you@example.com"
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="full_name">Your Name *</Label>
                    <Input
                      id="full_name"
                      type="text"
                      placeholder="Jane Smith"
                      value={form.full_name}
                      onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                      required
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="reason">Why do you want to be a Founding Member?</Label>
                  <Textarea
                    id="reason"
                    placeholder="Tell us about your farm, your flock, and what features you're most excited about..."
                    value={form.reason}
                    onChange={(e) => setForm({ ...form, reason: e.target.value })}
                    rows={3}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="how_found">How did you hear about BirdBrain?</Label>
                  <Input
                    id="how_found"
                    type="text"
                    placeholder="Friend, social media, search, etc."
                    value={form.how_found}
                    onChange={(e) => setForm({ ...form, how_found: e.target.value })}
                  />
                </div>

                <Button type="submit" className="w-full" disabled={loading}>
                  {loading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Submitting...
                    </>
                  ) : (
                    "Submit Application"
                  )}
                </Button>

                <p className="text-xs text-muted-foreground text-center">
                  We review applications personally and will email you within a few days if approved.
                </p>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
