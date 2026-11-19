import { useEffect, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { Link } from '@tanstack/react-router';
import { RefreshCw, Mail, CalendarDays } from 'lucide-react';
import { Button, Pill } from '@/components/ui';
import { getGoogleIntegrationStatus } from '@/lib/google-integrations.functions';
import type { GoogleIntegrationsStatus } from '@/lib/google-integration-status';

export function GoogleIntegrations({ signedIn }: { signedIn: boolean }) {
  const check = useServerFn(getGoogleIntegrationStatus);
  const [status, setStatus] = useState<GoogleIntegrationsStatus | null>(null);
  const [lastSuccess, setLastSuccess] = useState<Partial<Record<'gmail' | 'calendar', string>>>({});
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  async function refresh() {
    setPending(true); setError(''); setStatus(null);
    try {
      const result = await check();
      setStatus(result);
      setLastSuccess(previous => ({ ...previous,
        ...(result.gmail.checkedAt ? { gmail: result.gmail.checkedAt } : {}),
        ...(result.calendar.checkedAt ? { calendar: result.calendar.checkedAt } : {}),
      }));
    } catch {
      setError('The signed-in connection check failed. Sign in again or retry the check.');
    } finally { setPending(false); }
  }
  useEffect(() => {
    if (signedIn) void refresh();
    else { setStatus(null); setLastSuccess({}); setError(''); }
  }, [signedIn]);

  return <section className="space-y-4 border-b border-border pb-5" aria-label="Google Integrations">
    <div className="flex items-center justify-between gap-3">
      <h2 className="font-semibold">Google Integrations</h2>
      {signedIn && <Button variant="ghost" size="sm" aria-label="Check Google connections" title="Check Google connections" disabled={pending} onClick={() => void refresh()}><RefreshCw className={`size-4 ${pending ? 'motion-safe:animate-spin' : ''}`} /></Button>}
    </div>
    {!signedIn ? <p className="text-sm text-muted-foreground"><Link to="/auth" search={{ mode: 'login' }} className="text-primary underline">Sign in</Link> to verify the connected demo account.</p> : <div className="space-y-4" aria-live="polite">
      {(['gmail', 'calendar'] as const).map(service => {
        const value = status?.[service];
        const Icon = service === 'gmail' ? Mail : CalendarDays;
        return <div key={service} className="space-y-1 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2"><span className="flex items-center gap-2 font-medium"><Icon className="size-4" />{service === 'gmail' ? 'Gmail' : 'Google Calendar'}</span><Pill tone={value?.connected ? 'sage' : value || error ? 'concern' : 'muted'}>{pending ? 'Checking…' : value?.connected ? 'Connected' : value || error ? 'Unavailable' : 'Not checked'}</Pill></div>
          <p className="text-xs text-muted-foreground">Connected demo account</p>
          {value?.email && <p className="break-all">{value.email}</p>}
          <p className="text-xs text-muted-foreground">Last successful action: {lastSuccess[service] ? `Connection verified · ${new Date(lastSuccess[service]).toLocaleString()}` : 'No successful check this visit'}</p>
          {value?.error && <p role="alert" className="break-words text-xs text-concern">{value.error}</p>}
        </div>;
      })}
      {error && <p role="alert" className="text-sm text-concern">{error}</p>}
    </div>}
  </section>;
}