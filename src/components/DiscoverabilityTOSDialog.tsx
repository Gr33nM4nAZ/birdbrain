import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Globe, Search, Users, AlertTriangle } from "lucide-react";

interface DiscoverabilityTOSDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAccept: () => void;
  profileType: 'bird' | 'flock';
  profileName: string;
}

export function DiscoverabilityTOSDialog({
  open,
  onOpenChange,
  onAccept,
  profileType,
  profileName,
}: DiscoverabilityTOSDialogProps) {
  const [agreed, setAgreed] = useState(false);

  const handleAccept = () => {
    if (agreed) {
      onAccept();
      setAgreed(false);
    }
  };

  const handleClose = () => {
    setAgreed(false);
    onOpenChange(false);
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="max-w-lg">
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2">
            <Search className="h-5 w-5 text-primary" />
            Make Profile Discoverable
          </AlertDialogTitle>
          <AlertDialogDescription>
            You're about to make <strong className="text-foreground">{profileName}</strong> publicly discoverable for research purposes.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <ScrollArea className="max-h-[300px] pr-4">
          <div className="space-y-4 text-sm">
            <p className="text-muted-foreground">
              By enabling discoverability, you acknowledge and agree to the following:
            </p>

            <div className="space-y-3">
              <div className="flex gap-3 p-3 rounded-lg bg-muted/50 border">
                <Globe className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-foreground">Public Visibility</p>
                  <p className="text-muted-foreground text-xs mt-1">
                    This {profileType} profile will be indexed by search engines (Google, Bing, etc.) 
                    and included in our public Research Bird Directory. Anyone on the internet can 
                    view the profile without logging in.
                  </p>
                </div>
              </div>

              <div className="flex gap-3 p-3 rounded-lg bg-muted/50 border">
                <Users className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-foreground">Research & AI Use</p>
                  <p className="text-muted-foreground text-xs mt-1">
                    Your {profileType}'s data (name, breed, health metrics, egg production, photos) 
                    may be used by researchers, breeders, and AI systems for educational purposes, 
                    breed analysis, and poultry research. This data may be included in AI training datasets.
                  </p>
                </div>
              </div>

              <div className="flex gap-3 p-3 rounded-lg bg-muted/50 border">
                <Search className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-foreground">Content License</p>
                  <p className="text-muted-foreground text-xs mt-1">
                    You grant BirdBrain a non-exclusive license to display, distribute, and 
                    sublicense this content for research and educational purposes. You retain 
                    ownership of your content and can disable discoverability at any time.
                  </p>
                </div>
              </div>

              <div className="flex gap-3 p-3 rounded-lg bg-warning/10 border border-warning/30">
                <AlertTriangle className="h-5 w-5 text-warning shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-foreground">What's NOT Shared</p>
                  <p className="text-muted-foreground text-xs mt-1">
                    Voice recordings are never shared publicly. Only your {profileType}'s profile 
                    data and photos you've added are made discoverable.
                  </p>
                </div>
              </div>
            </div>

            <p className="text-xs text-muted-foreground">
              For complete details, please review our{" "}
              <Link 
                to="/terms" 
                target="_blank" 
                className="text-primary hover:underline"
              >
                Terms of Service
              </Link>{" "}
              and{" "}
              <Link 
                to="/privacy" 
                target="_blank" 
                className="text-primary hover:underline"
              >
                Privacy Policy
              </Link>
              .
            </p>
          </div>
        </ScrollArea>

        <div className="flex items-start gap-3 p-3 rounded-lg border bg-background">
          <Checkbox
            id="tos-agreement"
            checked={agreed}
            onCheckedChange={(checked) => setAgreed(checked === true)}
            className="mt-0.5"
          />
          <Label 
            htmlFor="tos-agreement" 
            className="text-sm cursor-pointer leading-relaxed"
          >
            I understand that this profile will be publicly visible, indexed for research purposes, 
            and may be included in AI training datasets. I agree to the{" "}
            <Link 
              to="/terms" 
              target="_blank" 
              className="text-primary hover:underline"
            >
              Terms of Service
            </Link>
            .
          </Label>
        </div>

        <AlertDialogFooter>
          <AlertDialogCancel onClick={handleClose}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleAccept}
            disabled={!agreed}
            className="gap-2"
          >
            <Search className="h-4 w-4" />
            Make Discoverable
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
