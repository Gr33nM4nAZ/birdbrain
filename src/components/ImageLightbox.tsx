import { useState, useCallback } from 'react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ChevronLeft, ChevronRight, X, Star, Move, Trash2 } from 'lucide-react';
import { VisuallyHidden } from '@radix-ui/react-visually-hidden';

interface ImageLightboxProps {
  images: Array<{ 
    url: string; 
    alt?: string;
    id?: string;
    isPrimary?: boolean;
  }>;
  currentIndex: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onNavigate?: (index: number) => void;
  onSetPrimary?: (id: string) => void;
  onEditPosition?: (id: string) => void;
  onDelete?: (id: string) => void;
  showActions?: boolean;
}

const MIN_SWIPE_DISTANCE = 50;

export function ImageLightbox({ 
  images, 
  currentIndex, 
  open, 
  onOpenChange,
  onNavigate,
  onSetPrimary,
  onEditPosition,
  onDelete,
  showActions = false,
}: ImageLightboxProps) {
  const [touchStart, setTouchStart] = useState<number | null>(null);
  const [touchEnd, setTouchEnd] = useState<number | null>(null);
  
  const hasMultiple = images.length > 1;
  const currentImage = images[currentIndex];

  const handlePrev = useCallback(() => {
    if (onNavigate && hasMultiple) {
      const newIndex = currentIndex === 0 ? images.length - 1 : currentIndex - 1;
      onNavigate(newIndex);
    }
  }, [onNavigate, hasMultiple, currentIndex, images.length]);

  const handleNext = useCallback(() => {
    if (onNavigate && hasMultiple) {
      const newIndex = currentIndex === images.length - 1 ? 0 : currentIndex + 1;
      onNavigate(newIndex);
    }
  }, [onNavigate, hasMultiple, currentIndex, images.length]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowLeft') handlePrev();
    if (e.key === 'ArrowRight') handleNext();
    if (e.key === 'Escape') onOpenChange(false);
  };

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    setTouchEnd(null);
    setTouchStart(e.touches[0].clientX);
  }, []);

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    setTouchEnd(e.touches[0].clientX);
  }, []);

  const handleTouchEnd = useCallback(() => {
    if (!touchStart || !touchEnd) return;
    const distance = touchStart - touchEnd;
    if (distance > MIN_SWIPE_DISTANCE) handleNext();
    else if (distance < -MIN_SWIPE_DISTANCE) handlePrev();
    setTouchStart(null);
    setTouchEnd(null);
  }, [touchStart, touchEnd, handleNext, handlePrev]);

  const handleSetPrimaryClick = useCallback(() => {
    if (currentImage?.id && onSetPrimary) {
      onSetPrimary(currentImage.id);
    }
  }, [currentImage, onSetPrimary]);

  const handleEditPositionClick = useCallback(() => {
    if (currentImage?.id && onEditPosition) {
      onOpenChange(false);
      setTimeout(() => {
        onEditPosition(currentImage.id);
      }, 150);
    }
  }, [currentImage, onEditPosition, onOpenChange]);

  const handleDeleteClick = useCallback(() => {
    if (currentImage?.id && onDelete) {
      onOpenChange(false);
      setTimeout(() => {
        onDelete(currentImage.id);
      }, 150);
    }
  }, [currentImage, onDelete, onOpenChange]);

  if (!currentImage) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent 
        className="max-w-[95vw] max-h-[95vh] p-0 bg-black/95 border-none overflow-hidden"
        onKeyDown={handleKeyDown}
      >
        <VisuallyHidden>
          <DialogTitle>Image Viewer</DialogTitle>
          <DialogDescription>Full size image view with navigation controls</DialogDescription>
        </VisuallyHidden>

        <Button
          variant="ghost"
          size="icon"
          className="absolute top-2 right-2 z-50 text-white hover:bg-white/20"
          onClick={() => onOpenChange(false)}
        >
          <X className="h-6 w-6" />
        </Button>

        {hasMultiple && (
          <>
            <Button
              variant="ghost"
              size="icon"
              className="absolute left-2 top-1/2 -translate-y-1/2 z-50 text-white hover:bg-white/20 h-12 w-12"
              onClick={handlePrev}
            >
              <ChevronLeft className="h-8 w-8" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="absolute right-2 top-1/2 -translate-y-1/2 z-50 text-white hover:bg-white/20 h-12 w-12"
              onClick={handleNext}
            >
              <ChevronRight className="h-8 w-8" />
            </Button>
          </>
        )}

        <div 
          className="flex items-center justify-center w-full h-full min-h-[60vh]"
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
        >
          <img
            src={currentImage.url}
            alt={currentImage.alt || 'Full size image'}
            className="max-w-full max-h-[90vh] object-contain select-none"
            draggable={false}
          />
        </div>

        {/* Bottom action bar */}
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-2">
          {showActions && currentImage.id && (
            <>
              <Button
                variant="ghost"
                size="sm"
                className="text-white hover:bg-white/20 gap-1.5"
                onClick={handleSetPrimaryClick}
              >
                <Star className={`h-4 w-4 ${currentImage.isPrimary ? 'fill-current text-yellow-400' : ''}`} />
                <span className="hidden sm:inline">
                  {currentImage.isPrimary ? 'Primary' : 'Set Primary'}
                </span>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="text-white hover:bg-white/20 gap-1.5"
                onClick={handleEditPositionClick}
              >
                <Move className="h-4 w-4" />
                <span className="hidden sm:inline">Adjust</span>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="text-white hover:bg-red-500/30 gap-1.5 text-red-400"
                onClick={handleDeleteClick}
              >
                <Trash2 className="h-4 w-4" />
                <span className="hidden sm:inline">Delete</span>
              </Button>
            </>
          )}
          
          {hasMultiple && (
            <div className="text-white/80 text-sm bg-black/50 px-3 py-1 rounded-full">
              {currentIndex + 1} / {images.length}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
