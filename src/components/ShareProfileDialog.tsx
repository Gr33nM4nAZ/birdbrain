import { useState, useCallback, useRef } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from '@/components/ui/drawer';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Copy, Facebook, Twitter, MessageCircle, Mail, Check, Share2, Globe, Lock, ArrowLeft, Edit, Link, Download, FileImage, FileText } from 'lucide-react';
import { useIsMobile } from '@/hooks/use-mobile';
import { MadLibShareEngine } from '@/components/MadLibShareEngine';
import html2canvas from 'html2canvas';

interface ShareProfileDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  type: 'bird' | 'flock';
  id: string;
  name: string;
  shareToken: string | null;
  isPubliclyShareable: boolean;
  onVisibilityChange?: (isPublic: boolean) => void;
  cardRef?: React.RefObject<HTMLDivElement>; // Optional ref to the card element for capture
}

// Custom domain for social media sharing (Netlify edge function handles OG tags)
const NETLIFY_DOMAIN = 'https://birdbrain.site';
const SUPABASE_PROJECT_ID = 'lvhgdxqdnkwszphwtrvu';

// Share URL uses Netlify domain so social crawlers hit the edge function
function getShareUrl(type: 'bird' | 'flock', shareToken: string | null): string | null {
  if (!shareToken) return null;
  return `${NETLIFY_DOMAIN}/share/${type}/${shareToken}`;
}

// Card image URL from Supabase edge function (used by Netlify edge function)
function getCardImageUrl(type: 'bird' | 'flock', shareToken: string): string {
  return `https://${SUPABASE_PROJECT_ID}.supabase.co/functions/v1/generate-card-image?type=${type}&token=${shareToken}`;
}

type ShareStep = 'options' | 'compose';
type SharePlatform = 'facebook' | 'twitter' | 'whatsapp' | 'email' | 'native' | 'copy';

/**
 * Robust clipboard copy with fallback for Brave/strict browsers
 * Must be called from a user gesture (click handler)
 */
async function copyToClipboardWithFallback(text: string): Promise<boolean> {
  // Try modern clipboard API first
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (err) {
      console.warn('Clipboard API failed, trying fallback:', err);
    }
  }

  // Fallback: hidden textarea method
  try {
    const textArea = document.createElement('textarea');
    textArea.value = text;
    
    // Avoid scrolling to bottom
    textArea.style.cssText = 'position:fixed;top:0;left:0;width:2em;height:2em;padding:0;border:none;outline:none;boxShadow:none;background:transparent;';
    
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();
    
    // Try execCommand for older browsers
    const success = document.execCommand('copy');
    document.body.removeChild(textArea);
    
    return success;
  } catch (err) {
    console.error('Fallback clipboard copy failed:', err);
    return false;
  }
}

export function ShareProfileDialog({
  open,
  onOpenChange,
  type,
  id,
  name,
  shareToken,
  isPubliclyShareable,
  onVisibilityChange,
  cardRef,
}: ShareProfileDialogProps) {
  const [isPublic, setIsPublic] = useState(isPubliclyShareable);
  const [isUpdating, setIsUpdating] = useState(false);
  const [copied, setCopied] = useState(false);
  const isMobile = useIsMobile();
  
  // Two-step share flow states
  const [shareStep, setShareStep] = useState<ShareStep>('options');
  const [selectedPlatform, setSelectedPlatform] = useState<SharePlatform | null>(null);
  const [composedText, setComposedText] = useState<string>('');
  
  // Facebook Workstation state
  const [facebookCopied, setFacebookCopied] = useState(false);
  
  // Download state
  const [isDownloading, setIsDownloading] = useState(false);
  
  // Clean Handoff modal state (for platforms like Facebook that block sharer URLs)
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [successPlatform, setSuccessPlatform] = useState<'facebook' | 'twitter' | null>(null);
  const shareUrl = getShareUrl(type, shareToken);
  
  // Card image URL for social media (used by Twitter intent)
  const cardImageUrl = shareToken ? getCardImageUrl(type, shareToken) : null;

  // Reset state when dialog closes
  const handleOpenChange = (newOpen: boolean) => {
    if (!newOpen) {
      setShareStep('options');
      setSelectedPlatform(null);
      setComposedText('');
      setShowSuccessModal(false);
      setSuccessPlatform(null);
      setFacebookCopied(false);
    }
    onOpenChange(newOpen);
  };

  async function handleVisibilityChange(checked: boolean) {
    setIsUpdating(true);
    
    const table = type === 'bird' ? 'farm_birds' : 'flocks';
    const { error } = await supabase
      .from(table)
      .update({ is_publicly_shareable: checked })
      .eq('id', id);

    if (error) {
      toast.error('Failed to update visibility');
      setIsUpdating(false);
      return;
    }

    setIsPublic(checked);
    onVisibilityChange?.(checked);
    toast.success(checked ? 'Profile is now shareable' : 'Profile is now private');
    setIsUpdating(false);
  }

  // Callback from SocialShareEngine when text is ready
  const handleTextReady = useCallback((text: string) => {
    setComposedText(text);
  }, []);

  // Start compose flow for a specific platform - ALWAYS go through Mad-Lib first
  function startComposeFlow(platform: SharePlatform) {
    setSelectedPlatform(platform);
    setShareStep('compose');
  }

  // Quick copy - just the link (no story needed)
  async function handleQuickCopy() {
    if (!shareUrl) return;
    
    const success = await copyToClipboardWithFallback(shareUrl);
    if (success) {
      setCopied(true);
      toast.success('Link copied to clipboard!');
      setTimeout(() => setCopied(false), 2000);
    } else {
      toast.error('Failed to copy link. Please copy manually.');
    }
  }

  // Build full share text (story + link) - use pretty shareUrl for users to see
  function getFullShareText(): string {
    const text = composedText.trim();
    if (text && shareUrl) {
      return `${text}\n\n${shareUrl}`;
    }
    return shareUrl || '';
  }

  // Facebook Workstation: Copy handler - use pretty shareUrl for users
  async function handleCopyForFacebook() {
    if (!shareUrl) return;
    
    const fullTextWithLink = composedText.trim() 
      ? `${composedText.trim()}\n\n${shareUrl}` 
      : shareUrl;
    
    const copied = await copyToClipboardWithFallback(fullTextWithLink);
    
    if (copied) {
      setFacebookCopied(true);
      toast.success('Story and link copied! Now click "Launch Facebook" to post.', { duration: 4000 });
    } else {
      toast.error('Could not copy. Please try again.');
    }
  }

  // Detect if on mobile device
  function isMobileDevice(): boolean {
    return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
  }

  // Helper to convert blob to base64
  function blobToBase64(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  // Download as PNG image using html2canvas if cardRef is provided, fallback to edge function
  async function handleDownloadPNG() {
    if (!shareToken) return;
    setIsDownloading(true);
    
    try {
      // If we have a cardRef, use html2canvas for exact capture
      if (cardRef?.current) {
        const canvas = await html2canvas(cardRef.current, {
          backgroundColor: '#1e293b',
          scale: 2,
          useCORS: true,
          allowTaint: true,
          logging: false,
        });
        
        const link = document.createElement('a');
        link.download = `${name.replace(/[^a-zA-Z0-9]/g, '-')}-trading-card.png`;
        link.href = canvas.toDataURL('image/png');
        link.click();
        
        toast.success('Trading card downloaded!');
      } else {
        // Fallback to edge function if no cardRef
        const cardUrl = `https://${SUPABASE_PROJECT_ID}.supabase.co/functions/v1/generate-card-image?type=${type}&token=${shareToken}&t=${Date.now()}`;
        const response = await fetch(cardUrl);
        
        if (!response.ok) throw new Error('Failed to generate card');
        
        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${name.replace(/[^a-zA-Z0-9]/g, '-')}-trading-card.png`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        
        toast.success('Trading card downloaded!');
      }
    } catch (error) {
      console.error('Download error:', error);
      toast.error('Failed to download card. Please try again.');
    } finally {
      setIsDownloading(false);
    }
  }

  // Download as PDF using html2canvas if cardRef provided, fallback to edge function
  async function handleDownloadPDF() {
    if (!shareToken) return;
    setIsDownloading(true);
    
    try {
      let base64: string;
      
      // If we have a cardRef, use html2canvas for exact capture
      if (cardRef?.current) {
        const canvas = await html2canvas(cardRef.current, {
          backgroundColor: '#1e293b',
          scale: 2,
          useCORS: true,
          allowTaint: true,
          logging: false,
        });
        base64 = canvas.toDataURL('image/png');
      } else {
        // Fallback to edge function if no cardRef
        const cardUrl = `https://${SUPABASE_PROJECT_ID}.supabase.co/functions/v1/generate-card-image?type=${type}&token=${shareToken}&t=${Date.now()}`;
        const response = await fetch(cardUrl);
        
        if (!response.ok) throw new Error('Failed to generate card');
        
        const blob = await response.blob();
        base64 = await blobToBase64(blob);
      }
      
      // Open print-friendly window for PDF export
      const printWindow = window.open('', '_blank');
      if (printWindow) {
        printWindow.document.write(`
          <html>
            <head>
              <title>${name} - Trading Card</title>
              <style>
                body { margin: 0; display: flex; justify-content: center; align-items: center; min-height: 100vh; background: #f0f0f0; }
                img { max-width: 100%; height: auto; box-shadow: 0 4px 20px rgba(0,0,0,0.2); }
                @media print { body { background: white; } img { max-width: 4in; box-shadow: none; } }
              </style>
            </head>
            <body>
              <img src="${base64}" alt="${name} Trading Card" />
              <script>
                window.onload = function() { 
                  setTimeout(function() { window.print(); }, 500);
                };
              </script>
            </body>
          </html>
        `);
        printWindow.document.close();
      }
      
      toast.success('Print dialog opened - save as PDF!');
    } catch (error) {
      console.error('PDF error:', error);
      toast.error('Failed to generate PDF. Please try again.');
    } finally {
      setIsDownloading(false);
    }
  }

  // Execute the share after composing - called from user gesture (button click)
  // Use pretty shareUrl for users to see clean links
  async function executeShare() {
    if (!shareUrl || !selectedPlatform) return;

    const shareText = composedText.trim();
    const fullTextWithLink = shareText ? `${shareText}\n\n${shareUrl}` : shareUrl;

    // Platform-specific share logic
    switch (selectedPlatform) {
      case 'facebook': {
        // Clean Handoff: Copy first, then show success modal with plain link
        const copied = await copyToClipboardWithFallback(fullTextWithLink);
        
        if (copied) {
          // Show success modal instead of trying to use blocked sharer URL
          setSuccessPlatform('facebook');
          setShowSuccessModal(true);
          // Don't close dialog - show success modal instead
        } else {
          toast.error('Could not copy. Please try again.');
          handleOpenChange(false);
        }
        return;
      }
      
      case 'twitter': {
        const copied = await copyToClipboardWithFallback(fullTextWithLink);
        if (copied) {
          toast.success('Story copied! Opening Twitter... paste it there!', { duration: 3000 });
        }
        
        setTimeout(() => {
          const twitterText = shareText.length > 250 ? shareText.substring(0, 247) + '...' : shareText;
          // Twitter will use the Netlify URL which has edge function for OG tags
          const twitterUrl = `https://twitter.com/intent/tweet?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(twitterText)}`;
          window.open(twitterUrl, '_blank');
        }, 1000);
        
        handleOpenChange(false);
        return;
      }
      
      case 'whatsapp': {
        const waUrl = `https://wa.me/?text=${encodeURIComponent(fullTextWithLink)}`;
        window.open(waUrl, '_blank');
        handleOpenChange(false);
        return;
      }
      
      case 'email': {
        const subject = `Check out ${name} on BirdBrain Farm Hub!`;
        window.location.href = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(fullTextWithLink)}`;
        handleOpenChange(false);
        return;
      }
      
      case 'native': {
        if (navigator.share) {
          try {
            await navigator.share({
              title: `Check out ${name}!`,
              text: shareText,
              url: shareUrl,
            });
            toast.success('Shared successfully!');
          } catch (err) {
            if ((err as Error).name !== 'AbortError') {
              // Fallback to copy if share fails (not user cancel)
              const copied = await copyToClipboardWithFallback(fullTextWithLink);
              if (copied) {
                toast.success('Story and link copied to clipboard!');
              }
            }
          }
        }
        handleOpenChange(false);
        return;
      }
      
      case 'copy': {
        const copied = await copyToClipboardWithFallback(fullTextWithLink);
        if (copied) {
          toast.success('Story and link copied to clipboard!');
        } else {
          toast.error('Could not copy. Please select and copy the text manually.');
        }
        handleOpenChange(false);
        return;
      }
    }
  }

  const supportsNativeShare = typeof navigator !== 'undefined' && !!navigator.share;

  // Get platform display name
  function getPlatformName(platform: SharePlatform): string {
    switch (platform) {
      case 'facebook': return 'Facebook';
      case 'twitter': return 'X / Twitter';
      case 'whatsapp': return 'WhatsApp';
      case 'email': return 'Email';
      case 'native': return 'Share';
      case 'copy': return 'Copy';
    }
  }

  const content = (
    <div className="space-y-6">
      {shareStep === 'options' && (
        <>
          {/* Public/Private Toggle */}
          <div className="flex items-center justify-between p-4 rounded-lg bg-muted/50 border">
            <div className="flex items-center gap-3">
              {isPublic ? (
                <Globe className="h-5 w-5 text-green-600 shrink-0" />
              ) : (
                <Lock className="h-5 w-5 text-muted-foreground shrink-0" />
              )}
              <div>
                <Label htmlFor="public-toggle" className="font-medium">
                  {isPublic ? 'Public Profile' : 'Private Profile'}
                </Label>
                <p className="text-xs text-muted-foreground">
                  {isPublic 
                    ? 'Anyone with the link can view' 
                    : 'Only your team can see this'}
                </p>
              </div>
            </div>
            <Switch
              id="public-toggle"
              checked={isPublic}
              onCheckedChange={handleVisibilityChange}
              disabled={isUpdating}
            />
          </div>

          {/* Share Options (only shown when public) */}
          {isPublic && shareUrl ? (
            <>
              {/* Quick Share vs Story Share */}
              <div className="space-y-3">
                <Label className="text-sm font-medium">How would you like to share?</Label>
                <div className="grid grid-cols-2 gap-2">
                  <Button 
                    variant="outline" 
                    className="h-auto py-3 flex flex-col items-center gap-1"
                    onClick={handleQuickCopy}
                  >
                    <Link className="h-5 w-5" />
                    <span className="text-sm font-medium">Quick Link</span>
                    <span className="text-xs text-muted-foreground">Just the URL</span>
                  </Button>
                  <Button 
                    className="h-auto py-3 flex flex-col items-center gap-1"
                    onClick={() => startComposeFlow('copy')}
                  >
                    <Edit className="h-5 w-5" />
                    <span className="text-sm font-medium">Compose Story</span>
                    <span className="text-xs text-muted-foreground/80">Add your message</span>
                  </Button>
                </div>
              </div>

              {/* Native Share Button (mobile) */}
              {isMobile && supportsNativeShare && (
                <Button 
                  variant="outline"
                  className="w-full gap-2 h-12"
                  onClick={() => startComposeFlow('native')}
                >
                  <Share2 className="h-5 w-5" />
                  Share with Story
                </Button>
              )}

              {/* Download Trading Card Section */}
              <div className="space-y-2 pt-2 border-t">
                <Label className="text-sm font-medium flex items-center gap-2">
                  <Download className="h-4 w-4" />
                  Download Trading Card
                </Label>
                <p className="text-xs text-muted-foreground">
                  Download and attach to your social media post for best results
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <Button 
                    variant="outline"
                    className="h-11 gap-2"
                    onClick={handleDownloadPNG}
                    disabled={isDownloading}
                  >
                    <FileImage className="h-4 w-4 text-green-600" />
                    {isDownloading ? 'Downloading...' : 'PNG Image'}
                  </Button>
                  <Button 
                    variant="outline"
                    className="h-11 gap-2"
                    onClick={handleDownloadPDF}
                    disabled={isDownloading}
                  >
                    <FileText className="h-4 w-4 text-red-500" />
                    {isDownloading ? 'Generating...' : 'PDF Document'}
                  </Button>
                </div>
              </div>

              {/* Social Platform Buttons */}
              <div className="space-y-2">
                <Label className="text-sm font-medium">Share to a platform</Label>
                <div className={`grid gap-2 ${isMobile ? 'grid-cols-1' : 'grid-cols-2'}`}>
                  <Button 
                    variant="outline" 
                    className="gap-2 h-11"
                    onClick={() => startComposeFlow('facebook')}
                  >
                    <Facebook className="h-4 w-4 text-blue-600" />
                    Facebook
                  </Button>
                  <Button 
                    variant="outline" 
                    className="gap-2 h-11"
                    onClick={() => startComposeFlow('twitter')}
                  >
                    <Twitter className="h-4 w-4" />
                    X / Twitter
                  </Button>
                  <Button 
                    variant="outline" 
                    className="gap-2 h-11"
                    onClick={() => startComposeFlow('whatsapp')}
                  >
                    <MessageCircle className="h-4 w-4 text-green-600" />
                    WhatsApp
                  </Button>
                  <Button 
                    variant="outline" 
                    className="gap-2 h-11"
                    onClick={() => startComposeFlow('email')}
                  >
                    <Mail className="h-4 w-4 text-red-500" />
                    Email
                  </Button>
                </div>
              </div>
            </>
          ) : (
            <div className="text-center py-6 text-muted-foreground">
              <Lock className="h-8 w-8 mx-auto mb-2 opacity-50" />
              <p className="text-sm">Enable public sharing to get a shareable link</p>
            </div>
          )}
        </>
      )}

      {/* Facebook Sharing Workstation - 3-step integrated flow */}
      {shareStep === 'compose' && selectedPlatform === 'facebook' && (
        <div className="space-y-4">
          {/* Header with back button */}
          <div className="flex items-center gap-2">
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={() => {
                setShareStep('options');
                setFacebookCopied(false);
              }}
              className="h-8 w-8 p-0"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <h3 className="font-medium flex items-center gap-2">
              <Facebook className="h-5 w-5 text-[#1877F2]" />
              Facebook Sharing Workstation
            </h3>
          </div>

          {/* Step 1: Mad-Lib Editor */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-full bg-primary text-primary-foreground text-sm flex items-center justify-center font-medium">1</div>
              <Label className="font-medium">Craft Your Story</Label>
            </div>
            <MadLibShareEngine
              suggestedEventType="NEW_BIRD_SEXED_TAGGED"
              contextData={{ birdId: type === 'bird' ? id : undefined, flockId: type === 'flock' ? id : undefined }}
              onTextReady={handleTextReady}
              compact={true}
            />
          </div>

          {/* Step 2: Live Preview */}
          {composedText && (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-full bg-primary text-primary-foreground text-sm flex items-center justify-center font-medium">2</div>
                <Label className="font-medium">Preview Your Post</Label>
              </div>
              <div className="p-4 rounded-lg bg-muted/50 border space-y-2">
                <p className="text-sm whitespace-pre-wrap">{composedText}</p>
                <p className="text-xs text-primary font-medium">{shareUrl}</p>
              </div>
            </div>
          )}

          {/* Step 3: Copy & Launch */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-full bg-primary text-primary-foreground text-sm flex items-center justify-center font-medium">3</div>
              <Label className="font-medium">Copy & Share</Label>
            </div>
            
            {/* Instruction text ABOVE buttons */}
            <p className={`text-sm text-center font-medium ${facebookCopied ? 'text-green-600' : 'text-muted-foreground'}`}>
              {facebookCopied 
                ? '✓ Story copied! Just paste it into the Facebook window.' 
                : 'First copy your story, then launch Facebook to paste it.'}
            </p>
            
            {/* Two-button row */}
            <div className="grid grid-cols-2 gap-3">
              <Button 
                variant="outline"
                className="h-12 gap-2"
                onClick={handleCopyForFacebook}
                disabled={!composedText}
              >
                {facebookCopied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {facebookCopied ? 'Copied!' : 'Copy Story'}
              </Button>
              
              <a
                href="https://www.facebook.com"
                target="_blank"
                rel="noopener noreferrer"
                className={`inline-flex items-center justify-center gap-2 h-12 rounded-md font-medium transition-colors ${
                  facebookCopied 
                    ? "bg-[#1877F2] hover:bg-[#166FE5] text-white"
                    : "bg-muted text-muted-foreground cursor-not-allowed pointer-events-none"
                }`}
                onClick={(e) => {
                  if (!facebookCopied) {
                    e.preventDefault();
                  }
                }}
              >
                <Facebook className="h-4 w-4" />
                Launch Facebook
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Regular compose flow for other platforms */}
      {shareStep === 'compose' && selectedPlatform !== 'facebook' && (
        <div className="space-y-4">
          {/* Back button and header */}
          <div className="flex items-center gap-2">
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={() => setShareStep('options')}
              className="h-8 w-8 p-0"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <h3 className="font-medium">Compose Your Story</h3>
          </div>

          {/* Mad-Lib Editor - THIS IS THE CRITICAL STEP */}
          <MadLibShareEngine
            suggestedEventType="NEW_BIRD_SEXED_TAGGED"
            contextData={{ birdId: type === 'bird' ? id : undefined, flockId: type === 'flock' ? id : undefined }}
            onTextReady={handleTextReady}
            compact={true}
          />

          {/* Preview of final text */}
          {composedText && shareUrl && (
            <div className="p-3 rounded-lg bg-muted/50 border text-sm space-y-2">
              <p className="text-xs font-medium text-muted-foreground">Preview:</p>
              <p className="whitespace-pre-wrap">{composedText}</p>
              <p className="text-primary text-xs">{shareUrl}</p>
            </div>
          )}

          {/* Share button - user gesture triggers clipboard */}
          <Button 
            className="w-full gap-2 h-12" 
            onClick={executeShare}
            disabled={!composedText}
          >
            {selectedPlatform === 'twitter' && <Twitter className="h-4 w-4" />}
            {selectedPlatform === 'whatsapp' && <MessageCircle className="h-4 w-4" />}
            {selectedPlatform === 'email' && <Mail className="h-4 w-4" />}
            {selectedPlatform === 'native' && <Share2 className="h-4 w-4" />}
            {selectedPlatform === 'copy' && <Copy className="h-4 w-4" />}
            {selectedPlatform === 'copy' ? 'Copy Story & Link' : `Share to ${selectedPlatform ? getPlatformName(selectedPlatform) : ''}`}
          </Button>
        </div>
      )}
    </div>
  );

  // Use Drawer on mobile, Dialog on desktop
  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={handleOpenChange}>
        <DrawerContent className="px-4 pb-8">
          <DrawerHeader className="text-left">
            <DrawerTitle className="flex items-center gap-2">
              <Share2 className="h-5 w-5" />
              Share {type === 'bird' ? 'Bird' : 'Flock'} Profile
            </DrawerTitle>
            <DrawerDescription>
              Share <span className="font-medium">{name}</span> with friends, family, or on social media.
            </DrawerDescription>
          </DrawerHeader>
          {content}
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Share2 className="h-5 w-5" />
            Share {type === 'bird' ? 'Bird' : 'Flock'} Profile
          </DialogTitle>
          <DialogDescription>
            Share <span className="font-medium">{name}</span> with friends, family, or on social media.
          </DialogDescription>
        </DialogHeader>
        {content}
      </DialogContent>
    </Dialog>
  );
}
