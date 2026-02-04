import { useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useFarm } from './useFarm';
import { useAuth } from './useAuth';
import { useToast } from './use-toast';

export type QRAssetType = 'NESTING_BOX' | 'HOUSING' | 'BIRD' | 'FLOCK' | 'INCUBATOR' | 'BROODER' | 'FEED_STATION' | 'WATER_STATION' | 'EGG_COLLECTION';

export interface QRCode {
  id: string;
  farm_id: string;
  asset_type: QRAssetType;
  asset_id: string;
  code_data: string;
  label: string | null;
  created_by_user_id: string;
  created_at: string;
}

export function useQRCodes() {
  const { currentFarm } = useFarm();
  const { user } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);

  const generateCodeData = useCallback((assetType: QRAssetType, assetId: string) => {
    // Generate a unique code that encodes the asset info
    // Format: bb-{assetType}-{assetId}-{randomSuffix}
    const suffix = Math.random().toString(36).substring(2, 8);
    return `bb-${assetType.toLowerCase()}-${assetId.substring(0, 8)}-${suffix}`;
  }, []);

  const getQRCodeUrl = useCallback((codeData: string) => {
    // Returns the URL that the QR code should point to
    return `https://birdbrain.site/scan/${codeData}`;
  }, []);

  const createQRCode = useCallback(async (
    assetType: QRAssetType,
    assetId: string,
    label?: string
  ): Promise<QRCode | null> => {
    if (!currentFarm || !user) return null;

    setLoading(true);
    const codeData = generateCodeData(assetType, assetId);

    const { data, error } = await supabase
      .from('qr_codes')
      .insert({
        farm_id: currentFarm.id,
        asset_type: assetType,
        asset_id: assetId,
        code_data: codeData,
        label: label || null,
        created_by_user_id: user.id,
      })
      .select()
      .single();

    setLoading(false);

    if (error) {
      console.error('Error creating QR code:', error);
      toast({
        title: 'Error',
        description: 'Failed to create QR code',
        variant: 'destructive',
      });
      return null;
    }

    toast({
      title: 'QR Code Created',
      description: 'You can now print this QR code for quick access',
    });

    return data as QRCode;
  }, [currentFarm, user, generateCodeData, toast]);

  const getQRCodeForAsset = useCallback(async (
    assetType: QRAssetType,
    assetId: string
  ): Promise<QRCode | null> => {
    if (!currentFarm) return null;

    const { data, error } = await supabase
      .from('qr_codes')
      .select('*')
      .eq('farm_id', currentFarm.id)
      .eq('asset_type', assetType)
      .eq('asset_id', assetId)
      .maybeSingle();

    if (error) {
      console.error('Error fetching QR code:', error);
      return null;
    }

    return data as QRCode | null;
  }, [currentFarm]);

  const getOrCreateQRCode = useCallback(async (
    assetType: QRAssetType,
    assetId: string,
    label?: string
  ): Promise<QRCode | null> => {
    const existing = await getQRCodeForAsset(assetType, assetId);
    if (existing) return existing;
    return createQRCode(assetType, assetId, label);
  }, [getQRCodeForAsset, createQRCode]);

  const deleteQRCode = useCallback(async (qrCodeId: string): Promise<boolean> => {
    const { error } = await supabase
      .from('qr_codes')
      .delete()
      .eq('id', qrCodeId);

    if (error) {
      console.error('Error deleting QR code:', error);
      toast({
        title: 'Error',
        description: 'Failed to delete QR code',
        variant: 'destructive',
      });
      return false;
    }

    toast({
      title: 'QR Code Deleted',
    });

    return true;
  }, [toast]);

  const resolveQRCode = useCallback(async (codeData: string): Promise<QRCode | null> => {
    const { data, error } = await supabase
      .from('qr_codes')
      .select('*')
      .eq('code_data', codeData)
      .maybeSingle();

    if (error) {
      console.error('Error resolving QR code:', error);
      return null;
    }

    return data as QRCode | null;
  }, []);

  return {
    loading,
    createQRCode,
    getQRCodeForAsset,
    getOrCreateQRCode,
    deleteQRCode,
    resolveQRCode,
    getQRCodeUrl,
  };
}
