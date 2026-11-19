import { useEffect, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { listCalendarTours } from '@/lib/calendar-tour.functions';
import { mergeCalendarTour } from '@/lib/calendar-tour';
import { useDemoTools } from './DemoToolsProvider';
import { useRenter } from './RenterProvider';
export function CalendarTourSync() {
  const [error, setError] = useState('');
  const { user } = useRenter(); const { setState } = useDemoTools(); const load = useServerFn(listCalendarTours);
  useEffect(() => {
    let active = true; setError('');
    setState(s => ({ ...s, visits: s.visits.filter(v => !v.calendarOwnerId || v.calendarOwnerId === user?.id) }));
    if (user) void load().then(records => { if (active) setState(s => records.reduce(mergeCalendarTour, s)); }).catch(e => { if (active) setError(e instanceof Error ? e.message : 'Google Calendar history could not load.'); });
    return () => { active = false; };
  }, [user?.id, setState, load]);
  return error ? <p role="alert" className="border-y border-border p-3 text-sm text-concern">{error} Existing local plans are not confirmation of Google Calendar events.</p> : null;
}