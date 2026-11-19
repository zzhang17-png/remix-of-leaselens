import { Mail } from "lucide-react";
import { SafeImage } from "@/components/SafeImage";
import { ReplyEvidence } from "@/components/ReplyEvidence";
import { PropertyVisits } from "@/components/DemoCalendarPanel";
import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { getUnit, units } from "@/lib/data";
import { computeCost, defaultAssumptions, money, moneyOrNA } from "@/lib/cost";
import { useStore } from "@/lib/store";
import { SunlightSim, ConcernDialog } from "@/components/SunlightSim";
import { TrueCost } from "@/components/TrueCost";
import { LayoutSection } from "@/components/LayoutSection";
import { Dialog } from "@/components/Shell";
import { Button, Field, Input, Pill, SourceTag, Textarea } from "@/components/ui";
import { cn } from "@/lib/utils";
import { useDemoTools } from "@/components/DemoToolsProvider";
import { verificationStatus } from "@/lib/mock-tools";
import { coverImageFor } from "@/lib/real-data/cover-images";
import { furnitureStatus } from '@/lib/furniture-status';

import { UNIT_SECTIONS as SECTIONS } from '@/lib/unit-sections';
import { formatTourDate, formatTourTime, sampleTourAvailability } from '@/lib/tour-booking';

type SectionKey = (typeof SECTIONS)[number]["key"];

export const Route = createFileRoute("/unit/$unitId")({
  validateSearch: (search: Record<string, unknown>): { section?: SectionKey; fromAI?: boolean; fromMap?: boolean; fromAISearch?: boolean } => {
    const s = search["section"];
    const valid = SECTIONS.some((x) => x.key === s);
    return {
      ...(valid ? { section: s as SectionKey } : {}),
      ...(search["fromAI"] === true ? { fromAI: true } : {}),
      ...(search["fromMap"] === true ? { fromMap: true } : {}),
      ...(search["fromAISearch"] === true ? { fromAISearch: true } : {}),
    };
  },
  loader: ({ params }) => {
    const unit = getUnit(params.unitId);
    if (!unit) throw notFound();
    return { unit };
  },
  head: ({ loaderData }) => {
    if (!loaderData)
      return {
        meta: [{ title: "Unit unavailable — Lease Lens" }, { name: "description", content: "This apartment is not in the Lease Lens demo catalog." }, { property: "og:title", content: "Unit unavailable — Lease Lens" }, { property: "og:description", content: "This apartment is not in the Lease Lens demo catalog." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }, { name: "robots", content: "noindex" }],
      };
    const u = loaderData.unit;
    const title = `${u.building} ${u.unit} — Lease Lens`;
    const description = `${u.beds} bed, ${u.baths} bath, ${u.sqft} sq ft in ${u.neighborhood}. Estimated sunlight and full monthly cost (demo data).`;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  component: UnitPage,
});

function UnitPage() {
  const { unit } = Route.useLoaderData();
  const { section, fromAI, fromMap, fromAISearch } = Route.useSearch();
  const demo = useDemoTools();
  const navigate = Route.useNavigate();
  const active: SectionKey = section ?? "overview";
  const { state, isSaved, toggleSave, toggleCompare, addConcern } = useStore();
  const [tourOpen, setTourOpen] = useState(false);
  const [notInterested, setNotInterested] = useState(false);
  const [concernOpen, setConcernOpen] = useState(false);

  const cost = computeCost(unit.cost, state.costAssumptions[unit.id] ?? defaultAssumptions);
  const concerns = state.concerns.filter((c) => c.unitId === unit.id && !c.resolved);

  return (
    <div className="space-y-5">
      <Link to={fromAISearch ? '/ai-search' : '/'} className="text-sm text-muted-foreground hover:underline">
        {fromAISearch ? '← Back to AI Search' : fromAI ? "← Back to AI Chat" : fromMap ? "← Back to Map" : "← Back to Discover"}
      </Link>

      <header className="unit-presentation surface overflow-hidden">
        <SafeImage
          src={unit.photo}
          alt={coverImageFor(unit.buildingId ?? "")?.alt ?? `${unit.building} unit ${unit.unit}`}
          width={1280}
          height={864}
          className="aspect-[4/3] w-full object-cover"
        />
        {coverImageFor(unit.buildingId ?? "")?.kind === "rendering" ? (
          <p className="px-4 pt-3 text-xs font-medium text-concern">
            Computer rendering, not a property photograph.
          </p>
        ) : null}
        <div className="grid gap-4 p-4 lg:grid-cols-[minmax(0,1fr)_auto]">
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold">
              {unit.building} · Unit {unit.unit}
            </h1>
            <p className="text-muted-foreground">{unit.neighborhood}</p>
            {unit.description && <p className="mt-2 text-sm text-muted-foreground">{unit.description}</p>}
            <p className="mt-2 text-sm">
              {unit.beds} bd · {unit.baths} ba · <span className="tnum">{unit.sqft}</span> sq ft ·
              floor {unit.floor} · {unit.orientation} facing
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5"><Pill tone="sage">Demo Data</Pill>
              <Pill tone="muted">{unit.availability}</Pill>
              {unit.offer ? <Pill tone="sage">{unit.offer}</Pill> : null}
              {concerns.length > 0 ? (
                <Pill tone="concern">
                  {concerns.length} open concern{concerns.length > 1 ? "s" : ""}
                </Pill>
              ) : null}
            </div>
          </div>
          <div className="unit-actions space-y-3">
            <div className="rounded-xl bg-secondary p-3 text-right">
              <p className="text-xl font-semibold tnum">{moneyOrNA(unit.cost.rent)}</p>
              <p className="text-xs text-muted-foreground">base rent</p>
              {unit.priceBasis ? <p className="mt-1 text-xs text-muted-foreground">{unit.priceBasis}</p> : null}
              {unit.officialUrl ? <a className="mt-2 inline-block text-xs font-medium underline" href={unit.officialUrl} target="_blank" rel="noopener noreferrer">View the official property website</a> : null}
              <p className="mt-1 font-medium tnum">{money(cost.monthlyTotal)}</p>
              <p className="text-xs text-muted-foreground">monthly total before concessions</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant={isSaved(unit.id) ? "secondary" : "outline"}
                size="sm"
                onClick={() => toggleSave(unit.id)}
              >
                {isSaved(unit.id) ? "Saved" : "Save"}
              </Button>
              <Button
                variant={state.compare.includes(unit.id) ? "secondary" : "outline"}
                size="sm"
                onClick={() => toggleCompare(unit.id)}
              >
                {state.compare.includes(unit.id) ? "In Compare" : "Add to Compare"}
              </Button>
              <Button size="sm" onClick={() => setTourOpen(true)}>
                Plan a Tour
              </Button>
              <Link to="/demo-mail" search={{unitId:unit.id}} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"><Mail className="size-4 shrink-0"/>Contact property with LeaseLens Mail</Link>
              <Button size="sm" variant="ghost" onClick={() => setNotInterested(true)}>
                Not Interested
              </Button>
            </div>
          </div>
        </div>
      </header>
      <section className="flex flex-wrap items-center gap-2 border-y border-border py-3" aria-label="Personal verification progress">
        <Pill tone="sage">{verificationStatus(demo.state,unit.id)}</Pill>
        <Link to="/verification" search={{unitId:unit.id}} className="text-sm text-primary">Verification checklist →</Link>
        <p className="w-full text-xs text-muted-foreground">Your progress, not independently verified property facts.</p>
      </section>

      <ReplyEvidence unitId={unit.id}/>
      <PropertyVisits unitId={unit.id}/>
      <nav className="flex gap-1 overflow-x-auto rounded-xl border border-border bg-card p-1">
        {SECTIONS.map((s) => (
          <button
            key={s.key}
            onClick={() =>
              navigate({ search: { section: s.key, ...(fromAI ? { fromAI: true } : {}), ...(fromAISearch ? { fromAISearch: true } : {}), ...(fromMap ? { fromMap: true } : {}) }, resetScroll: false })
            }
            aria-current={active === s.key}
            className={cn(
              "shrink-0 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              active === s.key
                ? "bg-secondary text-secondary-foreground"
                : "text-muted-foreground hover:bg-secondary/50",
              (s.key === "sunlight" || s.key === "cost") && active !== s.key && "text-foreground",
            )}
          >
            {s.key === "sunlight" ? "☀ " : ""}
            {s.label}
          </button>
        ))}
      </nav>

      {active === "overview" ? (
        <Overview unitId={unit.id} onConcern={() => setConcernOpen(true)} />
      ) : null}
      {active === "sunlight" ? <SunlightSim unit={unit} /> : null}
      {active === "cost" ? <TrueCost unit={unit} /> : null}
      {active === "layout" ? <LayoutSection unit={unit} /> : null}
      {active === "building" ? <BuildingSection unitId={unit.id} /> : null}
      {active === "neighborhood" ? <NeighborhoodSection unitId={unit.id} /> : null}

      {tourOpen ? <TourDialog unitId={unit.id} onClose={() => setTourOpen(false)} /> : null}
      {notInterested ? (
        <NotInterestedDialog unitId={unit.id} onClose={() => setNotInterested(false)} />
      ) : null}
      {concernOpen ? (
        <ConcernDialog
          title="Save a concern"
          onClose={() => setConcernOpen(false)}
          onSave={(text) => {
            addConcern({
              unitId: unit.id,
              topic: "general",
              text,
              resolved: false,
              sourceRef: "Overview",
            });
            setConcernOpen(false);
          }}
        />
      ) : null}
    </div>
  );
}

function Overview({ unitId, onConcern }: { unitId: string; onConcern: () => void }) {
  const unit = getUnit(unitId)!;
  const { state } = useStore();
  const cost = computeCost(unit.cost, state.costAssumptions[unitId] ?? defaultAssumptions);
  return (
    <section className="grid gap-4 lg:grid-cols-2">
      <div className="surface p-4">
        <h2 className="font-semibold">This unit</h2>
        <dl className="mt-2 space-y-2 text-sm">
          <Row label="Furniture status" value={furnitureStatus(unit)} source={furnitureStatus(unit) === 'Not Specified' ? 'Not yet verified' : 'Property-provided'} />
          <Row label="Features" value={unit.features.join(", ")} source="Property-provided" />
          <Row label="Availability" value={unit.availability} source="Property-provided" />
          <Row
            label="Pet policy"
            value={unit.petPolicy === "unknown" ? "Needs confirmation" : unit.petPolicy}
            source={unit.petPolicy === "unknown" ? "Not yet verified" : "Property-provided"}
          />
          <Row label="Parking" value={unit.parkingPolicy} source="Property-provided" />
          <Row label="Estimated sunlight" value={unit.sunlightSummary} source="Estimated" />
          <Row
            label="Noise"
            value={unit.noiseNote ?? (unit.dataSource === "official" ? "Not measured for this listing" : "Nothing reported")}
            source={unit.noiseNote ? "Resident-reported" : "Not yet verified"}
          />
          <Row
            label="Commute"
            value={
              unit.commuteMin === null
                ? "Not verified (no routing data for this listing)"
                : `about ${unit.commuteMin} min by transit to ${state.preferences.destination}`
            }
            source={unit.commuteMin === null ? "Not yet verified" : "Estimated"}
          />
        </dl>
        <Button className="mt-3" size="sm" variant="danger" onClick={onConcern}>
          Save a Concern
        </Button>
      </div>
      <div className="surface p-4">
        <h2 className="font-semibold">Cost at a glance</h2>
        <dl className="mt-2 space-y-2 text-sm">
          <Row label="Base rent" value={moneyOrNA(unit.cost.rent)} source="Property-provided" />
          <Row
            label="Monthly total before concessions"
            value={money(cost.monthlyTotal)}
            source="Estimated"
          />
          <Row
            label="Lease-average monthly"
            value={money(cost.leaseAverage, true)}
            source="Estimated"
          />
          <Row label="Move-in amount" value={money(cost.moveInTotal)} source="Property-provided" />
        </dl>
        <Link
          to="/unit/$unitId"
          params={{ unitId }}
          search={{ section: "cost" }}
          className="mt-3 inline-flex h-8 items-center rounded-lg bg-primary px-3 text-[13px] font-medium text-primary-foreground"
        >
          Open True Cost
        </Link>
      </div>
    </section>
  );
}

function Row({ label, value, source }: { label: string; value: string; source: string }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 border-b border-border pb-2 last:border-0">
      <div className="min-w-0">
        <dt className="text-xs text-muted-foreground uppercase">{label}</dt>
        <dd className="mt-0.5">{value}</dd>
      </div>
      <SourceTag source={source} />
    </div>
  );
}

function BuildingSection({ unitId }: { unitId: string }) {
  const unit = getUnit(unitId)!;
  const m = unit.management;
  return (
    <section className="grid gap-4 lg:grid-cols-2">
      <div className="surface p-4">
        <h2 className="font-semibold">Building information</h2>
        <p className="text-sm text-muted-foreground">
          Applies to the whole building, not only this unit.
        </p>
        <dl className="mt-3 space-y-2 text-sm">
          {unit.building_info.map((b) => (
            <Row key={b.label} label={b.label} value={b.value} source={b.source} />
          ))}
          <Row label="Amenities" value={unit.amenities.join(", ")} source="Property-provided" />
        </dl>
      </div>
      <div className="space-y-4">
        {m === null ? (
          <div className="surface p-4">
          <h2 className="font-semibold">Who manages this property?</h2>
          <p className="mt-2 text-sm text-muted-foreground">Management and ownership are not listed on the official page.</p>
        </div>
        ) : (<div className="surface p-4">
          <h2 className="font-semibold">Who manages this property?</h2>
          <dl className="mt-2 space-y-2 text-sm">
            <Row label="Owner" value={m.owner} source={m.source} />
            <Row label="Manager" value={m.manager} source={m.source} />
            <Row
              label="Operation"
              value={`${m.scope}${m.portfolio === "unknown" ? " · portfolio size not published" : ` · ${m.portfolio} properties`}`}
              source={m.source}
            />
          </dl>
          <p className="mt-2 text-xs text-muted-foreground">
            As of {m.date}. Portfolio size does not imply quality of management.
          </p>
        </div>)}
        <div className="surface p-4">
          <h2 className="font-semibold">Resident reviews</h2>
          <ul className="mt-3 space-y-3">
            {unit.reviews.map((r) => (
              <li key={r.id} className="rounded-xl border border-border p-3 text-sm">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
                  <p className="min-w-0 font-medium">
                    {r.author} · {r.standing}
                  </p>
                  <SourceTag source={r.source} />
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {r.date} · {r.topic}
                </p>
                <p className="mt-1">{r.text}</p>
              </li>
            ))}
          </ul>
          <Link
            to="/community"
            className="mt-3 inline-flex h-8 items-center rounded-lg border border-input px-3 text-[13px] font-medium"
          >
            Open this building's Community
          </Link>
        </div>
      </div>
    </section>
  );
}

function NeighborhoodSection({ unitId }: { unitId: string }) {
  const unit = getUnit(unitId)!;
  return (
    <section className="surface p-4">
      <h2 className="font-semibold">{unit.neighborhood}</h2>
      <p className="text-sm text-muted-foreground">
        Specific places and reports, each with a source and date. No overall safety score is given.
      </p>
      <ul className="mt-3 grid gap-3 sm:grid-cols-2">
        {unit.pois.map((p) => (
          <li key={p.id} className="rounded-xl border border-border p-3 text-sm">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
              <p className="min-w-0 font-medium">{p.name}</p>
              <SourceTag source={p.source} />
            </div>
            <p className="mt-1 text-muted-foreground">
              about {p.distanceMi} mi · {p.detail}
            </p>
            {p.status ? <p className="mt-1 text-concern">{p.status}</p> : null}
            <p className="mt-1 text-xs text-muted-foreground">as of {p.date}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function TourDialog({ unitId, onClose }: { unitId: string; onClose: () => void }) {
  const navigate = useNavigate();
  const availability = sampleTourAvailability();
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const times = availability.find(option => option.date === date)?.times ?? [];
  return (
    <Dialog title="Plan a Tour" onClose={onClose}>
      <div className="space-y-5">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold">Choose sample availability</h3>
            <Pill tone="muted">Demo times</Pill>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">Select a date and time for this apartment.</p>
        </div>
        <fieldset>
          <legend className="mb-2 text-xs font-medium uppercase text-muted-foreground">Date</legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {availability.map(option => (
              <button
                key={option.date}
                type="button"
                aria-pressed={date === option.date}
                onClick={() => { setDate(option.date); setTime(""); }}
                className={cn("min-h-14 rounded-xl border px-3 py-2 text-sm font-medium", date === option.date ? "border-primary bg-secondary text-secondary-foreground" : "border-input bg-card hover:bg-secondary/50")}
              >
                {formatTourDate(option.date)}
              </button>
            ))}
          </div>
        </fieldset>
        {date ? <fieldset>
          <legend className="mb-2 text-xs font-medium uppercase text-muted-foreground">Time</legend>
          <div className="grid grid-cols-3 gap-2">
            {times.map(option => (
              <button
                key={option}
                type="button"
                aria-pressed={time === option}
                onClick={() => setTime(option)}
                className={cn("min-h-11 rounded-xl border px-3 text-sm font-medium", time === option ? "border-primary bg-secondary text-secondary-foreground" : "border-input bg-card hover:bg-secondary/50")}
              >
                {formatTourTime(option)}
              </button>
            ))}
          </div>
        </fieldset> : null}
        <div className="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button
            disabled={!date || !time}
            onClick={() => {
              onClose();
              void navigate({ to: '/tour-assistant', search: { unitId, date, time } });
            }}
          >
            Continue to AI Tour Assistant
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

export function NotInterestedDialog({ unitId, onClose }: { unitId: string; onClose: () => void }) {
  const unit = units.find((u) => u.id === unitId)!;
  const { setStatus, toast, update, state } = useStore();
  const [message, setMessage] = useState(
    `Hi ${unit.management?.manager ?? unit.building} team,\n\nThank you for the information about ${unit.building} unit ${unit.unit}. I've decided to look at other options for now. I appreciate your time.\n\nBest regards`,
  );
  const [sent, setSent] = useState(false);

  const markOnly = () => {
    const previous = state.saved.find((s) => s.unitId === unitId)?.status;
    setStatus(unitId, "No longer interested");
    toast("Marked no longer interested. Notes kept.", () => {
      if (previous) setStatus(unitId, previous);
      else update((s) => ({ ...s, saved: s.saved.filter((x) => x.unitId !== unitId) }));
    });
    onClose();
  };

  return (
    <Dialog title="Not interested" onClose={onClose}>
      {sent ? (
        <div className="space-y-3">
          <p className="rounded-lg bg-sun/15 px-3 py-2 text-sm text-sun-foreground">
            Demo only—no message sent.
          </p>
          <Button onClick={onClose}>Close</Button>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Demo recipient: leasing@{unit.building.toLowerCase().replace(/\s+/g, "")}.example
          </p>
          <Field label="Message">
            <Textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="min-h-40"
            />
          </Field>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button variant="outline" onClick={markOnly}>
              Mark Only
            </Button>
            <Button
              onClick={() => {
                setStatus(unitId, "No longer interested");
                update((s) => ({ ...s, notInterestedSent: [...s.notInterestedSent, unitId] }));
                setSent(true);
              }}
            >
              Simulate Send
            </Button>
          </div>
        </div>
      )}
    </Dialog>
  );
}
