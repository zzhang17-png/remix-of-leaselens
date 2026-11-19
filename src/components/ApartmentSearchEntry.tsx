import { ArrowRight, Search } from "lucide-react";
import { useState } from "react";
import { useWorkspace } from "./ApartmentWorkspace";
import { EssentialFilters, essentialsToText, type Essentials } from "./EssentialFilters";
import { Button, Pill } from "./ui";

export function ApartmentSearchEntry() {
  const { open, chat } = useWorkspace();
  const [draft, setDraft] = useState("");
  const [filters, setFilters] = useState<Essentials>({ location: "", budget: null, beds: null, pet: "any" });
  const submit = (text: string) => {
    const extra = essentialsToText(filters);
    const query = [text.trim(), extra && (text.trim() ? `Also: ${extra}.` : `Find a ${extra}.`)].filter(Boolean).join(" ");
    if (query) open(query);
  };
  const example = "Find a pet-friendly apartment near USC for under $2,500.";
  return (
    <section aria-label="AI apartment search" className="space-y-3 pb-2">
      <div><h1 className="text-2xl font-semibold">Where do you want to live?</h1>
      <p className="mt-1 text-sm text-muted-foreground">Describe your needs in your own words — for example, “{example}”</p></div>
      <EssentialFilters value={filters} onChange={setFilters} />
      <div className="space-y-2">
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
              placeholder="Try “pet-friendly near USC under $2,500”"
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
        <div><Pill tone="sage">Demo Data</Pill></div>
      </div>
      <div className="flex gap-1 overflow-x-auto pb-1">
        {[
          example,
          "Find a sunny 1-bedroom under $2,500.",
          "I need a pet-friendly apartment with parking.",
          "Help me find the lowest actual monthly cost.",
          "Which apartment is the best fit for me?",
        ].map((prompt) => (
          <Button
            key={prompt}
            size="sm"
            variant="ghost"
            className="h-auto max-w-56 shrink-0 whitespace-normal py-2 text-left text-xs"
            onClick={() => open(prompt)}
          >
            <ArrowRight className="size-3 shrink-0" />
            {prompt}
          </Button>
        ))}
      </div>
    </section>
  );
}
