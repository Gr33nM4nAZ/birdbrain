import { useState, useRef, useCallback, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { Move, RotateCcw, ZoomIn } from 'lucide-react';

interface ImagePositionEditorProps {
  imageUrl: string;
  initialX?: number;
  initialY?: number;
  initialZoom?: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (x: number, y: number, zoom: number) => void;
}

export function ImagePositionEditor({
  imageUrl,
  initialX = 50,
  initialY = 50,
  initialZoom = 100,
  open,
  onOpenChange,
  onSave,
}: ImagePositionEditorProps) {
  const [positionX, setPositionX] = useState(initialX);
  const [positionY, setPositionY] = useState(initialY);
  const [zoom, setZoom] = useState(initialZoom);
  const [isDragging, setIsDragging] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Reset position and ready state when dialog opens
  useEffect(() => {
    if (open && imageUrl) {
      setPositionX(initialX);
      setPositionY(initialY);
      setZoom(initialZoom);
      setIsReady(false);
      setIsDragging(false);
      
      // Longer delay to prevent accidental touches from triggering position changes
      const timer = setTimeout(() => setIsReady(true), 300);
      return () => clearTimeout(timer);
    } else {
      setIsReady(false);
      setIsDragging(false);
    }
  }, [open, initialX, initialY, initialZoom]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!isDragging || !containerRef.current || !isReady) return;
    
    const rect = containerRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
    
    setPositionX(Math.round(x));
    setPositionY(Math.round(y));
  }, [isDragging, isReady]);

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    if (!isDragging || !containerRef.current || !isReady) return;
    e.preventDefault(); // Prevent scroll while dragging
    
    const touch = e.touches[0];
    const rect = containerRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((touch.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((touch.clientY - rect.top) / rect.height) * 100));
    
    setPositionX(Math.round(x));
    setPositionY(Math.round(y));
  }, [isDragging, isReady]);

  const handleClick = useCallback((e: React.MouseEvent) => {
    if (!containerRef.current || !isReady) return;
    
    const rect = containerRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
    
    setPositionX(Math.round(x));
    setPositionY(Math.round(y));
  }, [isReady]);

  const handleMouseDown = useCallback(() => {
    if (isReady) setIsDragging(true);
  }, [isReady]);

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    if (isReady) {
      e.preventDefault(); // Prevent ghost clicks
      setIsDragging(true);
    }
  }, [isReady]);

  const handleReset = () => {
    setPositionX(50);
    setPositionY(50);
  };

  const handleResetZoom = () => {
    setZoom(100);
  };

  const handleSave = () => {
    onSave(positionX, positionY, zoom);
    onOpenChange(false);
  };

  // Don't render anything if no image URL
  if (!imageUrl) {
    return null;
  }

  const zoomScale = zoom / 100;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Move className="h-5 w-5" />
            Adjust Image Position & Zoom
          </DialogTitle>
          <DialogDescription>
            Click or drag to set the focal point. Use the slider to zoom in.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Main editor area */}
          <div
            ref={containerRef}
            className="relative w-full aspect-video bg-muted rounded-lg overflow-hidden cursor-crosshair select-none touch-none"
            onMouseDown={handleMouseDown}
            onMouseUp={() => setIsDragging(false)}
            onMouseLeave={() => setIsDragging(false)}
            onMouseMove={handleMouseMove}
            onTouchStart={handleTouchStart}
            onTouchEnd={() => setIsDragging(false)}
            onTouchMove={handleTouchMove}
            onClick={handleClick}
          >
            <img
              src={imageUrl}
              alt="Position editor"
              className="w-full h-full object-cover pointer-events-none transition-transform"
              draggable={false}
              style={{ 
                transform: `scale(${zoomScale})`,
                transformOrigin: `${positionX}% ${positionY}%`
              }}
            />
            
            {/* Crosshair overlay */}
            <div 
              className="absolute w-px h-full bg-white/50 pointer-events-none"
              style={{ left: `${positionX}%` }}
            />
            <div 
              className="absolute h-px w-full bg-white/50 pointer-events-none"
              style={{ top: `${positionY}%` }}
            />
            
            {/* Focal point marker */}
            <div
              className="absolute w-8 h-8 -translate-x-1/2 -translate-y-1/2 pointer-events-none"
              style={{ left: `${positionX}%`, top: `${positionY}%` }}
            >
              <div className="w-full h-full rounded-full border-4 border-white shadow-lg bg-primary/50" />
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-2 h-2 bg-white rounded-full" />
              </div>
            </div>
          </div>

          {/* Preview strip showing different aspect ratios */}
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">Preview at different sizes:</p>
            <div className="flex gap-3">
              {/* Square preview */}
              <div className="flex-1 space-y-1">
                <div className="aspect-square w-full max-w-[100px] bg-muted rounded overflow-hidden mx-auto">
                  <img
                    src={imageUrl}
                    alt="Square preview"
                    className="w-full h-full object-cover"
                    style={{ 
                      objectPosition: `${positionX}% ${positionY}%`,
                      transform: `scale(${zoomScale})`,
                      transformOrigin: `${positionX}% ${positionY}%`
                    }}
                  />
                </div>
                <p className="text-xs text-center text-muted-foreground">Square</p>
              </div>
              
              {/* Wide preview */}
              <div className="flex-1 space-y-1">
                <div className="aspect-video w-full max-w-[150px] bg-muted rounded overflow-hidden mx-auto">
                  <img
                    src={imageUrl}
                    alt="Wide preview"
                    className="w-full h-full object-cover"
                    style={{ 
                      objectPosition: `${positionX}% ${positionY}%`,
                      transform: `scale(${zoomScale})`,
                      transformOrigin: `${positionX}% ${positionY}%`
                    }}
                  />
                </div>
                <p className="text-xs text-center text-muted-foreground">Wide</p>
              </div>
              
              {/* Tall preview */}
              <div className="flex-1 space-y-1">
                <div className="aspect-[3/4] w-full max-w-[80px] bg-muted rounded overflow-hidden mx-auto">
                  <img
                    src={imageUrl}
                    alt="Tall preview"
                    className="w-full h-full object-cover"
                    style={{ 
                      objectPosition: `${positionX}% ${positionY}%`,
                      transform: `scale(${zoomScale})`,
                      transformOrigin: `${positionX}% ${positionY}%`
                    }}
                  />
                </div>
                <p className="text-xs text-center text-muted-foreground">Tall</p>
              </div>
            </div>
          </div>

          {/* Position readout */}
          <div className="flex items-center justify-between text-sm text-muted-foreground">
            <span>Position: {positionX}% horizontal, {positionY}% vertical</span>
            <Button variant="ghost" size="sm" onClick={handleReset}>
              <RotateCcw className="h-4 w-4 mr-1" />
              Reset Position
            </Button>
          </div>

          {/* Zoom slider */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <div className="flex items-center gap-2 text-muted-foreground">
                <ZoomIn className="h-4 w-4" />
                <span>Zoom: {zoom}%</span>
              </div>
              <Button variant="ghost" size="sm" onClick={handleResetZoom}>
                <RotateCcw className="h-4 w-4 mr-1" />
                Reset Zoom
              </Button>
            </div>
            <Slider
              value={[zoom]}
              onValueChange={([val]) => setZoom(val)}
              min={100}
              max={200}
              step={5}
              className="w-full"
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSave}>
            Save Settings
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
