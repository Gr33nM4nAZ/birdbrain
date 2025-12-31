import { useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from '@/components/ui/drawer';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Copy, Facebook, Twitter, MessageCircle, Mail, Check, Share2, Globe, Lock } from 'lucide-react';
import { useIsMobile } from '@/hooks/use-mobile';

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

// Use production domain for share links
function getShareUrl(type: 'bird' | 'flock', shareToken: string | null): string | null {
  if (!shareToken) return null;
  
  // Use birdbrain.cloud for production, otherwise use current origin
  const baseUrl = window.location.hostname === 'birdbrain.cloud' 
    || window.location.hostname.endsWith('.birdbrain.cloud')
    ? 'https://birdbrain.cloud'
    : window.location.origin;
    
  return `${baseUrl}/share/${type}/${shareToken}`;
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

  const shareUrl = getShareUrl(type, shareToken);
  const shareTitle = `Check out ${name} on BirdBrain Farm Hub!`;
  const shareText = type === 'bird' 
    ? `Check out this amazing bird: ${name}` 
    : `Check out this flock: ${name}`;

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

  async function handleCopyLink() {
    if (!shareUrl) return;
    
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      toast.success('Link copied to clipboard!');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Failed to copy link');
    }
  }

  function handleShareFacebook() {
    if (!shareUrl) return;
    window.open(
      `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`,
      '_blank',
      'width=600,height=400'
    );
  }

  function handleShareTwitter() {
    if (!shareUrl) return;
    window.open(
      `https://twitter.com/intent/tweet?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(shareText)}`,
      '_blank',
      'width=600,height=400'
    );
  }

  function handleShareWhatsApp() {
    if (!shareUrl) return;
    window.open(
      `https://wa.me/?text=${encodeURIComponent(`${shareText} ${shareUrl}`)}`,
      '_blank'
    );
  }

  function handleShareEmail() {
    if (!shareUrl) return;
    window.location.href = `mailto:?subject=${encodeURIComponent(shareTitle)}&body=${encodeURIComponent(`${shareText}\n\n${shareUrl}`)}`;
  }

  const content = (
    <div className="space-y-6">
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
          {/* Copy Link */}
          <div className="space-y-2">
            <Label className="text-sm font-medium">Share Link</Label>
            <div className="flex gap-2">
              <code className="flex-1 px-3 py-2 rounded-md bg-muted text-xs sm:text-sm truncate">
                {shareUrl}
              </code>
              <Button 
                variant="outline" 
                size="icon"
                onClick={handleCopyLink}
                className="shrink-0"
              >
                {copied ? <Check className="h-4 w-4 text-green-600" /> : <Copy className="h-4 w-4" />}
              </Button>
            </div>
          </div>

          {/* Social Buttons */}
          <div className="space-y-2">
            <Label className="text-sm font-medium">Share to</Label>
            <div className={`grid gap-2 ${isMobile ? 'grid-cols-1' : 'grid-cols-2'}`}>
              <Button 
                variant="outline" 
                className="gap-2 h-11"
                onClick={handleShareFacebook}
              >
                <Facebook className="h-4 w-4 text-blue-600" />
                Facebook
              </Button>
              <Button 
                variant="outline" 
                className="gap-2 h-11"
                onClick={handleShareTwitter}
              >
                <Twitter className="h-4 w-4" />
                X / Twitter
              </Button>
              <Button 
                variant="outline" 
                className="gap-2 h-11"
                onClick={handleShareWhatsApp}
              >
                <MessageCircle className="h-4 w-4 text-green-600" />
                WhatsApp
              </Button>
              <Button 
                variant="outline" 
                className="gap-2 h-11"
                onClick={handleShareEmail}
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
    </div>
  );

  // Use Drawer on mobile, Dialog on desktop
  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={onOpenChange}>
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
    <Dialog open={open} onOpenChange={onOpenChange}>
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
