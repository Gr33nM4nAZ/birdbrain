import { useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { Camera, X, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

// Image optimization settings
const MAX_IMAGE_DIMENSION = 1200;
const MAX_FILE_SIZE = 2 * 1024 * 1024; // 2MB for asset photos
const JPEG_QUALITY_START = 0.85;
const JPEG_QUALITY_MIN = 0.5;

export interface AssetPhoto {
  id: string;
  url: string;
  isUploading?: boolean;
}

interface AssetPhotoUploadProps {
  assetType: 'nesting_box' | 'housing' | 'incubator' | 'brooder';
  farmId: string;
  photo: AssetPhoto | null;
  onPhotoChange: (photo: AssetPhoto | null) => void;
  disabled?: boolean;
}

async function optimizeImage(file: File): Promise<File> {
  if (file.size <= MAX_FILE_SIZE && file.type === 'image/jpeg') {
    return file;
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

export function AssetPhotoUpload({ 
  assetType,
  farmId,
  photo,
  onPhotoChange,
  disabled = false 
}: AssetPhotoUploadProps) {
  const [isDragging, setIsDragging] = useState(false);
  const { toast } = useToast();

  const uploadFile = async (file: File): Promise<string | null> => {
    const optimizedFile = await optimizeImage(file);
    const fileExt = optimizedFile.name.split('.').pop();
    const fileName = `${assetType}/${farmId}/${crypto.randomUUID()}.${fileExt}`;

    const { error: uploadError } = await supabase.storage
      .from('asset-photos')
      .upload(fileName, optimizedFile, { cacheControl: '3600', upsert: false });

    if (uploadError) {
      console.error('Upload error:', uploadError);
      throw uploadError;
    }

    const { data: { publicUrl } } = supabase.storage
      .from('asset-photos')
      .getPublicUrl(fileName);

    return publicUrl;
  };

  const handleFile = useCallback(async (file: File) => {
    if (!file.type.startsWith('image/')) {
      toast({
        title: "Invalid file type",
        description: "Please upload an image file.",
        variant: "destructive",
      });
      return;
    }

    const tempPhoto: AssetPhoto = {
      id: crypto.randomUUID(),
      url: URL.createObjectURL(file),
      isUploading: true,
    };

    onPhotoChange(tempPhoto);

    try {
      const publicUrl = await uploadFile(file);
      if (publicUrl) {
        onPhotoChange({ ...tempPhoto, url: publicUrl, isUploading: false });
      }
    } catch (error) {
      console.error('Failed to upload:', error);
      toast({
        title: "Upload failed",
        description: "Failed to upload photo.",
        variant: "destructive",
      });
      onPhotoChange(null);
    }
  }, [farmId, onPhotoChange, toast]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (!disabled && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  }, [disabled, handleFile]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    if (!disabled) setIsDragging(true);
  }, [disabled]);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleFileInput = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.[0]) {
      handleFile(e.target.files[0]);
      e.target.value = '';
    }
  }, [handleFile]);

  const handleDelete = useCallback(async () => {
    if (!photo) return;
    
    onPhotoChange(null);

    if (photo.url.includes('asset-photos')) {
      const path = photo.url.split('asset-photos/')[1];
      if (path) {
        try {
          await supabase.storage.from('asset-photos').remove([path]);
        } catch (e) {
          console.log('Storage delete skipped:', path);
        }
      }
    }
  }, [photo, onPhotoChange]);

  const inputId = `asset-photo-input-${assetType}`;

  if (photo) {
    return (
      <div className="relative w-24 h-24 rounded-lg overflow-hidden border border-border">
        <img 
          src={photo.url} 
          alt="Asset photo" 
          className="w-full h-full object-cover"
        />
        
        {photo.isUploading && (
          <div className="absolute inset-0 bg-background/80 flex items-center justify-center">
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
          </div>
        )}

        {!photo.isUploading && !disabled && (
          <Button
            size="icon"
            variant="destructive"
            className="absolute top-1 right-1 h-6 w-6"
            onClick={handleDelete}
          >
            <X className="h-3 w-3" />
          </Button>
        )}
      </div>
    );
  }

  return (
    <div
      onDrop={handleDrop}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      className={cn(
        "w-24 h-24 border-2 border-dashed rounded-lg flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer",
        isDragging ? "border-primary bg-primary/5" : "border-border",
        disabled ? "opacity-50 cursor-not-allowed" : "hover:border-primary/50"
      )}
      onClick={() => !disabled && document.getElementById(inputId)?.click()}
    >
      <input
        id={inputId}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileInput}
        disabled={disabled}
      />
      <Camera className="h-5 w-5 text-muted-foreground" />
      <span className="text-xs text-muted-foreground">Add photo</span>
    </div>
  );
}
