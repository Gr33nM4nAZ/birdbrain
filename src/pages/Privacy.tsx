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
              We collect information you provide directly, including:
            </p>
            <ul className="list-disc pl-6 text-muted-foreground space-y-2">
              <li>Account information (email, name, profile picture from Google Sign-In)</li>
              <li>Farm data (birds, eggs, duties, housing, breeding records)</li>
              <li>Content you upload (photos, notes, diary entries)</li>
              <li>Voice command transcripts (text only, not audio recordings)</li>
            </ul>
            <p className="text-muted-foreground">
              We also automatically collect usage data, device information, and cookies.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-semibold text-foreground">2. How We Use Your Information</h2>
            <p className="text-muted-foreground">
              We use your information to:
            </p>
            <ul className="list-disc pl-6 text-muted-foreground space-y-2">
              <li>Provide and improve the Service</li>
              <li>Process voice commands using AI transcription and parsing</li>
              <li>Communicate with you about your account</li>
              <li>Send product updates and announcements</li>
              <li>Analyze usage patterns to improve features</li>
              <li>Ensure security of the platform</li>
            </ul>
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
                This data may be included in AI training datasets.
              </li>
              <li>
                <strong className="text-foreground">Data Retention:</strong> Even after disabling discoverability, cached 
                versions may persist in search engine indexes, web archives, and third-party systems.
              </li>
            </ul>
            <p className="text-muted-foreground">
              You maintain full control over discoverability and can disable it at any time from your 
              profile's share settings. Voice recordings are never shared publicly.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-semibold text-foreground">6. Cookies and Tracking</h2>
            <p className="text-muted-foreground">
              We use cookies and local storage to:
            </p>
            <ul className="list-disc pl-6 text-muted-foreground space-y-2">
              <li>Keep you signed in (session cookies)</li>
              <li>Remember your preferences (theme, cookie consent, discoverability settings)</li>
              <li>Enable offline functionality (IndexedDB, localStorage)</li>
              <li>Analyze usage patterns</li>
            </ul>
            <p className="text-muted-foreground">
              You can control cookie preferences through your browser settings. Some features may not 
              work properly if cookies are disabled.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-semibold text-foreground">7. Third-Party Services</h2>
            <p className="text-muted-foreground">
              We integrate with the following third-party services:
            </p>
            <ul className="list-disc pl-6 text-muted-foreground space-y-2">
              <li>
                <strong className="text-foreground">Google Sign-In:</strong> We receive your email, name, and profile 
                picture when you authenticate. See{" "}
                <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                  Google's Privacy Policy
                </a>.
              </li>
              <li>
                <strong className="text-foreground">ElevenLabs:</strong> Audio streams are sent for real-time voice 
                transcription. We do not store audio recordings. See{" "}
                <a href="https://elevenlabs.io/privacy" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                  ElevenLabs Privacy Policy
                </a>.
              </li>
              <li>
                <strong className="text-foreground">Lovable AI (Gemini):</strong> Voice command text is parsed to understand 
                your intent. Only command text and minimal farm context is shared.
              </li>
            </ul>
            <p className="text-muted-foreground">
              Each service has its own privacy policy governing how they handle your data.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-semibold text-foreground">8. Voice & Audio Data</h2>
            <p className="text-muted-foreground">
              When you use voice features:
            </p>
            <ul className="list-disc pl-6 text-muted-foreground space-y-2">
              <li>Microphone permission is required and requested on-demand</li>
              <li>Audio is streamed in real-time to ElevenLabs for transcription</li>
              <li>We do NOT permanently store audio recordings</li>
              <li>Text transcripts may be logged temporarily for debugging (up to 30 days)</li>
              <li>You control when the microphone is active via the voice button</li>
              <li>Voice features can be avoided entirely by using manual input</li>
            </ul>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-semibold text-foreground">9. Camera Access</h2>
            <p className="text-muted-foreground">
              When you use QR code scanning:
            </p>
            <ul className="list-disc pl-6 text-muted-foreground space-y-2">
              <li>Camera permission is requested on-demand when you open the scanner</li>
              <li>No images from scanning are saved or uploaded</li>
              <li>Camera access is only used to decode QR codes</li>
              <li>You can deny camera permission and manually enter codes instead</li>
            </ul>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-semibold text-foreground">10. Offline Storage</h2>
            <p className="text-muted-foreground">
              To enable offline functionality, we store data locally:
            </p>
            <ul className="list-disc pl-6 text-muted-foreground space-y-2">
              <li>IndexedDB stores pending egg collections and duty completions</li>
              <li>localStorage stores your preferences and session data</li>
              <li>Service workers cache app assets for offline access</li>
              <li>Data syncs automatically when connectivity is restored</li>
              <li>Clear your browser data to remove all cached content</li>
            </ul>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-semibold text-foreground">11. Credits & Referral Data</h2>
            <p className="text-muted-foreground">
              If you participate in our credits or referral program:
            </p>
            <ul className="list-disc pl-6 text-muted-foreground space-y-2">
              <li>We track credit transactions (earned, spent, reason)</li>
              <li>Referral codes link referring users to referred users</li>
              <li>This data is used to calculate and distribute rewards</li>
              <li>We do not share referral data with third parties</li>
            </ul>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-semibold text-foreground">12. Your Rights</h2>
            <p className="text-muted-foreground">
              You have the right to: access your data, correct inaccurate data, delete your account 
              and data, export your data, opt out of marketing communications, and control the public 
              visibility of your profiles. Contact us to exercise any of these rights.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-semibold text-foreground">13. Children's Privacy</h2>
            <p className="text-muted-foreground">
              The Service is not intended for children under 13. We do not knowingly collect personal 
              information from children. If you believe we have collected information from a child, 
              please contact us immediately.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-semibold text-foreground">14. International Users</h2>
            <p className="text-muted-foreground">
              If you are using the Service from outside the United States, please be aware that your 
              data may be transferred to and processed in the United States or other countries where 
              our servers are located.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-semibold text-foreground">15. Changes to This Policy</h2>
            <p className="text-muted-foreground">
              We may update this Privacy Policy from time to time. We will notify you of significant 
              changes via email or through the Service. Your continued use after changes constitutes 
              acceptance.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-semibold text-foreground">16. Contact Us</h2>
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
