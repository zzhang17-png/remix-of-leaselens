import { useDemoTools } from "@/components/DemoToolsProvider";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { AMENITY_OPTIONS, PRIORITY_OPTIONS, getUnit, units } from "@/lib/data";
import { computeCost, defaultAssumptions, money } from "@/lib/cost";
import { useStore } from "@/lib/store";
import { Button, Empty, Field, Input, Pill, Select, Textarea, Toggle } from "@/components/ui";
import { Dialog } from "@/components/Shell";
import { NotInterestedDialog } from "./unit.$unitId";
import type { ChecklistStatus, SavedStatus } from "@/lib/types";
import { safeCalendarUrl } from '@/lib/calendar-tour';

export const Route = createFileRoute("/my-space")({
  head: () => ({
    meta: [
      { title: "My Space — Lease Lens" },
      {
        name: "description",
        content:
          "Your saved units, tour notes, checklists, concerns and search preferences in the Lease Lens demo.",
      },
      { property: "og:title", content: "My Space — Lease Lens" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      {
        property: "og:description",
        content:
          "Saved apartments, tour checklists and preferences, kept privately on your device.",
      },
    ],
  }),
  component: MySpace,
});

const TABS = ["Saved", "Tours & Notes", "Preferences"] as const;

function MySpace() {
  const [tab, setTab] = useState<(typeof TABS)[number]>("Saved");
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">My Space</h1>
      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <Button
            key={t}
            size="sm"
            variant={tab === t ? "secondary" : "outline"}
            onClick={() => setTab(t)}
          >
            {t}
          </Button>
        ))}
      </div>
      {tab === "Saved" ? <SavedTab /> : null}
      {tab === "Tours & Notes" ? <ToursTab /> : null}
      {tab === "Preferences" ? <PreferencesTab /> : null}
    </div>
  );
}

const STATUSES: SavedStatus[] = ["Considering", "Tour planned", "Toured", "No longer interested"];

function SavedTab() {
  const { state, setStatus, removeSaved, toggleCompare, updateConcern } = useStore();
  const [notInterested, setNotInterested] = useState<string | null>(null);

  if (state.saved.length === 0)
    return (
      <Empty
        title="Nothing saved yet"
        body="Save a unit from Discover and it appears here with its costs, light summary and open questions."
        action={
          <Link
            to="/"
            className="mt-2 inline-flex h-9 items-center rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground"
          >
            Browse units
          </Link>
        }
      />
    );

  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        {state.saved.map((s) => {
          const unit = getUnit(s.unitId);
          if (!unit) return null;
          const cost = computeCost(unit.cost, state.costAssumptions[unit.id] ?? defaultAssumptions);
          const concerns = state.concerns.filter((c) => c.unitId === unit.id && !c.resolved);
          const unanswered = state.tours
            .filter((t) => t.unitId === unit.id)
            .flatMap((t) => t.checklist)
            .filter((c) => c.status !== "Confirmed").length;
          return (
            <div key={s.unitId} className="surface p-4 text-sm">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                <div className="min-w-0">
                  <Link
                    to="/unit/$unitId"
                    params={{ unitId: unit.id }}
                    className="font-semibold hover:underline"
                  >
                    {unit.building} {unit.unit}
                  </Link>
                  <p className="text-muted-foreground">
                    {unit.neighborhood} · saved {s.savedAt}
                  </p>
                </div>
                <Select
                  value={s.status}
                  onChange={(e) => setStatus(unit.id, e.target.value as SavedStatus)}
                  className="w-44"
                  aria-label="Status"
                >
                  {STATUSES.map((st) => (
                    <option key={st}>{st}</option>
                  ))}
                </Select>
              </div>
              <p className="mt-2 tnum">
                {money(cost.monthlyTotal)} monthly total · {money(cost.leaseAverage, true)} lease
                average
              </p>
              <p className="text-muted-foreground">☀ {unit.sunlightSummary}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <Pill tone={concerns.length ? "concern" : "muted"}>{concerns.length} concerns</Pill>
                <Pill tone={unanswered ? "concern" : "muted"}>{unanswered} unanswered</Pill>
                {state.compare.includes(unit.id) ? <Pill tone="sage">In Compare</Pill> : null}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={() => toggleCompare(unit.id)}>
                  {state.compare.includes(unit.id) ? "Remove from Compare" : "Add to Compare"}
                </Button>
                <Link
                  to="/unit/$unitId"
                  params={{ unitId: unit.id }}
                  search={{ section: "overview" }}
                  className="inline-flex h-8 items-center rounded-lg border border-input px-3 text-[13px] font-medium"
                >
                  Open to plan tour
                </Link>
                <Button size="sm" variant="ghost" onClick={() => setNotInterested(unit.id)}>
                  Not Interested
                </Button>
                <Button size="sm" variant="danger" onClick={() => removeSaved(unit.id)}>
                  Remove
                </Button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="surface p-4">
        <h2 className="font-semibold">Concerns</h2>
        {state.concerns.length === 0 ? (
          <p className="mt-1 text-sm text-muted-foreground">
            Nothing recorded. Use “Save a Concern” on a unit page or a tour checklist.
          </p>
        ) : (
          <ul className="mt-3 space-y-3">
            {state.concerns.map((c) => {
              const unit = getUnit(c.unitId);
              return (
                <li key={c.id} className="rounded-xl border border-border p-3 text-sm">
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
                    <p className="min-w-0 font-medium">
                      {unit?.building} {unit?.unit} · {c.topic}
                    </p>
                    <Pill tone={c.resolved ? "sage" : "concern"}>
                      {c.resolved ? "Resolved" : "Open"}
                    </Pill>
                  </div>
                  <p className="mt-1">{c.text}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {c.date}
                    {c.sourceRef ? ` · from ${c.sourceRef}` : ""}
                  </p>
                  <Textarea
                    className="mt-2"
                    placeholder="Answer or what you found out"
                    value={c.answer ?? ""}
                    onChange={(e) => updateConcern(c.id, { answer: e.target.value })}
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    className="mt-2"
                    onClick={() => updateConcern(c.id, { resolved: !c.resolved })}
                  >
                    Mark {c.resolved ? "open" : "resolved"}
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {notInterested ? (
        <NotInterestedDialog unitId={notInterested} onClose={() => setNotInterested(null)} />
      ) : null}
    </div>
  );
}

const CHECK_STATUSES: ChecklistStatus[] = ["To check", "Confirmed", "Concern", "Still unanswered"];

function ToursTab() {
  const demo = useDemoTools();
  const { state, updateTour, updateChecklistItem, addChecklistItem, addConcern, planTour } =
    useStore();
  const [sharing, setSharing] = useState<string | null>(null);
  const [applying, setApplying] = useState<string | null>(null);
  const [newQ, setNewQ] = useState("");
  const [newUnit, setNewUnit] = useState(units[0]!.id);
  const [date, setDate] = useState("");

  return (
    <div className="space-y-4">
      <div className="surface flex flex-wrap items-end gap-3 p-4">
        <Field label="Plan a tour">
          <Select value={newUnit} onChange={(e) => setNewUnit(e.target.value)} className="w-56">
            {units.map((u) => (
              <option key={u.id} value={u.id}>
                {u.building} {u.unit}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Date">
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Button
          size="sm"
          disabled={!date}
          onClick={() => {
            demo.openAction('visit', newUnit, undefined, { id: crypto.randomUUID(), unitId: newUnit, date, time: '11:00', endTime: '', notes: '', status: 'Planned', title: 'Apartment Tour', type: 'Personal Apartment Tour', rating: null, checklist: [] });
            setDate("");
          }}
        >
          Add tour
        </Button>
        <p className="w-full text-xs text-muted-foreground">
          Planning a tour here does not book anything with a property.
        </p>
      </div>

      {state.tours.length === 0 ? (
        <Empty
          title="No tours yet"
          body="Plan a tour to get a checklist built from whatever this listing hasn't confirmed."
        />
      ) : null}

      {state.tours.map((t) => {
        const unit = getUnit(t.unitId);
        if (!unit) return null;
        return (
          <div key={t.id} className="surface p-4 text-sm">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
              <div className="min-w-0">
                <p className="font-semibold">
                  {unit.building} {unit.unit}
                </p>
                <p className="text-muted-foreground">
                  {t.date || "Date not chosen"} · {t.time || "Time not chosen"} · {demo.state.visits.find(v=>v.id===t.id)?.status??(t.completed ? "Completed" : "Upcoming")}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => updateTour(t.id, { completed: !t.completed })}
                >
                  Mark {t.completed ? "upcoming" : "completed"}
                </Button>
                {!t.date && <Link to="/demo-calendar" className="inline-flex min-h-11 items-center text-primary">Choose date & time</Link>}
                <Button size="sm" variant="ghost" onClick={() => setSharing(t.id)}>
                  Share
                </Button>
              </div>
            </div>

            {demo.state.visits.find(v=>v.id===t.id)?.googleEventId && <div className="mt-3 space-y-1"><Pill tone="sage">Added to Google Calendar</Pill><p className="text-xs text-muted-foreground">Personal event · Leasing office has not confirmed an appointment.</p>{safeCalendarUrl(demo.state.visits.find(v=>v.id===t.id)?.googleEventUrl) && <a href={safeCalendarUrl(demo.state.visits.find(v=>v.id===t.id)?.googleEventUrl)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-primary">Open in Google Calendar ↗</a>}</div>}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="text-xs text-muted-foreground uppercase">Rating</span>
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  onClick={() => updateTour(t.id, { rating: n })}
                  aria-label={`${n} of 5`}
                  className={n <= (t.rating ?? 0) ? "text-sun-foreground" : "text-muted-foreground"}
                >
                  ★
                </button>
              ))}
            </div>

            <ul className="mt-3 space-y-2">
              {t.checklist.map((c) => (
                <li key={c.id} className="rounded-xl border border-border p-3">
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                    <div className="min-w-0">
                      <p className="font-medium">{c.question}</p>
                      <p className="text-xs text-muted-foreground">
                        {c.topic}
                        {c.custom ? " · your question" : ""}
                      </p>
                    </div>
                    <Select
                      value={c.status}
                      onChange={(e) =>
                        updateChecklistItem(t.id, c.id, {
                          status: e.target.value as ChecklistStatus,
                        })
                      }
                      className="w-40"
                      aria-label="Status"
                    >
                      {CHECK_STATUSES.map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </Select>
                  </div>
                  <Input
                    className="mt-2"
                    placeholder="What you found"
                    value={c.answer}
                    onChange={(e) => updateChecklistItem(t.id, c.id, { answer: e.target.value })}
                  />
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    <Toggle
                      label="Show in Compare"
                      checked={!!c.includeInCompare}
                      onChange={(v) => updateChecklistItem(t.id, c.id, { includeInCompare: v })}
                    />
                    {c.status === "Concern" ? (
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() =>
                          addConcern({
                            unitId: t.unitId,
                            topic: c.topic,
                            text: c.answer || c.question,
                            resolved: false,
                            sourceRef: "Tour checklist",
                          })
                        }
                      >
                        Save as concern
                      </Button>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>

            <div className="mt-3 flex flex-wrap items-end gap-2">
              <Field label="Add your own question">
                <Input value={newQ} onChange={(e) => setNewQ(e.target.value)} className="w-72" />
              </Field>
              <Button
                size="sm"
                variant="outline"
                disabled={!newQ.trim()}
                onClick={() => {
                  addChecklistItem(t.id, newQ.trim(), "custom");
                  setNewQ("");
                }}
              >
                Add
              </Button>
            </div>

            <Field label="Personal notes">
              <Textarea
                value={t.notes}
                onChange={(e) => updateTour(t.id, { notes: e.target.value })}
              />
            </Field>
            <p className="mt-1 text-xs text-muted-foreground">
              Notes stay private on this device unless you export them yourself.
            </p>
            <Button
              size="sm"
              variant="outline"
              className="mt-2"
              onClick={() => setApplying(t.unitId)}
            >
              Start demo application handoff
            </Button>
          </div>
        );
      })}

      {sharing ? <ShareDialog tourId={sharing} onClose={() => setSharing(null)} /> : null}
      {applying ? <ApplyDialog unitId={applying} onClose={() => setApplying(null)} /> : null}
    </div>
  );
}

function ShareDialog({ tourId, onClose }: { tourId: string; onClose: () => void }) {
  const { state, toast } = useStore();
  const tour = state.tours.find((t) => t.id === tourId)!;
  const unit = getUnit(tour.unitId)!;
  const [includeNotes, setIncludeNotes] = useState(false);
  const [includeChecklist, setIncludeChecklist] = useState(true);
  const [includeRating, setIncludeRating] = useState(true);

  const text = [
    `${unit.building} ${unit.unit} — tour ${tour.date}`,
    includeRating && tour.rating ? `Rating: ${tour.rating}/5` : "",
    includeChecklist
      ? tour.checklist
          .map((c) => `- ${c.question} → ${c.status}${c.answer ? `: ${c.answer}` : ""}`)
          .join("\n")
      : "",
    includeNotes && tour.notes ? `Notes: ${tour.notes}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  return (
    <Dialog title="Share tour notes" onClose={onClose} wide>
      <p className="mb-3 text-sm text-muted-foreground">
        Choose what to include, review the preview, then copy or download it. No public link is
        created.
      </p>
      <div className="space-y-2">
        <Toggle
          label="Checklist answers"
          checked={includeChecklist}
          onChange={setIncludeChecklist}
        />
        <Toggle label="Rating" checked={includeRating} onChange={setIncludeRating} />
        <Toggle label="Private notes" checked={includeNotes} onChange={setIncludeNotes} />
      </div>
      <pre className="mt-3 max-h-60 overflow-auto rounded-xl bg-muted p-3 text-xs whitespace-pre-wrap">
        {text}
      </pre>
      <div className="mt-3 flex flex-wrap justify-end gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            navigator.clipboard?.writeText(text);
            toast("Copied to your clipboard.");
          }}
        >
          Copy
        </Button>
        <Button
          size="sm"
          onClick={() => {
            const blob = new Blob([text], { type: "text/plain" });
            const a = document.createElement("a");
            a.href = URL.createObjectURL(blob);
            a.download = `${unit.building}-tour-notes.txt`;
            a.click();
            URL.revokeObjectURL(a.href);
          }}
        >
          Download
        </Button>
      </div>
    </Dialog>
  );
}

function ApplyDialog({ unitId, onClose }: { unitId: string; onClose: () => void }) {
  const unit = getUnit(unitId)!;
  const [done, setDone] = useState(false);
  return (
    <Dialog title="Demo application handoff" onClose={onClose}>
      {done ? (
        <div className="space-y-3 text-sm">
          <p className="rounded-lg bg-sun/15 px-3 py-2 text-sun-foreground">
            Demo only — no application was submitted and nothing was sent.
          </p>
          <Button onClick={onClose}>Close</Button>
        </div>
      ) : (
        <div className="space-y-3 text-sm">
          <p>
            In a real app this is where you would be handed off to {unit.management?.manager ?? unit.building}'s
            application.
          </p>
          <p className="text-muted-foreground">
            This demo never collects identity documents, income details, or payment information.
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button onClick={() => setDone(true)}>Continue</Button>
          </div>
        </div>
      )}
    </Dialog>
  );
}

function PreferencesTab() {
  const { state, setPreferences, resetDemo } = useStore();
  const p = state.preferences;
  const [confirmReset, setConfirmReset] = useState(false);
  const set = (patch: Partial<typeof p>) => setPreferences({ ...p, ...patch });

  const togglePriority = (name: string) => {
    if (p.priorities.includes(name)) set({ priorities: p.priorities.filter((x) => x !== name) });
    else if (p.priorities.length < 3) set({ priorities: [...p.priorities, name] });
  };

  return (
    <div className="space-y-4">
      <div className="surface grid gap-4 p-4 md:grid-cols-2">
        <Field
          label="Monthly budget"
          hint={`${money(p.budget)} — used for relevance, never to hide listings`}
        >
          <input
            type="range"
            min={1500}
            max={5000}
            step={50}
            value={p.budget}
            onChange={(e) => set({ budget: Number(e.target.value) })}
            className="w-full accent-[var(--color-primary)]"
          />
        </Field>
        <Field label="Move-in date">
          <Input type="date" value={p.moveIn} onChange={(e) => set({ moveIn: e.target.value })} />
        </Field>
        <Field label="Bedrooms needed">
          <Select
            value={String(p.beds ?? "")}
            onChange={(e) => set({ beds: e.target.value ? Number(e.target.value) : null })}
          >
            <option value="">No preference</option>
            <option value="0">Studio</option>
            <option value="1">1</option>
            <option value="2">2</option>
          </Select>
        </Field>
        <Field label="Bathrooms needed">
          <Select
            value={String(p.baths ?? "")}
            onChange={(e) => set({ baths: e.target.value ? Number(e.target.value) : null })}
          >
            <option value="">No preference</option>
            <option value="1">1</option>
            <option value="2">2</option>
          </Select>
        </Field>
        <Field label="Work or school destination">
          <Input value={p.destination} onChange={(e) => set({ destination: e.target.value })} />
        </Field>
        <Field label="Commute mode">
          <Select
            value={p.commuteMode}
            onChange={(e) => set({ commuteMode: e.target.value as typeof p.commuteMode })}
          >
            <option value="transit">Transit</option>
            <option value="drive">Drive</option>
            <option value="bike">Bike</option>
            <option value="walk">Walk</option>
          </Select>
        </Field>
        <Field label="Acceptable commute" hint={`${p.commuteMax} minutes`}>
          <input
            type="range"
            min={5}
            max={60}
            step={5}
            value={p.commuteMax}
            onChange={(e) => set({ commuteMax: Number(e.target.value) })}
            className="w-full accent-[var(--color-primary)]"
          />
        </Field>
        <Field label="Neighborhoods of interest">
          <div className="flex flex-wrap gap-1.5">
            {[...new Set(units.map((u) => u.neighborhood))].map((n) => (
              <Button
                key={n}
                size="sm"
                variant={p.neighborhoods.includes(n) ? "secondary" : "outline"}
                onClick={() =>
                  set({
                    neighborhoods: p.neighborhoods.includes(n)
                      ? p.neighborhoods.filter((x) => x !== n)
                      : [...p.neighborhoods, n],
                  })
                }
              >
                {n}
              </Button>
            ))}
          </div>
        </Field>
        <div className="flex flex-wrap gap-4">
          <Toggle label="I have a pet" checked={p.pets} onChange={(v) => set({ pets: v })} />
          <Toggle
            label="I need parking"
            checked={p.parking}
            onChange={(v) => set({ parking: v })}
          />
        </div>
      </div>

      <div className="surface p-4">
        <h2 className="font-semibold">Amenities that matter</h2>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {AMENITY_OPTIONS.map((a) => (
            <Button
              key={a}
              size="sm"
              variant={p.amenities.includes(a) ? "secondary" : "outline"}
              onClick={() =>
                set({
                  amenities: p.amenities.includes(a)
                    ? p.amenities.filter((x) => x !== a)
                    : [...p.amenities, a],
                })
              }
            >
              {a}
            </Button>
          ))}
        </div>
      </div>

      <div className="surface p-4">
        <h2 className="font-semibold">Top three priorities, in order</h2>
        <p className="text-sm text-muted-foreground">
          These order the “Preference relevance” sort on Discover, the priority rows in Compare, and
          the Best for summaries. Nothing is ever hidden without a visible filter.
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {PRIORITY_OPTIONS.map((o) => {
            const rank = p.priorities.indexOf(o);
            return (
              <Button
                key={o}
                size="sm"
                variant={rank > -1 ? "secondary" : "outline"}
                onClick={() => togglePriority(o)}
              >
                {rank > -1 ? `${rank + 1}. ` : ""}
                {o}
              </Button>
            );
          })}
        </div>
      </div>

      <div className="surface p-4">
        <h2 className="font-semibold">Demo data</h2>
        <p className="text-sm text-muted-foreground">
          Saved units, tours, notes, observations and community posts live in this browser only.
        </p>
        {confirmReset ? (
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="danger"
              onClick={() => {
                resetDemo();
                setConfirmReset(false);
              }}
            >
              Yes, erase everything
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setConfirmReset(false)}>
              Cancel
            </Button>
          </div>
        ) : (
          <Button
            size="sm"
            variant="outline"
            className="mt-3"
            onClick={() => setConfirmReset(true)}
          >
            Reset Demo Data
          </Button>
        )}
      </div>
    </div>
  );
}
