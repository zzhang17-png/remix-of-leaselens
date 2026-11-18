import { parse } from 'chrono-node';
import { Temporal } from '@js-temporal/polyfill';
import { replySentences } from './gmail-analysis';
export type TourProposal = { date: string; startTime: string; endTime: string; source: string; needsDateConfirmation: boolean; missing: string[] };
export function inquiryChecklist(body: string): string[] {
  return [...new Set(body.split('\n').filter(line => /^\s*[•*-]\s+/.test(line) || line.includes('?')).map(line => line.replace(/^\s*[•*-]\s+/, '').trim()).filter(Boolean))];
}
export function detectTourProposal(body: string, receivedAt: string | null): TourProposal | null {
  const reference = receivedAt ? new Date(receivedAt) : null;
  for (const sentence of replySentences(body)) {
    if (!/\btour\b|\bvisit\b|\bappointment\b|\bavailable\b|\bmeet\b/i.test(sentence)) continue;
    // Relative dates are anchored to the email's Los Angeles receipt date, not today's date.
    const referenceDate = reference && Number.isFinite(reference.getTime()) ? Temporal.Instant.from(reference.toISOString()).toZonedDateTimeISO('America/Los_Angeles').toPlainDate() : null;
    const ref = referenceDate ? new Date(`${referenceDate}T12:00:00Z`) : new Date('2000-01-01T12:00:00Z');
    const results = parse(sentence, { instant: ref, timezone: 0 }, { forwardDate: true });
    if (results.length !== 1) continue; // Multiple alternatives require manual review, never pick one silently.
    const result = results[0]; if (!result) continue;
    const relative = /\b(today|tomorrow|tonight|this|next|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i.test(result.text);
    const full = result.start.isCertain('year') && result.start.isCertain('month') && result.start.isCertain('day');
    const dateAllowed = relative ? Boolean(referenceDate) : full;
    const year = result.start.get('year'), month = result.start.get('month'), day = result.start.get('day');
    const date = dateAllowed && year && month && day ? `${year}-${String(month).padStart(2,'0')}-${String(day).padStart(2,'0')}` : '';
    const time = (part: typeof result.start | undefined) => {
      if (!part?.isCertain('hour') || (!part.isCertain('meridiem') && !/\b(?:[01]\d|2[0-3]):[0-5]\d\b/.test(result.text))) return '';
      const hour = part.get('hour'), minute = part.get('minute');
      return hour !== null ? `${String(hour).padStart(2,'0')}:${String(minute ?? 0).padStart(2,'0')}` : '';
    };
    const startTime = time(result.start), endTime = time(result.end);
    if (!date && !startTime) continue;
    return { date, startTime, endTime, source: sentence, needsDateConfirmation: relative && Boolean(date), missing: [!date ? 'Full date including year' : '', !startTime ? 'Start time including AM/PM' : '', !endTime ? 'End time / duration' : '', 'Confirm America/Los_Angeles; email time zone is not assumed'].filter(Boolean) };
  }
  return null;
}