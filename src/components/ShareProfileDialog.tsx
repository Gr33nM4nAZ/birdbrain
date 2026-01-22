import { useState, useCallback } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from '@/components/ui/drawer';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Copy, Facebook, Twitter, MessageCircle, Mail, Check, Share2, Globe, Lock, ArrowLeft, Link, Search } from 'lucide-react';
import { useIsMobile } from '@/hooks/use-mobile';
import { DiscoverabilityTOSDialog } from './DiscoverabilityTOSDialog';

// Props for the share dialog component
interface ShareProfileDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  type: 'bird' | 'flock';
  id: string;
  name: string;
  shareToken: string | null;
  isPubliclyShareable: boolean;
  isPublicIndexable?: boolean;
  publicSlug?: string | null;
  onVisibilityChange?: (isPublic: boolean) => void;
  onIndexableChange?: (isIndexable: boolean, slug: string | null) => void;
}

// Custom domain for social media sharing
const NETLIFY_DOMAIN = 'https://birdbrain.site';

// Share URL uses Netlify domain
function getShareUrl(type: 'bird' | 'flock', shareToken: string | null): string | null {
  if (!shareToken) return null;
  return `${NETLIFY_DOMAIN}/share/${type}/${shareToken}`;
}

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

// Generate a URL-safe slug from a name
function generateSlug(name: string, id: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .substring(0, 40);
  // Add a short unique suffix from the ID
  const suffix = id.substring(0, 6);
  return base ? `${base}-${suffix}` : suffix;
}

export function ShareProfileDialog({
  open,
  onOpenChange,
  type,
  id,
  name,
  shareToken,
  isPubliclyShareable,
  isPublicIndexable = false,
  publicSlug = null,
  onVisibilityChange,
  onIndexableChange,
}: ShareProfileDialogProps) {
  const [isPublic, setIsPublic] = useState(isPubliclyShareable);
  const [isIndexable, setIsIndexable] = useState(isPublicIndexable);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isUpdatingIndexable, setIsUpdatingIndexable] = useState(false);
  const [showTOSDialog, setShowTOSDialog] = useState(false);
  const [copied, setCopied] = useState(false);
  const isMobile = useIsMobile();
  
  // Compose text state
  const [composedText, setComposedText] = useState<string>('');
  const [selectedPlatform, setSelectedPlatform] = useState<SharePlatform | null>(null);
  const [showComposeView, setShowComposeView] = useState(false);
  
  // Facebook Workstation state
  const [facebookCopied, setFacebookCopied] = useState(false);
  
  const shareUrl = getShareUrl(type, shareToken);
  const indexableUrl = publicSlug ? `${NETLIFY_DOMAIN}/${type === 'bird' ? 'birds' : 'flocks'}/${publicSlug}` : null;

  // Reset state when dialog closes
  const handleOpenChange = (newOpen: boolean) => {
    if (!newOpen) {
      setShowComposeView(false);
      setSelectedPlatform(null);
      setComposedText('');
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

  // Handle indexable toggle - show TOS dialog when enabling
  function handleIndexableToggle(checked: boolean) {
    if (checked) {
      // When enabling, show TOS confirmation dialog first
      setShowTOSDialog(true);
    } else {
      // When disabling, proceed directly
      executeIndexableChange(false);
    }
  }

  // Execute the actual indexable change after TOS acceptance
  async function executeIndexableChange(checked: boolean) {
    setIsUpdatingIndexable(true);
    
    const table = type === 'bird' ? 'farm_birds' : 'flocks';
    const newSlug = checked ? generateSlug(name, id) : null;
    
    const { error } = await supabase
      .from(table)
      .update({ 
        is_public_indexable: checked,
        public_slug: newSlug
      })
      .eq('id', id);

    if (error) {
      toast.error('Failed to update indexing setting');
      setIsUpdatingIndexable(false);
      return;
    }

    setIsIndexable(checked);
    onIndexableChange?.(checked, newSlug);
    toast.success(checked 
      ? 'Profile will be indexed for research discovery' 
      : 'Profile removed from search indexing');
    setIsUpdatingIndexable(false);
  }

  // Called when user accepts TOS in the dialog
  function handleTOSAccepted() {
    setShowTOSDialog(false);
    executeIndexableChange(true);
  }

  // Start compose flow for a specific platform
  function startComposeFlow(platform: SharePlatform) {
    setSelectedPlatform(platform);
    setShowComposeView(true);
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

  // Build full share text (story + link)
  function getFullShareText(): string {
    const text = composedText.trim();
    if (text && shareUrl) {
      return `${text}\n\n${shareUrl}`;
    }
    return shareUrl || '';
  }

  // Facebook Workstation: Copy handler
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

  // Execute the share after composing
  async function executeShare() {
    if (!shareUrl || !selectedPlatform) return;

    const shareText = composedText.trim();
    const fullTextWithLink = shareText ? `${shareText}\n\n${shareUrl}` : shareUrl;

    switch (selectedPlatform) {
      case 'facebook': {
        const copied = await copyToClipboardWithFallback(fullTextWithLink);
        if (copied) {
          toast.success('Story copied! Opening Facebook...', { duration: 3000 });
          window.open('https://www.facebook.com', '_blank');
        } else {
          toast.error('Could not copy. Please try again.');
        }
        handleOpenChange(false);
        return;
      }
      
      case 'twitter': {
        const copied = await copyToClipboardWithFallback(fullTextWithLink);
        if (copied) {
          toast.success('Story copied! Opening Twitter... paste it there!', { duration: 3000 });
        }
        
        setTimeout(() => {
          const twitterText = shareText.length > 250 ? shareText.substring(0, 247) + '...' : shareText;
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
      {!showComposeView && (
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

          {/* Research Indexing Toggle (only shown when public) */}
          {isPublic && (
            <div className="flex items-center justify-between p-4 rounded-lg bg-muted/50 border border-dashed">
              <div className="flex items-center gap-3">
                <Search className="h-5 w-5 text-primary shrink-0" />
                <div>
                  <Label htmlFor="indexable-toggle" className="font-medium">
                    {isIndexable ? 'Indexed for Research' : 'Make Discoverable'}
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    {isIndexable 
                      ? 'Visible in search engines & research databases' 
                      : 'Allow search engines to find this profile'}
                  </p>
                  {isIndexable && indexableUrl && (
                    <p className="text-xs text-primary mt-1 truncate max-w-[200px]">
                      {indexableUrl}
                    </p>
                  )}
                </div>
              </div>
              <Switch
                id="indexable-toggle"
                checked={isIndexable}
                onCheckedChange={handleIndexableToggle}
                disabled={isUpdatingIndexable || !isPublic}
              />
            </div>
          )}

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
                    <Share2 className="h-5 w-5" />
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

      {/* Facebook Sharing Workstation - integrated flow */}
      {showComposeView && selectedPlatform === 'facebook' && (
        <div className="space-y-4">
          {/* Header with back button */}
          <div className="flex items-center gap-2">
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={() => {
                setShowComposeView(false);
                setFacebookCopied(false);
              }}
              className="h-8 w-8 p-0"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <h3 className="font-medium flex items-center gap-2">
              <Facebook className="h-5 w-5 text-[#1877F2]" />
              Share to Facebook
            </h3>
          </div>

          {/* Step 1: Write Your Story */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-full bg-primary text-primary-foreground text-sm flex items-center justify-center font-medium">1</div>
              <Label className="font-medium">Write Your Story</Label>
            </div>
            <Textarea
              placeholder={`Write something about ${name}...`}
              value={composedText}
              onChange={(e) => setComposedText(e.target.value)}
              className="min-h-[100px]"
            />
          </div>

          {/* Step 2: Preview */}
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
            
            <p className={`text-sm text-center font-medium ${facebookCopied ? 'text-green-600' : 'text-muted-foreground'}`}>
              {facebookCopied 
                ? '✓ Story copied! Just paste it into the Facebook window.' 
                : 'First copy your story, then launch Facebook to paste it.'}
            </p>
            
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
      {showComposeView && selectedPlatform !== 'facebook' && (
        <div className="space-y-4">
          {/* Back button and header */}
          <div className="flex items-center gap-2">
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={() => setShowComposeView(false)}
              className="h-8 w-8 p-0"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <h3 className="font-medium">Compose Your Story</h3>
          </div>

          {/* Simple text area for composing */}
          <Textarea
            placeholder={`Write something about ${name}...`}
            value={composedText}
            onChange={(e) => setComposedText(e.target.value)}
            className="min-h-[100px]"
          />

          {/* Preview of final text */}
          {composedText && shareUrl && (
            <div className="p-3 rounded-lg bg-muted/50 border text-sm space-y-2">
              <p className="text-xs font-medium text-muted-foreground">Preview:</p>
              <p className="whitespace-pre-wrap">{composedText}</p>
              <p className="text-primary text-xs">{shareUrl}</p>
            </div>
          )}

          {/* Share button */}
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
    <>
      <DiscoverabilityTOSDialog
        open={showTOSDialog}
        onOpenChange={setShowTOSDialog}
        onAccept={handleTOSAccepted}
        profileType={type}
        profileName={name}
      />
      
      {isMobile ? (
        <Drawer open={open} onOpenChange={handleOpenChange}>
          <DrawerContent className="px-4 pb-6">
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
      ) : (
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
      )}
    </>
  );
}
