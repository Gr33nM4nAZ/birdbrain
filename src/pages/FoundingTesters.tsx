import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { PublicNav } from "@/components/public/PublicNav";
import { Card, CardContent } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { useEffect, useState } from "react";
import {
  Crown,
  MessageSquare,
  Bug,
  Sparkles,
  HeadphonesIcon,
  Users,
  CheckCircle2,
  ArrowRight,
} from "lucide-react";

export default function FoundingTesters() {
  const [slotsRemaining, setSlotsRemaining] = useState<number | null>(null);

  useEffect(() => {
    const fetchSlots = async () => {
      const { data } = await supabase
        .from("founding_member_slots")
        .select("total_slots, claimed_count")
        .single();
      
      if (data) setSlotsRemaining(data.total_slots - data.claimed_count);
    };
    fetchSlots();
  }, []);

  const benefits = [
    { icon: Crown, title: "Lifetime Full Access", description: "All premium features, forever. No subscription fees, no upsells." },
    { icon: MessageSquare, title: "Direct Roadmap Input", description: "Your feedback directly shapes what we build next." },
    { icon: Sparkles, title: "Founding Member Badge", description: "Exclusive recognition as an original supporter." },
    { icon: HeadphonesIcon, title: "Priority Support", description: "Direct line to the development team for any issues." },
  ];

  const expectations = [
    { icon: MessageSquare, title: "Regular Feedback", description: "Share your thoughts on features as you use them." },
    { icon: Bug, title: "Bug Reports", description: "Let us know when something doesn't work right." },
    { icon: Sparkles, title: "Try New Features", description: "Be willing to test experimental functionality." },
    { icon: Users, title: "Open Communication", description: "Stay in touch and respond to occasional check-ins." },
  ];

  return (
    <div className="min-h-screen bg-background">
      <PublicNav />

      {/* Hero Section */}
      <section className="relative overflow-hidden py-20 md:py-28">
        <div className="absolute inset-0 bg-gradient-to-b from-primary/10 to-transparent" />
        <div className="container mx-auto px-4 relative">
          <div className="text-center max-w-3xl mx-auto">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 text-primary mb-6">
              <Crown className="h-4 w-4" />
              <span className="text-sm font-medium">Exclusive Early Access Program</span>
            </div>
            <h1 className="font-heading text-4xl md:text-5xl font-bold text-foreground mb-6">
              Become a{" "}
              <span className="bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
                Founding Tester
              </span>
            </h1>
            <p className="text-xl text-muted-foreground mb-8 max-w-2xl mx-auto">
              Help shape the future of poultry farm management. We're handpicking our first 33 testers 
              to get lifetime premium access in exchange for their valuable feedback.
            </p>
            
            {slotsRemaining !== null && (
              <div className="inline-flex items-center gap-3 px-6 py-3 rounded-xl bg-card border shadow-warm mb-8">
                <div className="text-3xl font-bold text-primary">{slotsRemaining}</div>
                <div className="text-left">
                  <p className="text-sm font-medium text-foreground">Spots Remaining</p>
                  <p className="text-xs text-muted-foreground">of 33 total</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* What You Get */}
      <section className="py-16 bg-muted/30">
        <div className="container mx-auto px-4">
          <div className="text-center mb-12">
            <h2 className="font-heading text-3xl font-bold mb-4">What You Get</h2>
            <p className="text-muted-foreground max-w-xl mx-auto">
              As a Founding Tester, you'll receive exclusive benefits that won't be available to anyone else.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto">
            {benefits.map((benefit) => (
              <Card key={benefit.title} className="shadow-warm">
                <CardContent className="p-6 flex gap-4">
                  <div className="flex-shrink-0 w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center">
                    <benefit.icon className="h-6 w-6 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-foreground mb-1">{benefit.title}</h3>
                    <p className="text-sm text-muted-foreground">{benefit.description}</p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* What We Expect */}
      <section className="py-16">
        <div className="container mx-auto px-4">
          <div className="text-center mb-12">
            <h2 className="font-heading text-3xl font-bold mb-4">What We Expect</h2>
            <p className="text-muted-foreground max-w-xl mx-auto">
              In return, we ask for your active participation in making BirdBrain the best it can be.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto">
            {expectations.map((expectation) => (
              <div key={expectation.title} className="flex gap-4 p-4">
                <CheckCircle2 className="h-6 w-6 text-primary flex-shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-semibold text-foreground mb-1">{expectation.title}</h3>
                  <p className="text-sm text-muted-foreground">{expectation.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-16">
        <div className="container mx-auto px-4">
          <div className="bg-gradient-to-r from-primary to-farm-green-light rounded-3xl p-8 md:p-12 text-center text-primary-foreground">
            <h2 className="font-heading text-3xl md:text-4xl font-bold mb-4">
              Ready to Join?
            </h2>
            <p className="text-lg text-primary-foreground/90 mb-8 max-w-xl mx-auto">
              Apply now and tell us about your farm. We'll review your application and get back to you.
            </p>
            <Button size="lg" variant="secondary" asChild className="text-lg px-8">
              <Link to="/apply">Apply Now <ArrowRight className="ml-2 h-5 w-5" /></Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 border-t">
        <div className="container mx-auto px-4 text-center text-sm text-muted-foreground">
          <div className="flex flex-wrap justify-center gap-4 mb-4">
            <Link to="/terms" className="hover:text-foreground transition-colors">Terms of Service</Link>
            <span>•</span>
            <Link to="/privacy" className="hover:text-foreground transition-colors">Privacy Policy</Link>
          </div>
          <p>© {new Date().getFullYear()} BirdBrain. Built for farmers, by farmers.</p>
        </div>
      </footer>
    </div>
  );
}
