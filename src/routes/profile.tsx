import { createFileRoute, Link, redirect } from '@tanstack/react-router';
import { useEffect, useState, type FormEvent } from 'react';
import { UserRound, SlidersHorizontal, RotateCcw, LogOut, Users, Heart, ArrowUpRight } from 'lucide-react';
import { GoogleIntegrations } from '@/components/GoogleIntegrations';
import { PrivacyData } from '@/components/PrivacyData';
import { useRenter } from '@/components/RenterProvider';
import { PreferenceOnboarding } from '@/components/PreferenceOnboarding';
import { preferenceLabels } from '@/lib/apartment-search';
import { profileSearchSchema, profileToolSearch } from '@/lib/profile-tabs';
import { accountAvatar } from '@/lib/account-avatar';
import type { ProfileDetails } from '@/lib/profile-details';
import { Button, Field, Input, Pill, Textarea } from '@/components/ui';

export const Route = createFileRoute('/profile')({
  beforeLoad: ({ search }) => {
    if (search.tab === 'mail' || search.tab === 'calendar') throw redirect({ ...profileToolSearch(search.tab, search.unitId), replace: true });
  },
  validateSearch: (search: Record<string, unknown>) => profileSearchSchema.parse(search),
  head: () => ({
    meta: [
      { title: 'Your renter profile — Lease Lens' },
      { name: 'description', content: 'Manage your apartment preferences and guest or account profile.' },
      { property: 'og:title', content: 'Your renter profile — Lease Lens' },
      { property: 'og:description', content: 'Your apartment preferences, account and demo settings.' },
      { property: 'og:type', content: 'website' },
      { name: 'twitter:card', content: 'summary_large_image' },
    ],
  }),
  component: Profile,
});

function ProfileHeader() {
  const renter = useRenter();
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [failedPhoto, setFailedPhoto] = useState<string>();
  const [details, setDetails] = useState<ProfileDetails>({ name: '', photo: '', bio: '' });

  useEffect(() => {
    const metadata = renter.user?.user_metadata ?? {};
    setDetails({
      name: renter.user ? renter.name : '',
      photo: typeof metadata['avatar_url'] === 'string' ? metadata['avatar_url'] : '',
      bio: typeof metadata['bio'] === 'string' ? metadata['bio'] : '',
    });
  }, [renter.user, renter.name]);

  const avatar = accountAvatar(Boolean(renter.user), renter.name, renter.user?.user_metadata);
  const bio = typeof renter.user?.user_metadata?.['bio'] === 'string' ? renter.user.user_metadata['bio'].trim() : '';

  if (!renter.authReady) {
    return (
      <header className="flex items-center gap-4 py-4" role="status">
        <div className="size-16 animate-pulse rounded-full bg-secondary motion-reduce:animate-none" />
        <div><h1 className="text-2xl font-semibold">Loading account…</h1><p className="text-sm text-muted-foreground">Checking your sign-in status.</p></div>
      </header>
    );
  }

  const saveDetails = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setSaved(false);
    const success = await renter.updateProfile(details);
    setBusy(false);
    if (success) {
      setEditing(false);
      setSaved(true);
    }
  };

  return (
    <>
      <header className="py-4">
        <div className="flex flex-wrap items-center gap-4">
          <div className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-full bg-secondary text-lg font-semibold text-primary">
            {avatar.photo && failedPhoto !== avatar.photo ? (
              <img src={avatar.photo} alt="" referrerPolicy="no-referrer" onError={() => setFailedPhoto(avatar.photo)} className="size-16 object-cover" />
            ) : renter.user ? avatar.initials : <UserRound className="size-8" />}
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="break-words text-2xl font-semibold">{renter.name}</h1>
            <p className="break-words text-sm text-muted-foreground">{renter.user ? renter.user.email : 'Guest · Progress saved in this browser'}</p>
          </div>
          {renter.user ? <Button variant="outline" onClick={() => { setEditing(value => !value); setSaved(false); }}>{editing ? 'Cancel' : 'Edit profile'}</Button> : null}
        </div>
        {bio && !editing ? <p className="mt-3 text-sm text-muted-foreground">{bio}</p> : null}
        {saved ? <p role="status" className="mt-3 text-sm text-primary">Profile updated.</p> : null}
      </header>
      {editing && renter.user ? (
        <form onSubmit={saveDetails} className="space-y-4 border-y border-border py-5" aria-label="Edit profile details">
          <Field label="Display name"><Input required maxLength={80} autoComplete="name" value={details.name} onChange={event => setDetails(value => ({ ...value, name: event.target.value }))} /></Field>
          <Field label="Profile photo URL" hint="Optional HTTPS image URL. Leave blank to use your initials.">
            <Input aria-label="Profile photo URL" type="url" inputMode="url" placeholder="https://example.com/photo.jpg" value={details.photo} onChange={event => setDetails(value => ({ ...value, photo: event.target.value }))} />
          </Field>
          <Field label="Short bio" hint={`${details.bio.length}/240 characters`}>
            <Textarea aria-label="Short bio" maxLength={240} placeholder="What matters most in your next home?" value={details.bio} onChange={event => setDetails(value => ({ ...value, bio: event.target.value }))} />
          </Field>
          <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save profile'}</Button>
        </form>
      ) : null}
    </>
  );
}

function Profile() {
  const renter = useRenter();
  const [editing, setEditing] = useState(false);
  if (editing) return <div className="fixed inset-0 z-[60] overflow-y-auto bg-background"><PreferenceOnboarding onDone={() => setEditing(false)} /></div>;

  return (
    <div className="mx-auto max-w-lg space-y-7">
      <ProfileHeader />
      <section className="border-y border-border py-6">
        <div className="flex items-center justify-between"><h2 className="font-semibold">Apartment preferences</h2><Button variant="ghost" aria-label="Edit preferences" onClick={() => setEditing(true)}><SlidersHorizontal className="size-5" /></Button></div>
        <div className="mt-4 flex flex-wrap gap-2">{preferenceLabels(renter.preferences).map((label, index) => <Pill key={index} tone="sage">{label}</Pill>)}</div>
        {!preferenceLabels(renter.preferences).length && <p className="mt-2 text-sm text-muted-foreground">Your search, your priorities.</p>}
      </section>
      <Link to="/ai-search" target="_blank" rel="noopener" className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-3 text-sm font-medium text-primary-foreground hover:bg-primary/90">Ask Lease Lens<ArrowUpRight className="size-4" /></Link>
      <section className="space-y-3 border-b border-border pb-5">
        <h2 className="font-semibold">Connected tools & listings</h2>
        <GoogleIntegrations signedIn={Boolean(renter.user)} />
        <Link to="/gmail-extension" className="flex min-h-11 items-center justify-between text-sm">Gmail Companion extension<ArrowUpRight className="size-4" /></Link>
        <Link to="/real-listings" className="flex min-h-11 items-center justify-between text-sm">Your real listings<ArrowUpRight className="size-4" /></Link>
        <Link to="/demo-mail" className="flex min-h-11 items-center justify-between text-sm">Lease Lens Mail<ArrowUpRight className="size-4" /></Link>
        <Link to="/demo-calendar" className="flex min-h-11 items-center justify-between text-sm">Lease Lens Calendar<ArrowUpRight className="size-4" /></Link>
        <Link to="/verification" className="flex min-h-11 items-center justify-between text-sm">Verification Checklist<ArrowUpRight className="size-4" /></Link>
      </section>
      <PrivacyData />
      <div className="space-y-4">
        <Link to="/my-space" search={{ section: 'preferences' }} className="flex min-h-12 items-center gap-3 border-b border-border pb-4"><SlidersHorizontal className="size-5" />Preferences<ArrowUpRight className="ml-auto size-4" /></Link>
        <Link to="/my-space" search={{ section: 'tours' }} className="flex min-h-12 items-center gap-3 border-b border-border pb-4">Tours &amp; Notes<ArrowUpRight className="ml-auto size-4" /></Link>
        <Link to="/saved" className="flex min-h-12 items-center gap-3 border-b border-border pb-4"><Heart className="size-5" />Saved apartments<ArrowUpRight className="ml-auto size-4" /></Link>
        <Link to="/community" className="flex min-h-12 items-center gap-3 border-b border-border pb-4"><Users className="size-5" />Community<ArrowUpRight className="ml-auto size-4" /></Link>
        <Link to="/leasing-insights" hash="why-leaselens" className="flex min-h-12 items-center gap-3 border-b border-border pb-4">Why LeaseLens?<ArrowUpRight className="ml-auto size-4" /></Link>
        <Button variant="ghost" className="h-12 w-full justify-start px-0" onClick={renter.restart}><RotateCcw className="size-5" />Restart onboarding</Button>
        {renter.user ? <Button variant="ghost" className="h-12 w-full justify-start px-0" onClick={() => void renter.signOut()}><LogOut className="size-5" />Sign Out</Button> : <Link to="/auth" search={{ mode: 'login' }} className="block rounded-lg bg-primary px-4 py-3 text-center font-medium text-primary-foreground">Log In or Sign Up</Link>}
      </div>
      {renter.notice && <p role="status" className="text-sm text-concern">{renter.notice}</p>}
      <p className="text-xs text-muted-foreground">Fictional listings · Generated demo interiors · No live apartment or voice integrations.</p>
    </div>
  );
}
