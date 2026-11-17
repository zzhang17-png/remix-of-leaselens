import { createFileRoute, Link } from '@tanstack/react-router';
import { useState } from 'react';
import { Download, Mail, ExternalLink, ShieldCheck } from 'lucide-react';
import { Button, Field, Input, Textarea } from '@/components/ui';
import { gmailComposeUrl } from '@/lib/real-listings';

export const Route = createFileRoute('/gmail-extension')({
  head: () => ({ meta: [
    { title: 'Gmail Companion extension — Lease Lens' },
    { name: 'description', content: 'Download the Lease Lens Chrome extension and prepare apartment inquiries in Gmail. Review and send each email yourself.' },
    { property: 'og:title', content: 'Lease Lens Gmail Companion' },
    { property: 'og:description', content: 'A private, review-first Gmail companion for apartment inquiries.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' },
  ] }), component: GmailExtension,
});

function GmailExtension() {
  const [to, setTo] = useState('');
  const [subject, setSubject] = useState('Apartment inquiry');
  const [body, setBody] = useState('Hello,\n\nCould you confirm current availability, total monthly fees, lease terms, pet policy and parking options?\n\nThank you!');
  const [notice, setNotice] = useState('');
  const [downloading, setDownloading] = useState(false);
  async function download() {
    setDownloading(true); setNotice('');
    try {
      const response = await fetch('/lease-lens-gmail-extension.zip');
      if (!response.ok) throw new Error('The extension download is unavailable. Please try again.');
      const url = URL.createObjectURL(await response.blob());
      const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'lease-lens-gmail-extension.zip';
      anchor.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) { setNotice(error instanceof Error ? error.message : 'Download failed.'); }
    finally { setDownloading(false); }
  }
  return <div className="mx-auto max-w-5xl space-y-8">
    <header className="space-y-3 border-b border-border pb-6"><Mail className="size-9 text-primary" /><h1 className="text-3xl font-semibold">Gmail Companion</h1><p className="text-muted-foreground">Apartment inquiries, ready for your review.</p><Button disabled={downloading} onClick={() => void download()}><Download className="size-4" />{downloading ? 'Downloading…' : 'Download Chrome extension'}</Button></header>
    <div className="grid gap-8 lg:grid-cols-2">
      <section className="space-y-5"><h2 className="text-xl font-semibold">Install in Chrome</h2><ol className="list-decimal space-y-4 pl-5 text-sm"><li>Unzip the downloaded file.</li><li>Open <code className="break-all">chrome://extensions</code>.</li><li>Enable <strong>Developer mode</strong> in the top-right.</li><li>Click <strong>Load unpacked</strong> and select the unzipped folder.</li></ol><p className="text-sm text-muted-foreground">Also works in Edge, Brave, Arc and Opera. One-click installation requires Chrome Web Store publication.</p><div className="flex items-start gap-3 border-y border-border py-5"><ShieldCheck className="size-5 shrink-0 text-primary" /><p className="text-sm">No inbox access or Google password sharing. The extension uses the current page title and URL to prepare a message. You choose the recipient and send it yourself in Gmail.</p></div><Link to="/real-listings" className="inline-flex items-center gap-2 text-sm font-medium text-primary">Your real listings<ExternalLink className="size-4" /></Link><p className="text-xs text-muted-foreground">Lease Lens Mail remains a separate simulation. Gmail messages are not imported into its demo inbox.</p></section>
      <section><h2 className="mb-5 text-xl font-semibold">Draft an inquiry</h2><form className="space-y-4" onSubmit={event => { event.preventDefault(); setNotice(''); try { const target = window.open(gmailComposeUrl(to.trim(), subject, body), '_blank', 'noopener,noreferrer'); void target; setNotice('Gmail requested. Review and send there; delivery is not confirmed.'); } catch (error) { setNotice(error instanceof Error ? error.message : 'Could not open Gmail.'); } }}><Field label="Recipient"><Input type="email" required value={to} onChange={event => setTo(event.target.value)} placeholder="Leasing agent’s email" /></Field><Field label="Subject"><Input required maxLength={300} value={subject} onChange={event => setSubject(event.target.value)} /></Field><Field label="Message"><Textarea required rows={8} maxLength={10000} value={body} onChange={event => setBody(event.target.value)} /></Field><Button type="submit"><ExternalLink className="size-4" />Open draft in Gmail</Button><p className="text-xs text-muted-foreground">Nothing is sent automatically. Sign in to Gmail if prompted.</p></form></section>
    </div>{notice && <p role="status" className="break-words text-sm text-primary">{notice}</p>}
  </div>;
}