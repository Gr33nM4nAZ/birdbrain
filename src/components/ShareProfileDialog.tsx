import { useState, useCallback, useRef } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from '@/components/ui/drawer';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Copy, Facebook, Twitter, MessageCircle, Mail, Check, Share2, Globe, Lock, ArrowLeft, Edit, Link } from 'lucide-react';
import { useIsMobile } from '@/hooks/use-mobile';
import { SocialShareEngine } from '@/components/SocialShareEngine';

interface ShareProfileDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  type: 'bird' | 'flock';
  id: string;
  name: string;
  shareToken: string | null;
  isPubliclyShareable: boolean;
  onVisibilityChange?: (isPublic: boolean) => void;
}

// Always use production domain for share links
const PRODUCTION_DOMAIN = 'https://birdbrain.cloud';
const SUPABASE_PROJECT_ID = 'lvhgdxqdnkwszphwtrvu';

function getShareUrl(type: 'bird' | 'flock', shareToken: string | null): string | null {
  if (!shareToken) return null;
  return `${PRODUCTION_DOMAIN}/share/${type}/${shareToken}`;
}

// Get og-image edge function URL for social media crawlers
function getOgImageUrl(type: 'bird' | 'flock', shareToken: string): string {
  return `https://${SUPABASE_PROJECT_ID}.supabase.co/functions/v1/og-image?type=${type}&token=${shareToken}&origin=${PRODUCTION_DOMAIN}`;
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
}: ShareProfileDialogProps) {
  const [isPublic, setIsPublic] = useState(isPubliclyShareable);
  const [isUpdating, setIsUpdating] = useState(false);
  const [copied, setCopied] = useState(false);
  const isMobile = useIsMobile();
  
  // Two-step share flow states
  const [shareStep, setShareStep] = useState<ShareStep>('options');
  const [selectedPlatform, setSelectedPlatform] = useState<SharePlatform | null>(null);
  const [composedText, setComposedText] = useState<string>('');
  
  // Clean Handoff modal state (for platforms like Facebook that block sharer URLs)
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [successPlatform, setSuccessPlatform] = useState<'facebook' | 'twitter' | null>(null);
  const shareUrl = getShareUrl(type, shareToken);

  // Reset state when dialog closes
  const handleOpenChange = (newOpen: boolean) => {
    if (!newOpen) {
      setShareStep('options');
      setSelectedPlatform(null);
      setComposedText('');
      setShowSuccessModal(false);
      setSuccessPlatform(null);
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

  // Build full share text (story + link)
  function getFullShareText(): string {
    const text = composedText.trim();
    if (text && shareUrl) {
      return `${text}\n\n${shareUrl}`;
    }
    return shareUrl || '';
  }

  // Detect if on mobile device
  function isMobileDevice(): boolean {
    return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
  }

  // Execute the share after composing - called from user gesture (button click)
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

      {shareStep === 'compose' && (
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
          <SocialShareEngine
            templateType={type === 'bird' ? 'new_bird' : 'new_bird'}
            contextData={{ birdId: type === 'bird' ? id : undefined, flockId: type === 'flock' ? id : undefined }}
            inline={true}
            onTextReady={handleTextReady}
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
            {selectedPlatform === 'facebook' && <Facebook className="h-4 w-4" />}
            {selectedPlatform === 'twitter' && <Twitter className="h-4 w-4" />}
            {selectedPlatform === 'whatsapp' && <MessageCircle className="h-4 w-4" />}
            {selectedPlatform === 'email' && <Mail className="h-4 w-4" />}
            {selectedPlatform === 'native' && <Share2 className="h-4 w-4" />}
            {selectedPlatform === 'copy' && <Copy className="h-4 w-4" />}
            {selectedPlatform === 'copy' ? 'Copy Story & Link' : `Share to ${selectedPlatform ? getPlatformName(selectedPlatform) : ''}`}
        </Button>
        </div>
      )}

      {/* Clean Handoff Success Modal for Facebook */}
      {showSuccessModal && successPlatform === 'facebook' && (
        <div className="space-y-6 text-center py-4">
          {/* Success Icon */}
          <div className="mx-auto w-16 h-16 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
            <Check className="h-8 w-8 text-green-600 dark:text-green-400" />
          </div>
          
          {/* Success Message */}
          <div className="space-y-2">
            <h3 className="text-xl font-semibold">Story Copied!</h3>
            <p className="text-muted-foreground">
              Now, just paste it into your Facebook Group or post.
            </p>
          </div>
          
          {/* Large "Go to Post" Button - full page redirect to sharer in new tab */}
          <a
            href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-3 w-full h-14 bg-[#1877F2] hover:bg-[#166FE5] text-white font-semibold rounded-lg transition-colors"
            onClick={() => handleOpenChange(false)}
          >
            <Facebook className="h-6 w-6" />
            Go to Post
          </a>
          
          {/* Secondary action to go back */}
          <Button 
            variant="ghost" 
            onClick={() => {
              setShowSuccessModal(false);
              setShareStep('options');
            }}
          >
            Share somewhere else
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
