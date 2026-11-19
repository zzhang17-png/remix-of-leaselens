import { Search } from "lucide-react";
import { useEffect, useState } from "react";
import { INITIAL_PLACEHOLDER_FRAME, SEARCH_EXAMPLES, STATIC_SEARCH_PLACEHOLDER, nextPlaceholderFrame, placeholderDelay } from "@/lib/search-placeholder";
import { useWorkspace } from "./ApartmentWorkspace";
import { EssentialFilters, essentialsToText, type Essentials } from "./EssentialFilters";
import { Button, Pill } from "./ui";

export function ApartmentSearchEntry() {
  const { open, chat } = useWorkspace();
  const [draft, setDraft] = useState("");
  const [filters, setFilters] = useState<Omit<Essentials, 'location'>>({ budget: null, beds: null, pet: "any" });
  const [focused, setFocused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(true);
  const [frame, setFrame] = useState(INITIAL_PLACEHOLDER_FRAME);
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReducedMotion(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  const animate = !focused && !draft && !reducedMotion;
  useEffect(() => {
    if (!animate) return;
    const timer = window.setTimeout(() => setFrame(nextPlaceholderFrame(frame)), placeholderDelay(frame));
    return () => window.clearTimeout(timer);
  }, [animate, frame]);
  const submit = (text: string) => {
    const extra = essentialsToText({ ...filters, location: '' });
    const query = [text.trim(), extra && (text.trim() ? `Also: ${extra}.` : `Find a ${extra}.`)].filter(Boolean).join(" ");
    if (query) open(query);
  };
  return (
    <section aria-label="AI apartment search" className="space-y-3">
      <div className="flex items-center justify-center gap-2.5 pb-2 text-primary" aria-label="LeaseLens">
        <svg aria-hidden="true" viewBox="0 0 48 48" className="size-10 shrink-0" fill="none">
          <circle cx="20" cy="20" r="16" className="fill-secondary" stroke="currentColor" strokeWidth="3" />
          <path d="m32 32 11 11" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
          <path d="m10 20 10-9 10 9M13 18v12h14V18M18 30v-8h5v8" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        </svg>
        <span className="text-2xl font-semibold">LeaseLens</span>
      </div>
      <h1 className="text-2xl font-semibold">Where do you want to live?</h1>
        <form
          className="flex w-full min-w-0 items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            submit(draft);
            setDraft("");
          }}
        >
          <div className="relative min-w-0 flex-1">
            <Search aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              aria-label="Open AI apartment search"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              placeholder={animate ? (SEARCH_EXAMPLES[frame.example] ?? SEARCH_EXAMPLES[0]).slice(0, frame.length) : STATIC_SEARCH_PLACEHOLDER}
              className="h-[52px] w-full min-w-0 rounded-xl border border-input bg-card pl-11 pr-3 text-sm text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-ring"
            />
          </div>
          <Button
            type="submit"
            disabled={!chat.ready}
            title="Search apartments"
            aria-label="Search apartments"
            className="h-[52px] rounded-xl px-5"
          >
            Search
          </Button>
        </form>
      <EssentialFilters showLocation={false} value={{ ...filters, location: '' }} onChange={({ budget, beds, pet }) => setFilters({ budget, beds, pet })} trailing={<div className="pb-1"><Pill tone="sage">Demo Data</Pill></div>} />
    </section>
  );
}
