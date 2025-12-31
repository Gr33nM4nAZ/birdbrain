import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Sparkles, Check, Lock, Thermometer, BarChart3, Bot, Share2, ShoppingBag, Zap } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useFarm } from '@/hooks/useFarm';
import { useAuth } from '@/hooks/useAuth';
import { AppLayout } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';

const ICON_MAP: Record<string, React.ElementType> = {
  Thermometer,
  BarChart: BarChart3,
  Bot,
  Share: Share2,
  Sparkles,
  ShoppingBag,
};

export default function Features() {
  const { currentFarm } = useFarm();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const { data: modules = [], isLoading } = useQuery({
    queryKey: ['feature-modules'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('feature_modules')
        .select('*')
        .eq('is_active', true)
        .order('sort_order');
      if (error) throw error;
      return data;
    },
  });

  const { data: unlockedFeatures = [] } = useQuery({
    queryKey: ['farm-features', currentFarm?.id],
    queryFn: async () => {
      if (!currentFarm?.id) return [];
      const { data, error } = await supabase
        .from('farm_features')
        .select('module_id, unlocked_date, is_active')
        .eq('farm_id', currentFarm.id)
        .eq('is_active', true);
      if (error) throw error;
      return data;
    },
    enabled: !!currentFarm?.id,
  });

  const unlockMutation = useMutation({
    mutationFn: async (moduleId: string) => {
      const { error } = await supabase.from('farm_features').insert({
        farm_id: currentFarm!.id,
        module_id: moduleId,
        unlocked_by_user_id: user!.id,
        is_active: true,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['farm-features'] });
      toast.success('Feature unlocked!');
    },
    onError: (error) => toast.error('Failed to unlock: ' + error.message),
  });

  const isUnlocked = (moduleId: string) => {
    return unlockedFeatures.some(f => f.module_id === moduleId);
  };

  const getIcon = (iconName: string | null) => {
    if (!iconName) return Zap;
    return ICON_MAP[iconName] || Zap;
  };

  if (!currentFarm) {
    return (
      <AppLayout>
        <div className="text-muted-foreground">Please select a farm first.</div>
      </AppLayout>
    );
  }

  const unlockedCount = unlockedFeatures.length;
  const totalModules = modules.length;

  return (
    <AppLayout>
      <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-heading font-bold">Feature Store</h1>
          <p className="text-muted-foreground">Unlock premium features for {currentFarm.farm_name}</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="text-lg px-3 py-1">
            {unlockedCount} / {totalModules} Unlocked
          </Badge>
        </div>
      </div>

      {/* Progress Banner */}
      <Card className="bg-gradient-to-r from-primary/10 to-primary/5 border-primary/20">
        <CardContent className="py-6">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-primary/20 rounded-full">
              <Sparkles className="h-8 w-8 text-primary" />
            </div>
            <div className="flex-1">
              <h3 className="font-semibold text-lg">Upgrade Your Farm</h3>
              <p className="text-sm text-muted-foreground">
                Unlock advanced features to supercharge your farm management
              </p>
            </div>
            <div className="text-right">
              <div className="text-3xl font-bold text-primary">
                {Math.round((unlockedCount / Math.max(totalModules, 1)) * 100)}%
              </div>
              <p className="text-xs text-muted-foreground">Features unlocked</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Feature Cards */}
      {isLoading ? (
        <p className="text-muted-foreground">Loading features...</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {modules.map((module) => {
            const unlocked = isUnlocked(module.id);
            const IconComponent = getIcon(module.icon_name);
            
            return (
              <Card 
                key={module.id} 
                className={`relative overflow-hidden transition-all ${
                  unlocked 
                    ? 'border-green-500/50 bg-green-500/5' 
                    : 'hover:border-primary/50'
                }`}
              >
                {unlocked && (
                  <div className="absolute top-3 right-3">
                    <Badge className="bg-green-500">
                      <Check className="h-3 w-3 mr-1" />
                      Unlocked
                    </Badge>
                  </div>
                )}
                {!unlocked && module.is_premium && (
                  <div className="absolute top-3 right-3">
                    <Badge variant="secondary">
                      <Lock className="h-3 w-3 mr-1" />
                      Premium
                    </Badge>
                  </div>
                )}
                <CardHeader>
                  <div className={`p-3 rounded-lg w-fit ${
                    unlocked ? 'bg-green-500/20' : 'bg-primary/10'
                  }`}>
                    <IconComponent className={`h-6 w-6 ${
                      unlocked ? 'text-green-600' : 'text-primary'
                    }`} />
                  </div>
                  <CardTitle className="mt-4">{module.module_name}</CardTitle>
                  <CardDescription>{module.description}</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-2">
                    {module.credit_cost > 0 ? (
                      <Badge variant="outline">
                        {module.credit_cost} credits
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="bg-green-500/10 text-green-600 border-green-500/30">
                        Free
                      </Badge>
                    )}
                    {module.monthly_cost && (
                      <Badge variant="outline">
                        ${Number(module.monthly_cost).toFixed(2)}/mo
                      </Badge>
                    )}
                  </div>
                </CardContent>
                <CardFooter>
                  {unlocked ? (
                    <Button variant="outline" className="w-full" disabled>
                      <Check className="h-4 w-4 mr-2" />
                      Active
                    </Button>
                  ) : (
                    <Button 
                      className="w-full" 
                      onClick={() => unlockMutation.mutate(module.id)}
                      disabled={unlockMutation.isPending}
                    >
                      {module.credit_cost > 0 ? (
                        <>Unlock for {module.credit_cost} credits</>
                      ) : (
                        <>Enable Feature</>
                      )}
                    </Button>
                  )}
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}

      {/* Coming Soon Section */}
      <Card className="border-dashed">
        <CardHeader className="text-center">
          <CardTitle className="text-muted-foreground">More Features Coming Soon</CardTitle>
          <CardDescription>
            We're constantly adding new features to help you manage your farm better.
            Stay tuned for AI troubleshooting, marketplace integration, and more!
          </CardDescription>
        </CardHeader>
      </Card>
      </div>
    </AppLayout>
  );
}
