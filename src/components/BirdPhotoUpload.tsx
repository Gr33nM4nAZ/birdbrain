import { useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { Loader2, ImagePlus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { ImageLightbox } from '@/components/ImageLightbox';
import { ImagePositionEditor } from '@/components/ImagePositionEditor';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

// Image optimization settings
const MAX_IMAGE_DIMENSION = 1920;
const MAX_FILE_SIZE = 4.5 * 1024 * 1024;
const JPEG_QUALITY_START = 0.9;
const JPEG_QUALITY_MIN = 0.5;

interface BirdPhoto {
  id: string;
  url: string;
  isPrimary: boolean;
  isUploading?: boolean;
  isAiGenerated?: boolean;
  positionX?: number;
  positionY?: number;
  zoom?: number;
}

interface BirdPhotoUploadProps {
  photos: BirdPhoto[];
  onPhotosChange: (photos: BirdPhoto[]) => void;
  maxPhotos?: number;
  farmId: string;
  disabled?: boolean;
}

async function optimizeImage(file: File): Promise<File> {
  if (file.size <= MAX_FILE_SIZE && file.type === 'image/jpeg') {
    const needsResize = await checkNeedsResize(file);
    if (!needsResize) return file;
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      let { width, height } = img;
      
      if (width > MAX_IMAGE_DIMENSION || height > MAX_IMAGE_DIMENSION) {
        if (width > height) {
          height = Math.round((height * MAX_IMAGE_DIMENSION) / width);
          width = MAX_IMAGE_DIMENSION;
        } else {
          width = Math.round((width * MAX_IMAGE_DIMENSION) / height);
          height = MAX_IMAGE_DIMENSION;
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      
      if (!ctx) {
        reject(new Error('Could not get canvas context'));
        return;
      }

      ctx.drawImage(img, 0, 0, width, height);
      let quality = JPEG_QUALITY_START;
      
      const tryCompress = () => {
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error('Failed to compress image'));
              return;
            }
            if (blob.size > MAX_FILE_SIZE && quality > JPEG_QUALITY_MIN) {
              quality -= 0.1;
              tryCompress();
              return;
            }
            const optimizedFile = new File(
              [blob], 
              file.name.replace(/\.[^/.]+$/, '.jpg'),
              { type: 'image/jpeg' }
            );
            console.log(`Image optimized: ${(file.size / 1024 / 1024).toFixed(2)}MB → ${(optimizedFile.size / 1024 / 1024).toFixed(2)}MB (quality: ${quality.toFixed(1)})`);
            resolve(optimizedFile);
          },
          'image/jpeg',
          quality
        );
      };
      tryCompress();
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Failed to load image'));
    };
    img.src = objectUrl;
  });
}

function checkNeedsResize(file: File): Promise<boolean> {
  return new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img.width > MAX_IMAGE_DIMENSION || img.height > MAX_IMAGE_DIMENSION);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(false);
    };
    img.src = objectUrl;
  });
}

export function BirdPhotoUpload({ 
  photos, 
  onPhotosChange, 
  maxPhotos = 6, 
  farmId,
  disabled = false 
}: BirdPhotoUploadProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);
  const [positionEditorOpen, setPositionEditorOpen] = useState(false);
  const [editingPhotoId, setEditingPhotoId] = useState<string | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const { toast } = useToast();

  const uploadFile = async (file: File): Promise<string | null> => {
    const optimizedFile = await optimizeImage(file);
    const fileExt = optimizedFile.name.split('.').pop();
    const fileName = `${farmId}/${crypto.randomUUID()}.${fileExt}`;

    const { error: uploadError } = await supabase.storage
      .from('bird-profile-photos')
      .upload(fileName, optimizedFile, { cacheControl: '3600', upsert: false });

    if (uploadError) {
      console.error('Upload error:', uploadError);
      throw uploadError;
    }

    const { data: { publicUrl } } = supabase.storage
      .from('bird-profile-photos')
      .getPublicUrl(fileName);

    return publicUrl;
  };

  const handleFiles = useCallback(async (files: FileList | File[]) => {
    const fileArray = Array.from(files);
    const remainingSlots = maxPhotos - photos.length;
    
    if (fileArray.length > remainingSlots) {
      toast({
        title: "Too many photos",
        description: `You can only upload ${remainingSlots} more photo(s). Maximum is ${maxPhotos}.`,
        variant: "destructive",
      });
      return;
    }

    const validFiles = fileArray.filter(file => {
      if (!file.type.startsWith('image/')) {
        toast({
          title: "Invalid file type",
          description: `${file.name} is not an image file.`,
          variant: "destructive",
        });
        return false;
      }
      return true;
    });

    const tempPhotos: BirdPhoto[] = validFiles.map((file) => ({
      id: crypto.randomUUID(),
      url: URL.createObjectURL(file),
      isPrimary: photos.length === 0 && validFiles.indexOf(file) === 0,
      isUploading: true,
    }));

    let currentPhotos = [...photos, ...tempPhotos];
    onPhotosChange(currentPhotos);

    for (let i = 0; i < validFiles.length; i++) {
      const file = validFiles[i];
      const tempPhoto = tempPhotos[i];

      try {
        const publicUrl = await uploadFile(file);
        if (publicUrl) {
          currentPhotos = currentPhotos.map(p => 
            p.id === tempPhoto.id 
              ? { ...p, url: publicUrl, isUploading: false }
              : p
          );
          onPhotosChange(currentPhotos);
        }
      } catch (error) {
        console.error('Failed to upload:', error);
        toast({
          title: "Upload failed",
          description: `Failed to upload ${file.name}.`,
          variant: "destructive",
        });
        currentPhotos = currentPhotos.filter(p => p.id !== tempPhoto.id);
        onPhotosChange(currentPhotos);
      }
    }
  }, [photos, maxPhotos, farmId, onPhotosChange, toast]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (!disabled && e.dataTransfer.files.length > 0) {
      handleFiles(e.dataTransfer.files);
    }
  }, [disabled, handleFiles]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    if (!disabled) setIsDragging(true);
  }, [disabled]);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleFileInput = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      handleFiles(e.target.files);
      e.target.value = '';
    }
  }, [handleFiles]);

  const handleSetPrimary = useCallback((id: string) => {
    onPhotosChange(photos.map(p => ({ ...p, isPrimary: p.id === id })));
  }, [photos, onPhotosChange]);

  // Actual delete logic — called only after confirmation
  const executeDelete = useCallback(async (id: string) => {
    const photo = photos.find(p => p.id === id);
    if (!photo) return;

    const newPhotos = photos.filter(p => p.id !== id);
    if (photo.isPrimary && newPhotos.length > 0) {
      newPhotos[0].isPrimary = true;
    }
    onPhotosChange(newPhotos);

    if (photo.url.includes('bird-profile-photos')) {
      const path = photo.url.split('bird-profile-photos/')[1];
      if (path) {
        try {
          await supabase.storage.from('bird-profile-photos').remove([path]);
        } catch (e) {
          console.log('Storage delete skipped (file may not exist):', path);
        }
      }
    }

    toast({
      title: "Photo removed",
      description: "Don't forget to save your changes!",
    });
  }, [photos, onPhotosChange, toast]);

  // Request delete — shows confirmation dialog
  const handleRequestDelete = useCallback((id: string) => {
    setDeleteConfirmId(id);
  }, []);

  const handleConfirmDelete = useCallback(() => {
    if (deleteConfirmId) {
      executeDelete(deleteConfirmId);
      setDeleteConfirmId(null);
    }
  }, [deleteConfirmId, executeDelete]);

  const handleOpenLightbox = useCallback((index: number) => {
    setLightboxIndex(index);
    setLightboxOpen(true);
  }, []);

  const handleOpenPositionEditor = useCallback((photoId: string) => {
    setTimeout(() => {
      setEditingPhotoId(photoId);
      setPositionEditorOpen(true);
    }, 50);
  }, []);

  const handleSavePosition = useCallback((x: number, y: number, zoom: number) => {
    if (!editingPhotoId) return;
    onPhotosChange(photos.map(p => 
      p.id === editingPhotoId 
        ? { ...p, positionX: x, positionY: y, zoom }
        : p
    ));
    toast({
      title: "Position & zoom saved",
      description: "Don't forget to save your changes!",
    });
  }, [editingPhotoId, photos, onPhotosChange, toast]);

  const editingPhoto = editingPhotoId ? photos.find(p => p.id === editingPhotoId) : null;

  return (
    <div className="space-y-4">
      {/* Drop zone */}
      <div
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        className={cn(
          "border-2 border-dashed rounded-lg p-8 text-center transition-colors",
          isDragging ? "border-primary bg-primary/5" : "border-border",
          disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer hover:border-primary/50",
          photos.length >= maxPhotos && "opacity-50"
        )}
        onClick={() => !disabled && photos.length < maxPhotos && document.getElementById('photo-input')?.click()}
      >
        <input
          id="photo-input"
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={handleFileInput}
          disabled={disabled || photos.length >= maxPhotos}
        />
        <div className="flex flex-col items-center gap-2">
          <div className="p-3 rounded-full bg-muted">
            <ImagePlus className="h-6 w-6 text-muted-foreground" />
          </div>
          <div>
            <p className="font-medium">
              {photos.length >= maxPhotos 
                ? "Maximum photos reached" 
                : "Drop photos here or click to upload"
              }
            </p>
            <p className="text-sm text-muted-foreground">
              {photos.length} / {maxPhotos} photos • Auto-optimized
            </p>
          </div>
        </div>
      </div>

      {/* Photo grid — NO hover overlay, tap opens lightbox for all actions */}
      {photos.length > 0 && (
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-3">
          {photos.map((photo, index) => (
            <Card 
              key={photo.id} 
              className={cn(
                "relative aspect-square overflow-hidden cursor-pointer",
                photo.isPrimary && "ring-2 ring-primary"
              )}
              onClick={() => !photo.isUploading && handleOpenLightbox(index)}
            >
              <img 
                src={photo.url} 
                alt="Bird photo" 
                className="w-full h-full object-cover"
                style={{ objectPosition: `${photo.positionX ?? 50}% ${photo.positionY ?? 50}%` }}
              />
              
              {photo.isUploading && (
                <div className="absolute inset-0 bg-background/80 flex items-center justify-center">
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                </div>
              )}

              {photo.isPrimary && !photo.isUploading && (
                <div className="absolute top-1 left-1 bg-primary text-primary-foreground text-xs px-1.5 py-0.5 rounded">
                  Primary
                </div>
              )}

              {photo.isAiGenerated && (
                <div className="absolute bottom-1 left-1 bg-accent text-accent-foreground text-xs px-1.5 py-0.5 rounded">
                  AI
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      {/* Lightbox with all actions including delete */}
      <ImageLightbox
        images={photos.filter(p => !p.isUploading).map(p => ({ 
          url: p.url, 
          alt: 'Bird photo',
          id: p.id,
          isPrimary: p.isPrimary 
        }))}
        currentIndex={lightboxIndex}
        open={lightboxOpen}
        onOpenChange={setLightboxOpen}
        onNavigate={setLightboxIndex}
        onSetPrimary={handleSetPrimary}
        onEditPosition={handleOpenPositionEditor}
        onDelete={handleRequestDelete}
        showActions={true}
      />

      {/* Delete confirmation dialog */}
      <AlertDialog open={!!deleteConfirmId} onOpenChange={(open) => { if (!open) setDeleteConfirmId(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove this photo?</AlertDialogTitle>
            <AlertDialogDescription>
              This photo will be removed from the bird's profile. You'll still need to save changes for this to take effect.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Position editor dialog */}
      <ImagePositionEditor
        imageUrl={editingPhoto?.url ?? ''}
        initialX={editingPhoto?.positionX ?? 50}
        initialY={editingPhoto?.positionY ?? 50}
        initialZoom={editingPhoto?.zoom ?? 100}
        open={positionEditorOpen && !!editingPhoto}
        onOpenChange={(open) => {
          setPositionEditorOpen(open);
          if (!open) {
            setTimeout(() => setEditingPhotoId(null), 100);
          }
        }}
        onSave={handleSavePosition}
      />
    </div>
  );
}
