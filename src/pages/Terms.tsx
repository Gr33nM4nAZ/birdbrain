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
              organize farm duties, and collaborate with team members. The Service includes:
            </p>
            <ul className="list-disc pl-6 text-muted-foreground space-y-2">
              <li>Voice-controlled egg collection using microphone and AI transcription</li>
              <li>QR code scanning for quick duty access via camera</li>
              <li>Offline mode with automatic data synchronization</li>
              <li>AI-powered natural language processing for voice commands</li>
              <li>Third-party authentication (Google Sign-In)</li>
            </ul>
            <p className="text-muted-foreground">
              Features and tools are subject to change as we improve the Service.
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
              You retain ownership of any content you submit to the Service, including photos, text, and voice 
              transcripts. By uploading content or using voice features, you grant us a license to use, store, 
              process, and display that content as necessary to provide the Service. You are responsible for 
              ensuring you have the rights to any content you upload.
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
              Do not include sensitive personal information in discoverable profiles. Voice recordings are never 
              shared publicly.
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
            <h2 className="text-2xl font-semibold text-foreground">8. Third-Party Authentication</h2>
            <p className="text-muted-foreground">
              You may sign in using third-party providers such as Google. When you do so:
            </p>
            <ul className="list-disc pl-6 text-muted-foreground space-y-2">
              <li>We receive your email address, name, and profile picture from the provider</li>
              <li>We use this information to create or link your BirdBrain account</li>
              <li>The third-party provider's terms and privacy policy apply to data they collect</li>
              <li>You can disconnect third-party providers from your account settings</li>
            </ul>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-semibold text-foreground">9. Voice & Audio Features</h2>
            <p className="text-muted-foreground">
              The Service offers voice control for hands-free egg collection. By using voice features:
            </p>
            <ul className="list-disc pl-6 text-muted-foreground space-y-2">
              <li>You grant permission to access your device's microphone when you activate voice mode</li>
              <li>Audio is processed by ElevenLabs for real-time transcription</li>
              <li>We do not permanently store audio recordings</li>
              <li>Text transcripts may be logged temporarily for debugging purposes</li>
              <li>You can disable voice features at any time by not using the microphone button</li>
            </ul>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-semibold text-foreground">10. AI-Powered Features</h2>
            <p className="text-muted-foreground">
              The Service uses AI to interpret voice commands and provide intelligent assistance:
            </p>
            <ul className="list-disc pl-6 text-muted-foreground space-y-2">
              <li>Voice command text is sent to AI (Gemini via Lovable AI) for parsing</li>
              <li>Only command text and minimal farm context (egg colors, nesting box names) is shared</li>
              <li>No personally identifiable information is sent to AI processors</li>
              <li>AI responses are used solely to interpret your intent and execute commands</li>
            </ul>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-semibold text-foreground">11. Camera & QR Codes</h2>
            <p className="text-muted-foreground">
              The Service uses QR codes for quick access to farm duties:
            </p>
            <ul className="list-disc pl-6 text-muted-foreground space-y-2">
              <li>QR code scanning requires camera permission, requested on-demand</li>
              <li>No images from scanning are stored or transmitted</li>
              <li>QR codes are unique to your farm and link directly to specific duties</li>
              <li>You can generate printable QR labels for your coops and equipment</li>
            </ul>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-semibold text-foreground">12. Credits & Referrals</h2>
            <p className="text-muted-foreground">
              BirdBrain may offer credits and referral rewards:
            </p>
            <ul className="list-disc pl-6 text-muted-foreground space-y-2">
              <li>Credits can be earned for contributions such as verified breed images</li>
              <li>Referral codes allow you to invite others and earn rewards</li>
              <li>We track which users referred whom for reward distribution</li>
              <li>Rewards are granted at our discretion and may change over time</li>
              <li>Credits have no cash value and cannot be transferred or sold</li>
            </ul>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-semibold text-foreground">13. Offline Mode</h2>
            <p className="text-muted-foreground">
              The Service supports offline use:
            </p>
            <ul className="list-disc pl-6 text-muted-foreground space-y-2">
              <li>You can install BirdBrain as a Progressive Web App (PWA)</li>
              <li>Data is cached locally using IndexedDB and localStorage</li>
              <li>Actions performed offline sync automatically when you're back online</li>
              <li>Local data may include duty information, egg collections, and preferences</li>
              <li>Clearing browser data will remove cached content</li>
            </ul>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-semibold text-foreground">14. Limitation of Liability</h2>
            <p className="text-muted-foreground">
              The Service is provided "as is" without warranties of any kind. We are not liable for any 
              indirect, incidental, or consequential damages arising from your use of the Service. Our 
              total liability shall not exceed the amount you paid us in the past twelve months.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-semibold text-foreground">15. Changes to Terms</h2>
            <p className="text-muted-foreground">
              We may modify these terms at any time. We will notify users of significant changes via email 
              or through the Service. Continued use of the Service after changes constitutes acceptance of 
              the new terms.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-semibold text-foreground">16. Contact</h2>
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
