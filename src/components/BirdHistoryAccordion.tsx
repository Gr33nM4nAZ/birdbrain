import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { format } from 'date-fns';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import { Building2, Users, ArrowRight, Calendar } from 'lucide-react';

interface BirdHistoryAccordionProps {
  birdId: string;
  farmId: string;
}

interface HousingHistory {
  id: string;
  move_in_date: string;
  move_out_date: string | null;
  housing: {
    name: string;
    type: string;
  };
}

interface FlockHistory {
  id: string;
  join_date: string;
  leave_date: string | null;
  flock: {
    name: string;
    purpose: string | null;
  };
}

export function BirdHistoryAccordion({ birdId, farmId }: BirdHistoryAccordionProps) {
  const [housingHistory, setHousingHistory] = useState<HousingHistory[]>([]);
  const [flockHistory, setFlockHistory] = useState<FlockHistory[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchHistory = async () => {
      setLoading(true);
      const [housingRes, flockRes] = await Promise.all([
        supabase
          .from('bird_housing_history')
          .select('id, move_in_date, move_out_date, housing:housing_id(name, type)')
          .eq('bird_id', birdId)
          .order('move_in_date', { ascending: false }),
        supabase
          .from('flock_members')
          .select('id, join_date, leave_date, flock:flock_id(name, purpose)')
          .eq('bird_id', birdId)
          .order('join_date', { ascending: false }),
      ]);

      setHousingHistory((housingRes.data as any) || []);
      setFlockHistory((flockRes.data as any) || []);
      setLoading(false);
    };

    if (birdId && farmId) {
      fetchHistory();
    }
  }, [birdId, farmId]);

  if (loading) {
    return <div className="text-sm text-muted-foreground">Loading history...</div>;
  }

  const hasHistory = housingHistory.length > 0 || flockHistory.length > 0;

  if (!hasHistory) {
    return (
      <div className="text-sm text-muted-foreground text-center py-4">
        No movement history yet. Changes to housing or flock assignments will be tracked here.
      </div>
    );
  }

  return (
    <Accordion type="single" collapsible className="w-full">
      {housingHistory.length > 0 && (
        <AccordionItem value="housing">
          <AccordionTrigger className="hover:no-underline">
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-muted-foreground" />
              <span>Housing History</span>
              <Badge variant="secondary" className="ml-2">
                {housingHistory.length}
              </Badge>
            </div>
          </AccordionTrigger>
          <AccordionContent>
            <div className="space-y-2">
              {housingHistory.map((entry, index) => (
                <div
                  key={entry.id}
                  className="flex items-center gap-3 p-3 rounded-lg bg-muted/50 text-sm"
                >
                  <Building2 className="h-4 w-4 text-muted-foreground shrink-0" />
                  <div className="flex-1">
                    <div className="font-medium">
                      {entry.housing?.name || 'Unknown Housing'}
                    </div>
                    <div className="text-muted-foreground text-xs">
                      {entry.housing?.type}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Calendar className="h-3 w-3" />
                    {format(new Date(entry.move_in_date), 'MMM d, yyyy')}
                    {entry.move_out_date ? (
                      <>
                        <ArrowRight className="h-3 w-3 mx-1" />
                        {format(new Date(entry.move_out_date), 'MMM d, yyyy')}
                      </>
                    ) : (
                      <Badge variant="default" className="ml-2 text-xs h-5">
                        Current
                      </Badge>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </AccordionContent>
        </AccordionItem>
      )}

      {flockHistory.length > 0 && (
        <AccordionItem value="flock">
          <AccordionTrigger className="hover:no-underline">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-muted-foreground" />
              <span>Flock Membership History</span>
              <Badge variant="secondary" className="ml-2">
                {flockHistory.length}
              </Badge>
            </div>
          </AccordionTrigger>
          <AccordionContent>
            <div className="space-y-2">
              {flockHistory.map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center gap-3 p-3 rounded-lg bg-muted/50 text-sm"
                >
                  <Users className="h-4 w-4 text-muted-foreground shrink-0" />
                  <div className="flex-1">
                    <div className="font-medium">
                      {entry.flock?.name || 'Unknown Flock'}
                    </div>
                    {entry.flock?.purpose && (
                      <div className="text-muted-foreground text-xs">
                        {entry.flock.purpose}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Calendar className="h-3 w-3" />
                    {format(new Date(entry.join_date), 'MMM d, yyyy')}
                    {entry.leave_date ? (
                      <>
                        <ArrowRight className="h-3 w-3 mx-1" />
                        {format(new Date(entry.leave_date), 'MMM d, yyyy')}
                      </>
                    ) : (
                      <Badge variant="default" className="ml-2 text-xs h-5">
                        Current
                      </Badge>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </AccordionContent>
        </AccordionItem>
      )}
    </Accordion>
  );
}
