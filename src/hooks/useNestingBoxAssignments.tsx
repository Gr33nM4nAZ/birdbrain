import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useFarm } from './useFarm';
import { toast } from './use-toast';

interface NestingBoxAssignment {
  id: string;
  nesting_box_id: string;
  farm_id: string;
  assigned_user_id: string | null;
  is_active: boolean;
  created_at: string;
}

export function useNestingBoxAssignments() {
  const { currentFarm } = useFarm();
  const queryClient = useQueryClient();

  const { data: assignments = [], isLoading } = useQuery({
    queryKey: ['nesting-box-duty-assignments', currentFarm?.id],
    queryFn: async () => {
      if (!currentFarm?.id) return [];

      const { data, error } = await supabase
        .from('nesting_box_duty_assignments' as any)
        .select('*')
        .eq('farm_id', currentFarm.id);

      if (error) throw error;
      return (data || []) as unknown as NestingBoxAssignment[];
    },
    enabled: !!currentFarm?.id,
  });

  const upsertAssignment = useMutation({
    mutationFn: async ({ nestingBoxId, userId }: { nestingBoxId: string; userId: string | null }) => {
      if (!currentFarm?.id) throw new Error('No farm selected');

      // Check if assignment exists
      const { data: existing } = await supabase
        .from('nesting_box_duty_assignments' as any)
        .select('id')
        .eq('nesting_box_id', nestingBoxId)
        .maybeSingle();

      if (existing) {
        const { error } = await supabase
          .from('nesting_box_duty_assignments' as any)
          .update({ assigned_user_id: userId, updated_at: new Date().toISOString() })
          .eq('id', (existing as any).id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('nesting_box_duty_assignments' as any)
          .insert({
            nesting_box_id: nestingBoxId,
            farm_id: currentFarm.id,
            assigned_user_id: userId,
          });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['nesting-box-duty-assignments'] });
      toast({ title: 'Assignment updated' });
    },
    onError: (error: any) => {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    },
  });

  const getAssignmentForBox = (nestingBoxId: string): string | null => {
    const assignment = assignments.find(a => a.nesting_box_id === nestingBoxId);
    return assignment?.assigned_user_id || null;
  };

  return {
    assignments,
    isLoading,
    upsertAssignment,
    getAssignmentForBox,
  };
}
