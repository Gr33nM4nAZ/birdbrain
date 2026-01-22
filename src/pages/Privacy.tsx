import { Link } from "react-router-dom";
import { PublicNav } from "@/components/public/PublicNav";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function Privacy() {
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

        <h1 className="font-heading text-4xl font-bold text-foreground mb-8">Privacy Policy</h1>
        
        <div className="prose prose-neutral dark:prose-invert max-w-none space-y-6">
          <p className="text-muted-foreground">
            Last updated: {new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
          </p>

          <section className="space-y-4">
            <h2 className="text-2xl font-semibold text-foreground">1. Information We Collect</h2>
            <p className="text-muted-foreground">
              We collect information you provide directly, including: account information (email, name), 
              farm data (birds, eggs, duties), and any content you upload. We also automatically collect 
              usage data, device information, and cookies.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-semibold text-foreground">2. How We Use Your Information</h2>
            <p className="text-muted-foreground">
              We use your information to: provide and improve the Service, communicate with you about 
              your account, send product updates and announcements, analyze usage patterns to improve 
              features, and ensure security of the platform.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-semibold text-foreground">3. Data Storage and Security</h2>
            <p className="text-muted-foreground">
              Your data is stored securely using industry-standard encryption. We use secure cloud 
              infrastructure with row-level security and encryption at rest. We never store passwords 
              in plain text.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-semibold text-foreground">4. Data Sharing</h2>
            <p className="text-muted-foreground">
              We do not sell your personal information. We may share data with: service providers who 
              help us operate the platform, when required by law, or in connection with a merger or 
              acquisition. Public profiles (if you enable sharing) may be visible to others.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-semibold text-foreground">5. Public Profiles & Research Data</h2>
            <p className="text-muted-foreground">
              When you enable the "Make Discoverable" feature for your bird or flock profiles, you are 
              opting into public data sharing for research purposes. This includes:
            </p>
            <ul className="list-disc pl-6 text-muted-foreground space-y-2">
              <li>
                <strong className="text-foreground">Search Engine Indexing:</strong> Discoverable profiles are indexed by 
                search engines like Google and Bing, making them findable by anyone searching the web.
              </li>
              <li>
                <strong className="text-foreground">Research Directory Inclusion:</strong> Profiles appear in our public 
                Research Bird Directory, accessible without authentication.
              </li>
              <li>
                <strong className="text-foreground">AI & Research Access:</strong> Data from discoverable profiles may be 
                accessed and analyzed by AI systems, researchers, breeders, and educational institutions.
              </li>
              <li>
                <strong className="text-foreground">Data Retention:</strong> Even after disabling discoverability, cached 
                versions may persist in search engine indexes, web archives, and third-party systems.
              </li>
            </ul>
            <p className="text-muted-foreground">
              You maintain full control over discoverability and can disable it at any time from your 
              profile's share settings.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-semibold text-foreground">6. Cookies and Tracking</h2>
            <p className="text-muted-foreground">
              We use cookies to: keep you signed in, remember your preferences (including cookie consent 
              and discoverability settings), and analyze usage. You can control cookie preferences through 
              your browser settings. Some features may not work properly if cookies are disabled.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-semibold text-foreground">7. Your Rights</h2>
            <p className="text-muted-foreground">
              You have the right to: access your data, correct inaccurate data, delete your account 
              and data, export your data, opt out of marketing communications, and control the public 
              visibility of your profiles. Contact us to exercise any of these rights.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-semibold text-foreground">8. Children's Privacy</h2>
            <p className="text-muted-foreground">
              The Service is not intended for children under 13. We do not knowingly collect personal 
              information from children. If you believe we have collected information from a child, 
              please contact us immediately.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-semibold text-foreground">9. International Users</h2>
            <p className="text-muted-foreground">
              If you are using the Service from outside the United States, please be aware that your 
              data may be transferred to and processed in the United States or other countries where 
              our servers are located.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-semibold text-foreground">10. Changes to This Policy</h2>
            <p className="text-muted-foreground">
              We may update this Privacy Policy from time to time. We will notify you of significant 
              changes via email or through the Service. Your continued use after changes constitutes 
              acceptance.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-semibold text-foreground">11. Contact Us</h2>
            <p className="text-muted-foreground">
              If you have questions about this Privacy Policy or our data practices, please contact 
              us through the application.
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