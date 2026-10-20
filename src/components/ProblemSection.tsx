import { useEffect, useState } from "react";
import { Button, Pill } from "@/components/ui";
import { cn } from "@/lib/utils";

type Site = {
  name: string;
  url: string;
  kind: string;
  filters: string;
  rows: { label: string; value: string; missing?: boolean }[];
  friction: string;
};

const SITES: Site[] = [
  {
    name: "Zillow",
    url: "zillow.com/rentals",
    kind: "Listing platform",
    filters: "1 bed · Max $2,500 · Pets allowed · Parking",
    rows: [
      { label: "Price shown", value: "$2,450/mo" },
      { label: "Availability", value: "Available Oct 18" },
      { label: "Fees", value: "Not shown on this platform", missing: true },
      { label: "Management", value: "“Listing agent” only", missing: true },
    ],
    friction: "Same filters, typed again",
  },
  {
    name: "Apartments.com",
    url: "apartments.com/downtown-la",
    kind: "Listing platform",
    filters: "Bedrooms: 1 · Price ≤ $2,500 · Allows pets · Has parking",
    rows: [
      { label: "Price shown", value: "Rent: $2,450 + $55/mo fees" },
      { label: "Availability", value: "Available: Oct 12, 2026" },
      { label: "Fees", value: "Listed in a separate tab" },
      { label: "Management", value: "Not listed", missing: true },
    ],
    friction: "Fees live in a second tab",
  },
  {
    name: "Juniper House",
    url: "juniperhousedtla.com",
    kind: "Property website",
    filters: "Beds: 1 · Budget $2,500 · Pet friendly · Parking +$180/mo",
    rows: [
      { label: "Price shown", value: "From $2,450*" },
      { label: "Availability", value: "“Check availability →”", missing: true },
      { label: "Fees", value: "*See lease documents" },
      { label: "Management", value: "Managed on-site" },
    ],
    friction: "No date — you have to ask",
  },
  {
    name: "Solana Court",
    url: "solanacourtapts.com",
    kind: "Property website",
    filters: "1 BR · Under $2,500 · Pets (breed limits) · Garage waitlist",
    rows: [
      { label: "Price shown", value: "$2,350 with ½ month off" },
      { label: "Availability", value: "“Call for availability”", missing: true },
      { label: "Fees", value: "Credits & fees on a PDF" },
      { label: "Management", value: "Third-party manager" },
    ],
    friction: "Different format, again",
  },
];

const STEPS = [
  { title: "One search", body: "Enter your requirements once." },
  { title: "Personalized results", body: "Ranked around what you told us matters." },
  { title: "Easier comparison", body: "Cost, light and unknowns side by side." },
  { title: "Connect with properties", body: "Reach the relevant buildings directly." },
];

export function ProblemSection() {
  const [visited, setVisited] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return;
    if (visited >= SITES.length) {
      setPlaying(false);
      return;
    }
    const t = setTimeout(() => setVisited((v) => v + 1), 850);
    return () => clearTimeout(t);
  }, [playing, visited]);

  const done = visited >= SITES.length;

  return (
    <section aria-labelledby="problem-heading" className="space-y-8">
      <div className="max-w-2xl">
        <p className="text-xs font-semibold tracking-widest text-concern uppercase">
          The problem
        </p>
        <h2 id="problem-heading" className="mt-1 text-3xl font-semibold sm:text-4xl">
          The Problem With Apartment Hunting
        </h2>
        <p className="mt-3 text-muted-foreground">
          Meet Jordan: looking for a 1-bedroom apartment in Downtown Los Angeles. Here is
          everything Jordan is after — and every website it has to be typed into.
        </p>
      </div>

      <div className="surface flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
        <div>
          <p className="font-semibold">Jordan’s search requirements</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Pill tone="sage">1 bedroom</Pill>
            <Pill tone="sage">Downtown Los Angeles</Pill>
            <Pill tone="sage">Under $2,500/mo</Pill>
            <Pill tone="sage">Pet-friendly</Pill>
            <Pill tone="sage">Parking</Pill>
          </div>
        </div>
        <div className="shrink-0">
          <Button
            size="sm"
            variant={playing ? "secondary" : "primary"}
            onClick={() => {
              setVisited(0);
              setPlaying(true);
            }}
          >
            {playing ? "Searching…" : "Play the renter’s search"}
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-live="polite">
        {SITES.map((site, i) => {
          const isVisited = visited > i;
          return (
            <div
              key={site.name}
              className={cn(
                "surface flex flex-col overflow-hidden transition-shadow",
                isVisited && "ring-2 ring-concern",
              )}
            >
              <div className="flex items-center gap-2 border-b border-border bg-muted px-3 py-2">
                <span className="flex gap-1">
                  <span className="h-2 w-2 rounded-full bg-border" />
                  <span className="h-2 w-2 rounded-full bg-border" />
                  <span className="h-2 w-2 rounded-full bg-border" />
                </span>
                <span className="min-w-0 flex-1 truncate rounded-md bg-card px-2 py-0.5 text-xs text-muted-foreground">
                  {site.url}
                </span>
              </div>
              <div className="flex flex-1 flex-col gap-3 p-4">
                <div>
                  <p className="text-sm font-semibold">{site.name}</p>
                  <p className="text-xs text-muted-foreground">{site.kind}</p>
                </div>
                <div className="rounded-lg border border-dashed border-concern/40 bg-concern/5 px-2.5 py-2">
                  <p className="text-[11px] font-semibold tracking-wide text-concern uppercase">
                    {isVisited ? "Filters re-entered ✓" : "Search filters"}
                  </p>
                  <p className="mt-1 text-xs leading-snug">{site.filters}</p>
                </div>
                <dl className="space-y-1.5 text-xs">
                  {site.rows.map((r) => (
                    <div key={r.label} className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-2">
                      <dt className="text-muted-foreground">{r.label}</dt>
                      <dd className={cn(r.missing && "font-medium text-concern")}>{r.value}</dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-auto pt-1 text-xs text-muted-foreground">{site.friction}</p>
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Pill tone="concern">{SITES.length} websites visited</Pill>
        <Pill tone="concern">The same filters, entered {visited || SITES.length} times</Pill>
        {done && !playing ? (
          <Button size="sm" variant="ghost" onClick={() => setVisited(0)}>
            Replay
          </Button>
        ) : null}
      </div>

      <div className="text-center">
        <p className="text-2xl font-semibold text-balance sm:text-3xl">
          One apartment search. Multiple platforms.{" "}
          <span className="text-concern">Repeated work.</span>
        </p>
        <p className="mx-auto mt-4 max-w-3xl rounded-xl border-l-4 border-concern bg-concern/10 px-4 py-3 text-left text-sm text-foreground sm:text-base">
          For property managers, fragmented apartment searching means competing for renter
          attention across multiple platforms and potentially losing qualified leads.
        </p>
      </div>

      <div className="text-center">
        <p className="text-2xl font-semibold sm:text-3xl">What if you only had to search once?</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="surface p-5">
          <p className="text-xs font-semibold tracking-widest text-concern uppercase">Before</p>
          <h3 className="mt-1 text-lg font-semibold">Searching the old way</h3>
          <ul className="mt-3 space-y-2.5 text-sm">
            {[
              "Re-enter the same filters on every website",
              "Availability, fees and amenities formatted differently — or missing",
              "Property management details require extra digging",
              "Saved homes, notes and comparisons scattered across accounts",
            ].map((item) => (
              <li key={item} className="flex gap-2.5">
                <span aria-hidden className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-concern" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="surface border-primary/30 bg-secondary/40 p-5">
          <p className="text-xs font-semibold tracking-widest text-primary uppercase">After</p>
          <h3 className="mt-1 text-lg font-semibold">Searching once, with Lease Lens</h3>
          <ol className="mt-3 space-y-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className="flex items-start gap-3">
                <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold tnum text-primary-foreground">
                  {i + 1}
                </span>
                <div>
                  <p className="text-sm font-semibold">
                    {s.title}
                    {i < STEPS.length - 1 ? (
                      <span aria-hidden className="ml-2 font-normal text-muted-foreground">
                        ↓
                      </span>
                    ) : null}
                  </p>
                  <p className="text-sm text-muted-foreground">{s.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>

      <div className="text-center">
        <a
          href="/#discover"
          className="inline-flex h-11 items-center justify-center rounded-xl bg-primary px-5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
        >
          See the one-search experience ↓
        </a>
      </div>
    </section>
  );
}
