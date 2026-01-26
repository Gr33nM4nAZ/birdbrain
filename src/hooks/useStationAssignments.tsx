import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useFarm } from './useFarm';
import { toast } from './use-toast';

interface StationAssignment {
  id: string;
  station_id: string;
  farm_id: string;
  assigned_user_id: string | null;
  is_active: boolean;
  created_at: string;
}

export function useStationAssignments() {
  const { currentFarm } = useFarm();
  const queryClient = useQueryClient();

  const { data: assignments = [], isLoading } = useQuery({
    queryKey: ['station-duty-assignments', currentFarm?.id],
    queryFn: async () => {
      if (!currentFarm?.id) return [];
      
      const { data, error } = await supabase
        .from('station_duty_assignments')
        .select('*')
        .eq('farm_id', currentFarm.id);
      
      if (error) throw error;
      return data as StationAssignment[];
    },
    enabled: !!currentFarm?.id,
  });

  const upsertAssignment = useMutation({
    mutationFn: async ({ stationId, userId }: { stationId: string; userId: string | null }) => {
      if (!currentFarm?.id) throw new Error('No farm selected');

      // Check if assignment exists
      const { data: existing } = await supabase
        .from('station_duty_assignments')
        .select('id')
        .eq('station_id', stationId)
        .maybeSingle();

      if (existing) {
        // Update existing
        const { error } = await supabase
          .from('station_duty_assignments')
          .update({ assigned_user_id: userId, updated_at: new Date().toISOString() })
          .eq('id', existing.id);
        if (error) throw error;
      } else {
        // Create new
        const { error } = await supabase
          .from('station_duty_assignments')
          .insert({
            station_id: stationId,
            farm_id: currentFarm.id,
            assigned_user_id: userId,
          });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['station-duty-assignments'] });
      toast({ title: 'Assignment updated' });
    },
    onError: (error) => {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    },
  });

  const getAssignmentForStation = (stationId: string): string | null => {
    const assignment = assignments.find(a => a.station_id === stationId);
    return assignment?.assigned_user_id || null;
  };

  return {
    assignments,
    isLoading,
    upsertAssignment,
    getAssignmentForStation,
  };
}
