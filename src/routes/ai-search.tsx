import { createFileRoute, Link } from "@tanstack/react-router";
import { useRef } from "react";
import { ApartmentAssistant } from "@/components/ApartmentAssistant";
import { useApartmentChat } from "@/lib/use-apartment-chat";
import { searchApartments } from "@/lib/apartment-search";
import { units } from "@/lib/data";
import { useStore } from "@/lib/store";
import assistantMark from "@/assets/lease-assistant.png";

export const Route = createFileRoute("/ai-search")({
  head: () => ({
    meta: [
      { title: "AI Search — Lease Lens" },
      {
        name: "description",
        content:
          "Describe your apartment preferences and explore grounded demo recommendations with interactive property cards.",
      },
      { property: "og:title", content: "AI Search — Lease Lens" },
      {
        property: "og:description",
        content:
          "A conversational apartment search with transparent costs, sunlight estimates, and shared saved listings.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AISearch,
});

function AISearch() {
  const { state } = useStore();
  const ids = useRef(units.map((unit) => unit.id));
  const chat = useApartmentChat(() => ids.current);
  ids.current = searchApartments(units, chat.criteria, state.costAssumptions, state.sunScenarios)
    .matches.map((match) => match.unit.id)
    .slice(0, 3);
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div className="flex items-center gap-2">
          <img src={assistantMark} alt="" className="size-10 object-contain" />
          <span className="font-medium text-primary">Lease Lens · AI Search</span>
        </div>
        <div className="flex gap-4 text-sm font-medium text-primary">
          <Link to="/">Browse Discover →</Link>
          {state.compare.length > 0 && (
            <Link to="/compare">Compare ({state.compare.length}) →</Link>
          )}
        </div>
      </div>
      <div className={chat.messages.length ? "max-w-3xl" : "mx-auto max-w-3xl text-center"}>
        <h1 className="text-3xl font-semibold text-balance sm:text-4xl">
          Find a home that actually fits your life.
        </h1>
        <p className="mt-3 text-muted-foreground">
          Tell Lease Lens what you're looking for. Your AI apartment hunter will take care of the
          searching, filtering, and comparing.
        </p>
      </div>
      <div className={chat.messages.length ? "min-w-0" : "mx-auto max-w-3xl"}>
        <ApartmentAssistant chat={chat} />
      </div>
    </div>
  );
}
