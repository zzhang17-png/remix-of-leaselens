import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useRef, useState } from "react";
import { Map, List, ArrowRight } from "lucide-react";
import { units } from "@/lib/data";
import { useStore } from "@/lib/store";
import { searchApartments } from "@/lib/apartment-search";
import { useApartmentChat } from "@/lib/use-apartment-chat";
import { DemoMap } from "@/components/DemoMap";
import { UnitCard } from "@/components/UnitCard";
import { ProblemSection } from "@/components/ProblemSection";
import { ApartmentAssistant } from "@/components/ApartmentAssistant";
import { Button, Select, Pill } from "@/components/ui";
import assistantMark from "@/assets/lease-assistant.png";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "AI apartment hunter — Lease Lens" },
      {
        name: "description",
        content:
          "Find your fit with conversational apartment search, explainable demo matches, true housing costs, and estimated sunlight.",
      },
      { property: "og:title", content: "AI apartment hunter — Lease Lens" },
      {
        property: "og:description",
        content:
          "Describe your home and compare personalized demo apartment matches with transparent costs and sunlight estimates.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Discover,
});

function Discover() {
  const { state } = useStore();
  const [selected, setSelected] = useState<string | null>(null);
  const [view, setView] = useState<"list" | "map">("list");
  const [panel, setPanel] = useState<"chat" | "results">("chat");
  const visibleIds = useRef<string[]>(units.map((u) => u.id));
  const chat = useApartmentChat(() => visibleIds.current);
  const outcome = useMemo(
    () => searchApartments(units, chat.criteria, state.costAssumptions, state.sunScenarios),
    [chat.criteria, state.costAssumptions, state.sunScenarios],
  );
  const ids = outcome.matches.map((m) => m.unit.id);
  // The visible result order is supplied to the agent for "first two" commands.
  visibleIds.current = ids;
  const active = chat.messages.length > 0;
  const busy = chat.status === "submitted" || chat.status === "streaming";
  const resultUnits = outcome.matches.map((m) => m.unit);

  return (
    <div className="space-y-8">
      <ProblemSection />
      <section id="discover" className="scroll-mt-24 border-b border-border pb-6">
        <div className={active ? "max-w-3xl" : "mx-auto max-w-3xl text-center"}>
          <div className={`mb-3 flex items-center gap-2 ${active ? "" : "justify-center"}`}>
            <img
              src={assistantMark}
              alt="Lease Lens apartment hunter"
              width={48}
              height={48}
              className="size-12 object-contain"
            />
            <span className="text-sm font-medium text-primary">Lease Lens · Apartment hunter</span>
          </div>
          <h1 className="text-3xl font-semibold text-balance sm:text-4xl">
            Find a home that actually fits your life.
          </h1>
          <p className="mt-3 text-muted-foreground">
            Tell Lease Lens what you're looking for. Your AI apartment hunter will take care of the
            searching, filtering, and comparing.
          </p>
        </div>
        {!active && (
          <div className="mx-auto mt-6 max-w-3xl">
            <ApartmentAssistant chat={chat} />
          </div>
        )}
      </section>
      {active && (
        <div className="flex gap-2 lg:hidden">
          <Button
            size="sm"
            variant={panel === "chat" ? "secondary" : "outline"}
            onClick={() => setPanel("chat")}
          >
            Assistant
          </Button>
          <Button
            size="sm"
            variant={panel === "results" ? "secondary" : "outline"}
            onClick={() => setPanel("results")}
          >
            Results ({outcome.matches.length})
          </Button>
        </div>
      )}
      <div
        className={
          active ? "grid min-w-0 gap-6 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.4fr)]" : "min-w-0"
        }
      >
        {active && (
          <aside className={panel === "results" ? "hidden min-w-0 lg:block" : "min-w-0"}>
            <div className="lg:sticky lg:top-24">
              <ApartmentAssistant chat={chat} />
            </div>
          </aside>
        )}
        <section
          className={active && panel === "chat" ? "hidden min-w-0 lg:block" : "min-w-0"}
          aria-label="Personalized apartment results"
          aria-busy={busy}
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold">
                {active ? "Your apartment matches" : "Explore the demo collection"}
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                {outcome.matches.length} of {units.length} demo listings · Known costs, not live
                vacancies
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Select
                aria-label="Sort apartment results"
                className="w-36"
                value={chat.criteria.sort}
                onChange={(e) =>
                  chat.setCriteria({
                    ...chat.criteria,
                    sort:
                      e.target.value === "cost"
                        ? "cost"
                        : e.target.value === "size"
                          ? "size"
                          : "relevance",
                  })
                }
              >
                <option value="relevance">Best fit</option>
                <option value="cost">Lease cost</option>
                <option value="size">Most space</option>
              </Select>
              <Button
                size="sm"
                variant={view === "list" ? "secondary" : "outline"}
                title="List view"
                aria-label="List view"
                onClick={() => setView("list")}
              >
                <List className="size-4" />
              </Button>
              <Button
                size="sm"
                variant={view === "map" ? "secondary" : "outline"}
                title="Map view"
                aria-label="Map view"
                onClick={() => setView("map")}
              >
                <Map className="size-4" />
              </Button>
            </div>
          </div>
          {active && (
            <details className="mb-4 text-xs text-muted-foreground">
              <summary className="cursor-pointer">How match scores work</summary>
              <p className="mt-2">
                60 points for eligible hard requirements + up to 40 for average requested soft
                preference alignment. Unresolved information reduces the score by 5 points per
                question, up to 20. Scores are computed, not predictions. Sunlight is simulated;
                costs are estimates.
              </p>
            </details>
          )}
          {state.compare.length > 0 && (
            <Link
              to="/compare"
              className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-primary"
            >
              Compare shortlist ({state.compare.length})<ArrowRight className="size-4" />
            </Link>
          )}
          {view === "map" && (
            <div className="mb-5">
              <DemoMap
                visible={resultUnits}
                selectedId={selected && ids.includes(selected) ? selected : null}
                onSelect={setSelected}
              />
            </div>
          )}
          {outcome.matches.length ? (
            <div
              className={
                active ? "grid gap-4 xl:grid-cols-2" : "grid gap-4 md:grid-cols-2 xl:grid-cols-3"
              }
            >
              {outcome.matches.map((m) => (
                <UnitCard
                  key={m.unit.id}
                  unit={m.unit}
                  match={active ? m : undefined}
                  selected={selected === m.unit.id}
                  onSelect={() => setSelected(m.unit.id)}
                />
              ))}
            </div>
          ) : (
            <div className="border-y border-border py-8">
              <h3 className="font-semibold">No apartments meet these requirements</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                Your hard requirements haven't been relaxed.
              </p>
              <ul className="mt-4 space-y-3 text-sm">
                {outcome.excluded.map((e) => (
                  <li key={e.id}>
                    <p className="font-medium">{e.building}</p>
                    <p className="text-muted-foreground">{e.reasons.join(" · ")}</p>
                  </li>
                ))}
              </ul>
              <Button
                className="mt-5"
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => chat.setCriteria({ ...chat.criteria, budget: null })}
              >
                Remove budget ceiling
              </Button>
            </div>
          )}
        </section>
      </div>
      <section className="flex flex-wrap items-center gap-4 border-t border-border pt-5 text-sm">
        <Pill tone="sun">Sunlight estimates</Pill>
        <Link
          to="/unit/$unitId"
          params={{ unitId: "juniper-512" }}
          search={{ section: "sunlight" }}
          className="font-medium text-primary hover:underline"
        >
          Sunlight Simulation →
        </Link>
        <Link
          to="/unit/$unitId"
          params={{ unitId: "solana-804" }}
          search={{ section: "cost" }}
          className="font-medium text-primary hover:underline"
        >
          True Cost →
        </Link>
      </section>
    </div>
  );
}
