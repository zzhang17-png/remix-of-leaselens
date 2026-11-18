import { useState } from 'react';
import { ShieldCheck, Trash2 } from 'lucide-react';
import { useRenter } from './RenterProvider';
import { useWorkspace } from './ApartmentWorkspace';
import { Button } from './ui';
import { Dialog } from './Shell';
export function PrivacyData() {
  const renter = useRenter(); const { chat } = useWorkspace();
  const [confirm, setConfirm] = useState<'preferences' | 'chat' | null>(null); const [busy, setBusy] = useState(false); const [notice, setNotice] = useState(''); const [error, setError] = useState('');
  const remove = async () => {
    if (!confirm || busy) return; setBusy(true); setError(''); setNotice('');
    try {
      if (confirm === 'preferences') { await renter.clearPreferences(); setNotice(renter.user ? 'Search preferences cleared in this browser and your account profile. Existing chat, saved apartments and cost settings were kept.' : 'Search preferences cleared in this browser. Existing chat, saved apartments and cost settings were kept.'); }
      else { chat.clearHistory(); setNotice('Chat messages, conversation preferences and recommendation history cleared for this browser. Your profile, saved apartments and external copies were kept.'); }
      setConfirm(null);
    } catch (e) { setError(e instanceof Error ? e.message : 'Deletion could not be completed. No complete-deletion claim has been made.'); }
    finally { setBusy(false); }
  };
  return <section className="space-y-4 border-b border-border pb-5" aria-label="Privacy & Data">
    <h2 className="flex items-center gap-2 font-semibold"><ShieldCheck className="size-5 text-primary"/>Privacy &amp; Data</h2>
    <dl className="space-y-4 text-sm">
      <div><dt className="font-semibold">What is saved</dt><dd className="mt-1 text-muted-foreground">This browser saves search and onboarding preferences, saved apartments, comparison selections, chat messages and conversation preferences, cost and sunlight settings, personal notes, tour checklists, local mail drafts and imported listings. Reviewed reply summaries are saved here only when you confirm saving.</dd></div>
      <div><dt className="font-semibold">Your account and use</dt><dd className="mt-1 text-muted-foreground">Lovable Cloud manages sign-in information, including your email, and stores your display name and signed-in profile preferences. Preferences tailor search; saves, notes and checklists help you revisit apartments. Confirmed Gmail actions and Google Calendar tour details also have account-linked records in Lovable Cloud.</dd></div>
      <div><dt className="font-semibold">External services</dt><dd className="mt-1 text-muted-foreground">Ask Lease Lens currently responds in this browser without calling an external AI model. Choosing real reply analysis sends the reply text and sent questions through Lovable AI to OpenAI. A separate AI search endpoint exists but is not used by the current chat; if called, it sends submitted conversation and search context to OpenAI. Confirmed Gmail sends give Google the reviewed recipient, subject and body; confirmed Calendar events give Google the title, apartment, address, times, checklist and notes. Google connection checks read account identity. Listing photos load from Lovable-hosted media.</dd></div>
      <div><dt className="font-semibold">Property managers</dt><dd className="mt-1 text-muted-foreground">The current real-email action is restricted to a controlled test recipient, not a verified property manager. Calendar creation includes no attendees or notifications. The separate Gmail Companion can open an editable draft addressed to a contact you choose; sending from Gmail shares that message with its recipients. These actions do not send your full search history.</dd></div>
      <div><dt className="font-semibold">Removal and limits</dt><dd className="mt-1 text-muted-foreground">Use the controls below for preferences and chat. Saved apartments can be removed in My Space, comparison selections in Compare, and imported listings on Your real listings. Clearing these does not delete your account, Gmail or Calendar receipts, sent email, Google events, saved reply summaries or external-service copies. Service retention, training use and backup deletion have not been verified.</dd></div>
    </dl>
    <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => { setConfirm('preferences'); setError(''); }}><Trash2 className="size-4"/>Clear search preferences</Button><Button variant="outline" onClick={() => { setConfirm('chat'); setError(''); }}><Trash2 className="size-4"/>Clear chat history</Button></div>
    {notice && <p role="status" className="text-sm text-primary">{notice}</p>}{error && <p role="alert" className="text-sm text-concern">{error}</p>}
    {confirm && <Dialog title={confirm === 'preferences' ? 'Clear search preferences?' : 'Clear chat history?'} onClose={() => { if (!busy) setConfirm(null); }}><div className="space-y-4"><p className="text-sm">{confirm === 'preferences' ? `This resets onboarding/profile preferences, stored My Space search preferences and the current Discover filters in this browser.${renter.user ? ' It also clears preferences in your signed-in account profile.' : ' No backend account records are deleted.'} Existing chat messages, chat preferences, saved apartments, comparisons, cost calculations and verification notes remain.` : 'This empties Ask Lease Lens messages, conversation preferences and recommendation history in this browser, including same-origin tabs. Profile preferences, saved apartments, comparison selections, Gmail summaries and external-service records remain. Another active tab can write new chat data afterward.'}</p><p className="text-xs text-muted-foreground">This does not erase copies already held by external services.</p>{error && <p role="alert" className="text-sm text-concern">{error}</p>}<div className="flex flex-wrap gap-2"><Button variant="ghost" disabled={busy} onClick={() => setConfirm(null)}>Cancel</Button><Button variant="danger" disabled={busy} onClick={() => void remove()}>{busy ? 'Clearing…' : 'Confirm deletion'}</Button></div></div></Dialog>}
  </section>;
}