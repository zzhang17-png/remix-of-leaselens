import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import * as AlertDialog from '@radix-ui/react-alert-dialog';
import { ShieldCheck, Trash2, LoaderCircle } from 'lucide-react';
import { Button } from './ui';
import { useRenter } from './RenterProvider';
import { useWorkspace } from './ApartmentWorkspace';

type Action = 'preferences' | 'chat';

export function PrivacyDataSection() {
  const renter = useRenter();
  const { chat } = useWorkspace();
  const [action, setAction] = useState<Action | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const account = Boolean(renter.user);
  const preferencesScope = `Clears Profile preferences${account ? ' in this browser and your account’s current preference record' : ' in this browser'}, current AI search preferences, and Discover filters. Keeps your account, name, saved apartments, comparisons, cost settings, and notes. Old chat messages and their saved search snapshots remain; clear chat history separately to remove them.`;
  const chatScope = 'Deletes this browser’s saved chat messages, replies, attached results, and recommendation history across open Lease Lens tabs. Keeps current search preferences, your profile, saved apartments, comparisons, and cost settings. Does not delete records or copies held by external services.';
  const confirm = async () => {
    if (!action || busy) return;
    setBusy(true); setError(''); setMessage('');
    try {
      if (action === 'chat') {
        chat.clearHistory();
        setMessage('Chat history cleared in this browser. Your current search preferences and saved apartments were kept.');
      } else {
        await renter.clearPreferences();
        try { chat.clearSearchPreferences(); }
        catch { throw new Error('Profile preferences were cleared, but saved AI preferences could not be cleared. Try again.'); }
        setMessage(`Search preferences cleared${account ? ' in this browser and your account’s current preference record' : ' in this browser'}. Chat history, saved apartments, and cost settings were kept.`);
      }
      setAction(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Removal could not be confirmed. Try again.');
    } finally { setBusy(false); }
  };

  return <section aria-labelledby="privacy-data-title" className="space-y-5 border-y border-border py-6">
    <h2 id="privacy-data-title" className="flex items-center gap-2 font-semibold"><ShieldCheck className="size-5 text-primary"/>Privacy &amp; Data</h2>
    <div className="space-y-4 text-sm leading-relaxed text-muted-foreground">
      <div><h3 className="font-medium text-foreground">What is saved</h3><p>Search preferences, saved apartments, comparisons, chat messages and replies are saved in this browser. Chat results can also include preference, cost and sunlight snapshots. Notes, cost settings, simulated Mail and visit plans are saved separately.</p><p className="mt-2">Signed-in profiles also save your account ID, display name and Profile preferences in Lovable Cloud. Account sign-in information is handled by Lovable Cloud. Browser records are shared across this site’s tabs, not separated by account, and have no scheduled expiry.</p></div>
      <div><h3 className="font-medium text-foreground">How it is used</h3><p>Preferences filter and rank homes. Chat history keeps follow-up context; saved apartments and comparisons keep your shortlist. Profile preferences can be restored when you sign in.</p></div>
      <div><h3 className="font-medium text-foreground">Services &amp; property contact</h3><ul className="mt-1 list-disc space-y-2 pl-5">
        <li><span className="font-medium text-foreground">Lovable Cloud:</span> receives account information and signed-in Profile preferences for account access and preference syncing.</li>
        <li><span className="font-medium text-foreground">Current chat:</span> responses run in your browser. The chat does not call the external AI endpoint. A separate unused endpoint can send submitted messages and search context through Lovable AI Gateway to OpenAI if invoked.</li>
        <li><span className="font-medium text-foreground">Google:</span> receives font requests. Opening a Gmail draft sends its recipient, subject and body to Gmail for review; it does not send the email automatically.</li>
        <li><span className="font-medium text-foreground">Diagnostics:</span> when Lovable reporting is available, app errors, stack traces and page paths can be reported.</li>
      </ul><p className="mt-3">The current app’s Mail, tours and verification actions are local simulations, not property-manager deliveries or bookings. Property contact through Gmail requires you to review and send the message yourself.</p></div>
    </div>
    <div className="space-y-4 border-t border-border pt-4">
      <h3 className="text-sm font-medium">Remove saved information</h3>
      <div><Button variant="outline" className="h-auto min-h-10 whitespace-normal text-left" disabled={!renter.ready || !chat.ready || busy} onClick={() => { setError(''); setAction('preferences'); }}><Trash2 className="size-4 shrink-0"/>Clear search preferences</Button><p className="mt-2 text-xs leading-relaxed text-muted-foreground">{preferencesScope}</p></div>
      <div><Button variant="outline" className="h-auto min-h-10 whitespace-normal text-left" disabled={!chat.ready || busy} onClick={() => { setError(''); setAction('chat'); }}><Trash2 className="size-4 shrink-0"/>Clear chat history</Button><p className="mt-2 text-xs leading-relaxed text-muted-foreground">{chatScope}</p></div>
      <p className="text-xs leading-relaxed text-muted-foreground">Remove homes in <Link to="/saved" className="font-medium text-primary underline">Saved</Link> or selections in <Link to="/compare" className="font-medium text-primary underline">Compare</Link>. Other browser records can be removed through your browser’s site-data settings; close other Lease Lens tabs first. This does not delete Cloud records or external-service copies. Signing out does not erase browser data. Separate My Space preferences are not cleared by these buttons.</p>
      <p className="text-xs leading-relaxed text-muted-foreground">Account/name deletion and deletion of service backups, logs or external copies are not available here.</p>
      {message && <p role="status" className="text-sm text-primary">{message}</p>}
    </div>
    <AlertDialog.Root open={action !== null} onOpenChange={open => { if (!open && !busy) setAction(null); }}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-[70] bg-foreground/40"/>
        <AlertDialog.Content className="fixed left-1/2 top-1/2 z-[71] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 space-y-4 rounded-lg border border-border bg-card p-6 shadow-card">
          <AlertDialog.Title className="text-lg font-semibold">{action === 'chat' ? 'Clear chat history?' : 'Clear search preferences?'}</AlertDialog.Title>
          <AlertDialog.Description className="text-sm leading-relaxed text-muted-foreground">{action === 'chat' ? chatScope : preferencesScope} This cannot be undone.</AlertDialog.Description>
          {error && <p role="alert" className="text-sm text-concern">{error}</p>}
          <div className="flex flex-wrap justify-end gap-2"><AlertDialog.Cancel asChild><Button variant="outline" disabled={busy}>Cancel</Button></AlertDialog.Cancel><Button variant="danger" disabled={busy} onClick={() => void confirm()}>{busy ? <LoaderCircle className="size-4 animate-spin"/> : <Trash2 className="size-4"/>}{busy ? 'Clearing…' : 'Confirm clear'}</Button></div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  </section>;
}