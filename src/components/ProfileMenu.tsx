import { Link, useLocation } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { ChevronDown, UserRound } from 'lucide-react';
import { Button } from './ui';
import { cn } from '@/lib/utils';

export function ProfileMenu({ mobile = false }: { mobile?: boolean }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const { pathname } = useLocation();
  const active = ['/profile', '/demo-mail', '/demo-calendar', '/my-space'].includes(pathname);
  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => { if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false); };
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') { setOpen(false); root.current?.querySelector<HTMLButtonElement>('button')?.focus(); } };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape); };
  }, [open]);
  return <div ref={root} className="relative" onPointerEnter={event => { if (event.pointerType === 'mouse') setOpen(true); }} onPointerLeave={event => { if (event.pointerType === 'mouse') setOpen(false); }} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}>
    <Button variant="ghost" aria-expanded={open} aria-controls={mobile ? 'mobile-profile-menu' : 'desktop-profile-menu'} onClick={() => setOpen(value => !value)} onKeyDown={event => { if (event.key === 'ArrowDown') { event.preventDefault(); setOpen(true); requestAnimationFrame(() => root.current?.querySelector<HTMLAnchorElement>('a')?.focus()); } }} className={cn('rounded-lg font-medium text-muted-foreground', mobile ? 'min-h-14 w-full flex-col gap-0.5 py-2 text-[11px]' : 'min-h-10 px-3 py-2 text-sm', active && 'bg-secondary text-secondary-foreground')}>
      {mobile && <UserRound className="size-5"/>}Profile{!mobile && <ChevronDown className="size-3"/>}
    </Button>
    {open && <nav id={mobile ? 'mobile-profile-menu' : 'desktop-profile-menu'} aria-label="Profile menu" className={cn('absolute right-0 z-40 grid w-44 gap-1 rounded-lg border border-border bg-card p-2 shadow-[var(--shadow-float)]', mobile ? 'bottom-full' : 'top-full')}>
      <Link to="/profile" onClick={() => setOpen(false)} className="rounded-lg px-3 py-2 text-sm hover:bg-secondary focus-visible:bg-secondary">My Profile</Link>
      <Link to="/demo-mail" onClick={() => setOpen(false)} className="rounded-lg px-3 py-2 text-sm hover:bg-secondary focus-visible:bg-secondary">Mail</Link>
      <Link to="/demo-calendar" onClick={() => setOpen(false)} className="rounded-lg px-3 py-2 text-sm hover:bg-secondary focus-visible:bg-secondary">Calendar</Link>
      <Link to="/my-space" search={{ section: 'preferences' }} onClick={() => setOpen(false)} className="rounded-lg px-3 py-2 text-sm hover:bg-secondary focus-visible:bg-secondary">Preferences</Link>
      <Link to="/my-space" search={{ section: 'tours' }} onClick={() => setOpen(false)} className="rounded-lg px-3 py-2 text-sm hover:bg-secondary focus-visible:bg-secondary">Tours & Notes</Link>
    </nav>}
  </div>;
}