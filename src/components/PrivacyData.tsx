import { useState } from 'react';
import { ShieldCheck, Trash2 } from 'lucide-react';
import { useRenter } from './RenterProvider';
import { useWorkspace } from './ApartmentWorkspace';
import { useStore } from '@/lib/store';
import { privacyFacts } from '@/lib/privacy-facts';
import { Button } from './ui';
import { Dialog } from './Shell';
import { PrivacyQuestions } from './PrivacyQuestions';

export function PrivacyData() {
  const renter = useRenter(); const { chat } = useWorkspace(); const { hydrated } = useStore();
  const [confirm, setConfirm] = useState<'preferences' | 'chat' | null>(null);
  const [busy, setBusy] = useState(false); const [notice, setNotice] = useState(''); const [error, setError] = useState('');
  const scope = confirm === 'preferences'
    ? `Reset onboarding/Profile preferences, My Space search preferences and manual Discover filters in this browser.${renter.user ? ' Also reset the current preferences in your signed-in account profile, checking the returned record before reporting success.' : ' No account records are changed.'} Keep existing chat messages and conversation preferences, saved apartments, comparisons, costs, sunlight settings, notes and communication records.`
    : 'Delete apartment chat messages, conversation preferences and recommendation history in this browser and synchronize empty chat to other same-origin tabs. Keep Profile preferences, saved apartments, comparisons, costs, sunlight settings, notes and communication records. Another active tab can write new data afterward.';
  const remove = async () => {
    if(!confirm || busy) return; setBusy(true); setError(''); setNotice('');
    try {
      if(confirm === 'preferences') { await renter.clearPreferences(); setNotice(`Search preferences cleared in this browser${renter.user ? ' and your account profile' : ''}. Existing chat, saved apartments and cost settings were kept.`); }
      else { chat.clearHistory(); setNotice('Chat messages, conversation preferences and recommendation history cleared in this browser. Your profile and other saved records were kept.'); }
      setConfirm(null);
    } catch(e) { setError(e instanceof Error ? e.message : 'Removal could not be confirmed. Please try again.'); }
    finally { setBusy(false); }
  };
  return <section aria-label="Privacy & Data" className="space-y-5 border-b border-border pb-6">
    <h2 className="flex items-center gap-2 font-semibold"><ShieldCheck className="size-5 text-primary"/>Privacy &amp; Data</h2>
    <dl className="space-y-4 text-sm leading-relaxed">{privacyFacts.map(f => <div key={f.id} id={`privacy-${f.id}`} className="scroll-mt-24"><dt className="font-semibold">{f.title}</dt><dd className="mt-1 text-muted-foreground">{f.text}</dd></div>)}</dl>
    <div className="flex flex-wrap gap-2"><Button variant="outline" disabled={!renter.ready || !hydrated || !chat.ready || busy} onClick={() => { setConfirm('preferences'); setError(''); }}><Trash2 className="size-4"/>Clear search preferences</Button><Button variant="outline" disabled={!chat.ready || busy} onClick={() => { setConfirm('chat'); setError(''); }}><Trash2 className="size-4"/>Clear chat history</Button></div>
    {notice && <p role="status" className="text-sm text-primary">{notice}</p>}
    <PrivacyQuestions/>
    {confirm && <Dialog title={confirm === 'preferences' ? 'Clear search preferences?' : 'Clear chat history?'} onClose={() => { if(!busy) setConfirm(null); }}><div className="space-y-4"><p className="text-sm leading-relaxed">{scope}</p><p className="text-xs text-muted-foreground">This cannot be undone. It does not erase accounts, external copies, real Gmail/Calendar receipts, emails, events or saved reply summaries.</p>{error && <p role="alert" className="text-sm text-concern">{error}</p>}<div className="flex flex-wrap gap-2"><Button variant="ghost" disabled={busy} onClick={() => setConfirm(null)}>Cancel</Button><Button variant="danger" disabled={busy} onClick={() => void remove()}>{busy ? 'Clearing…' : 'Confirm deletion'}</Button></div></div></Dialog>}
  </section>;
}