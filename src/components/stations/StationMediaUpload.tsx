import { useState, useRef } from 'react';
import { Camera, Video, Loader2, X, ImageIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/useAuth';

interface StationMedia {
  id: string;
  storage_url: string;
  media_type: 'photo' | 'video';
  is_primary: boolean;
}

interface StationMediaUploadProps {
  stationId: string;
  farmId: string;
  media: StationMedia[];
  onMediaChange: () => void;
  disabled?: boolean;
}

export function StationMediaUpload({
  stationId,
  farmId,
  media,
  onMediaChange,
  disabled = false,
}: StationMediaUploadProps) {
  const { toast } = useToast();
  const { user } = useAuth();
  const [uploading, setUploading] = useState(false);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);

  const primaryPhoto = media.find(m => m.media_type === 'photo' && m.is_primary);
  const photos = media.filter(m => m.media_type === 'photo');
  const videos = media.filter(m => m.media_type === 'video');

  const handleUpload = async (file: File, mediaType: 'photo' | 'video') => {
    if (!user) return;

    setUploading(true);
    try {
      // Optimize images before upload
      let fileToUpload = file;
      if (mediaType === 'photo') {
        fileToUpload = await optimizeImage(file);
      }

      const fileExt = file.name.split('.').pop();
      const filePath = `${farmId}/${stationId}/${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from('asset-photos')
        .upload(filePath, fileToUpload);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('asset-photos')
        .getPublicUrl(filePath);

      const isPrimary = mediaType === 'photo' && photos.length === 0;

      const { error: dbError } = await supabase
        .from('station_media')
        .insert({
          station_id: stationId,
          farm_id: farmId,
          media_type: mediaType,
          storage_url: publicUrl,
          is_primary: isPrimary,
          uploaded_by_user_id: user.id,
        });

      if (dbError) throw dbError;

      toast({ title: `${mediaType === 'photo' ? 'Photo' : 'Video'} uploaded` });
      onMediaChange();
    } catch (error) {
      console.error('Upload error:', error);
      toast({
        title: 'Upload failed',
        description: 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (mediaId: string, storageUrl: string) => {
    try {
      // Extract path from URL
      const urlParts = storageUrl.split('/asset-photos/');
      if (urlParts[1]) {
        await supabase.storage.from('asset-photos').remove([urlParts[1]]);
      }

      const { error } = await supabase
        .from('station_media')
        .delete()
        .eq('id', mediaId);

      if (error) throw error;

      toast({ title: 'Media removed' });
      onMediaChange();
    } catch (error) {
      console.error('Delete error:', error);
      toast({
        title: 'Failed to remove',
        variant: 'destructive',
      });
    }
  };

  const optimizeImage = async (file: File): Promise<File> => {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxSize = 1200;
        let { width, height } = img;

        if (width > maxSize || height > maxSize) {
          if (width > height) {
            height = (height * maxSize) / width;
            width = maxSize;
          } else {
            width = (width * maxSize) / height;
            height = maxSize;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, width, height);

        canvas.toBlob(
          (blob) => {
            if (blob) {
              resolve(new File([blob], file.name, { type: 'image/jpeg' }));
            } else {
              resolve(file);
            }
          },
          'image/jpeg',
          0.85
        );
      };
      img.src = URL.createObjectURL(file);
    });
  };

  return (
    <div className="space-y-4">
      {/* Primary Photo Display */}
      <div className="relative aspect-video bg-muted rounded-lg overflow-hidden">
        {primaryPhoto ? (
          <>
            <img
              src={primaryPhoto.storage_url}
              alt="Station"
              className="w-full h-full object-cover"
            />
            <Button
              variant="destructive"
              size="icon"
              className="absolute top-2 right-2 h-6 w-6"
              onClick={() => handleDelete(primaryPhoto.id, primaryPhoto.storage_url)}
              disabled={disabled}
            >
              <X className="h-3 w-3" />
            </Button>
          </>
        ) : (
          <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
            <ImageIcon className="h-8 w-8 mb-2" />
            <span className="text-sm">No photo</span>
          </div>
        )}
      </div>

      {/* Upload Buttons */}
      <div className="flex gap-2">
        <input
          ref={photoInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleUpload(file, 'photo');
            e.target.value = '';
          }}
          disabled={disabled || uploading}
        />
        <input
          ref={videoInputRef}
          type="file"
          accept="video/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleUpload(file, 'video');
            e.target.value = '';
          }}
          disabled={disabled || uploading}
        />

        <Button
          variant="outline"
          size="sm"
          onClick={() => photoInputRef.current?.click()}
          disabled={disabled || uploading}
          className="flex-1"
        >
          {uploading ? (
            <Loader2 className="h-4 w-4 animate-spin mr-2" />
          ) : (
            <Camera className="h-4 w-4 mr-2" />
          )}
          Photo
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => videoInputRef.current?.click()}
          disabled={disabled || uploading}
          className="flex-1"
        >
          {uploading ? (
            <Loader2 className="h-4 w-4 animate-spin mr-2" />
          ) : (
            <Video className="h-4 w-4 mr-2" />
          )}
          Video
        </Button>
      </div>

      {/* Photo/Video Thumbnails */}
      {(photos.length > 1 || videos.length > 0) && (
        <div className="flex gap-2 flex-wrap">
          {photos.filter(p => !p.is_primary).map((photo) => (
            <div key={photo.id} className="relative w-16 h-16 rounded overflow-hidden">
              <img
                src={photo.storage_url}
                alt=""
                className="w-full h-full object-cover"
              />
              <Button
                variant="destructive"
                size="icon"
                className="absolute top-0.5 right-0.5 h-4 w-4"
                onClick={() => handleDelete(photo.id, photo.storage_url)}
                disabled={disabled}
              >
                <X className="h-2 w-2" />
              </Button>
            </div>
          ))}
          {videos.map((video) => (
            <div key={video.id} className="relative w-16 h-16 rounded overflow-hidden bg-muted">
              <video
                src={video.storage_url}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                <Video className="h-4 w-4 text-white" />
              </div>
              <Button
                variant="destructive"
                size="icon"
                className="absolute top-0.5 right-0.5 h-4 w-4"
                onClick={() => handleDelete(video.id, video.storage_url)}
                disabled={disabled}
              >
                <X className="h-2 w-2" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
