import { Link } from "react-router-dom";
import { PublicNav } from "@/components/public/PublicNav";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function Terms() {
  return (
    <div className="min-h-screen bg-background">
      <PublicNav />

      <div className="container mx-auto px-4 py-12 max-w-3xl">
        <Button variant="ghost" asChild className="mb-6">
          <Link to="/">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Home
          </Link>
        </Button>

        <h1 className="font-heading text-4xl font-bold text-foreground mb-8">Terms of Service</h1>
        
        <div className="prose prose-neutral dark:prose-invert max-w-none space-y-6">
          <p className="text-muted-foreground">
            Last updated: {new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
          </p>

          <section className="space-y-4">
            <h2 className="text-2xl font-semibold text-foreground">1. Acceptance of Terms</h2>
            <p className="text-muted-foreground">
              By accessing or using BirdBrain ("the Service"), you agree to be bound by these Terms of Service. 
              If you do not agree to these terms, please do not use the Service.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-semibold text-foreground">2. Description of Service</h2>
            <p className="text-muted-foreground">
              BirdBrain is a poultry farm management platform that helps users track birds, manage egg production, 
              organize farm duties, and collaborate with team members. The Service may include various features 
              and tools that are subject to change.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-semibold text-foreground">3. User Accounts</h2>
            <p className="text-muted-foreground">
              You are responsible for maintaining the confidentiality of your account credentials and for all 
              activities that occur under your account. You must provide accurate and complete information when 
              creating an account and keep this information up to date.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-semibold text-foreground">4. User Content</h2>
            <p className="text-muted-foreground">
              You retain ownership of any content you submit to the Service. By uploading content, you grant us 
              a license to use, store, and display that content as necessary to provide the Service. You are 
              responsible for ensuring you have the rights to any content you upload.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-semibold text-foreground">5. Public Profiles & Research Data Sharing</h2>
            <p className="text-muted-foreground">
              BirdBrain offers optional features to make your bird and flock profiles publicly discoverable 
              for research and educational purposes. When you enable the "Make Discoverable" option:
            </p>
            <ul className="list-disc pl-6 text-muted-foreground space-y-2">
              <li>
                <strong className="text-foreground">Public Indexing:</strong> Your profile will be indexed by search engines 
                (Google, Bing, etc.) and included in our public Research Bird Directory. Anyone on the internet 
                can view the profile without a BirdBrain account.
              </li>
              <li>
                <strong className="text-foreground">Data Visibility:</strong> Information including bird/flock names, breed, 
                species, health metrics, egg production data, photos, and farm name may be publicly visible.
              </li>
              <li>
                <strong className="text-foreground">Research & AI Use:</strong> Your publicly shared data may be accessed, 
                analyzed, and cited by researchers, breeders, educational institutions, and AI systems for 
                purposes including breed analysis, poultry research, and educational content.
              </li>
              <li>
                <strong className="text-foreground">Content License:</strong> By enabling discoverability, you grant BirdBrain 
                a non-exclusive, worldwide, royalty-free license to display, distribute, reproduce, and 
                sublicense the discoverable content for research, educational, and promotional purposes.
              </li>
              <li>
                <strong className="text-foreground">Revocability:</strong> You may disable discoverability at any time. However, 
                previously cached or archived versions of your public profile may persist in search engine caches, 
                web archives, or third-party systems beyond our control.
              </li>
            </ul>
            <p className="text-muted-foreground">
              We encourage users to only enable discoverability for content they are comfortable sharing publicly. 
              Do not include sensitive personal information in discoverable profiles.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-semibold text-foreground">6. Acceptable Use</h2>
            <p className="text-muted-foreground">
              You agree not to misuse the Service. This includes but is not limited to: attempting to access 
              other users' accounts, interfering with the Service's operation, uploading malicious content, 
              or using the Service for any illegal purpose.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-semibold text-foreground">7. Founding Member Program</h2>
            <p className="text-muted-foreground">
              Founding Members receive lifetime access to premium features in exchange for providing feedback 
              and participating in product development. This status is granted at our discretion and may be 
              revoked for violation of these terms or failure to participate in the feedback program.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-semibold text-foreground">8. Limitation of Liability</h2>
            <p className="text-muted-foreground">
              The Service is provided "as is" without warranties of any kind. We are not liable for any 
              indirect, incidental, or consequential damages arising from your use of the Service. Our 
              total liability shall not exceed the amount you paid us in the past twelve months.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-semibold text-foreground">9. Changes to Terms</h2>
            <p className="text-muted-foreground">
              We may modify these terms at any time. We will notify users of significant changes via email 
              or through the Service. Continued use of the Service after changes constitutes acceptance of 
              the new terms.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-semibold text-foreground">10. Contact</h2>
            <p className="text-muted-foreground">
              If you have questions about these Terms of Service, please contact us through the application.
            </p>
          </section>
        </div>
      </div>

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