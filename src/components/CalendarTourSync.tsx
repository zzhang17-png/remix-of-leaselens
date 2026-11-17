import { useEffect } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { listCalendarTours } from '@/lib/calendar-tour.functions';
import { mergeCalendarTour } from '@/lib/calendar-tour';
import { useDemoTools } from './DemoToolsProvider';
import { useRenter } from './RenterProvider';
export function CalendarTourSync() {
  const { user } = useRenter(); const { setState } = useDemoTools(); const load = useServerFn(listCalendarTours);
  useEffect(() => {
    let active = true;
    setState(s => ({ ...s, visits: s.visits.filter(v => !v.calendarOwnerId || v.calendarOwnerId === user?.id) }));
    if (user) void load().then(records => { if (active) setState(s => records.reduce(mergeCalendarTour, s)); }).catch(() => { /* Existing plans remain; creation errors are shown in the review. */ });
    return () => { active = false; };
  }, [user?.id, setState, load]);
  return null;
}