import { Search } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { INITIAL_PLACEHOLDER_FRAME, SEARCH_EXAMPLES, STATIC_SEARCH_PLACEHOLDER, nextPlaceholderFrame, placeholderDelay } from '@/lib/search-placeholder';
import { Button } from './ui';

export function ApartmentSearchBar({ value, onChange, onSubmit, disabled, label, trailing }: { value: string; onChange: (value: string) => void; onSubmit: () => void; disabled?: boolean; label: string; trailing?: ReactNode }) {
  const [focused, setFocused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(true);
  const [frame, setFrame] = useState(INITIAL_PLACEHOLDER_FRAME);
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReducedMotion(media.matches);
    update(); media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  const animate = !focused && !value && !reducedMotion;
  useEffect(() => {
    if (!animate) return;
    const timer = window.setTimeout(() => setFrame(nextPlaceholderFrame(frame)), placeholderDelay(frame));
    return () => window.clearTimeout(timer);
  }, [animate, frame]);
  return <form className="flex w-full min-w-0 flex-wrap items-center gap-2" onSubmit={event => { event.preventDefault(); onSubmit(); }}>
    <div className="relative min-w-0 flex-1">
      <Search aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-muted-foreground"/>
      <input type="text" aria-label={label} value={value} onChange={event => onChange(event.target.value)} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} placeholder={animate ? (SEARCH_EXAMPLES[frame.example] ?? SEARCH_EXAMPLES[0]).slice(0, frame.length) : STATIC_SEARCH_PLACEHOLDER} className="h-[52px] w-full min-w-0 rounded-xl border border-input bg-card pl-11 pr-3 text-sm text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-ring"/>
    </div>
    <Button type="submit" disabled={disabled} aria-label="Search apartments" className="h-[52px] rounded-xl px-5">Search</Button>
    {trailing}
  </form>;
}