import { ArrowUp, ArrowRight, Mic } from "lucide-react";
import { useState } from "react";
import { useWorkspace } from "./ApartmentWorkspace";
import { EssentialFilters, essentialsToText, type Essentials } from "./EssentialFilters";
import { Button, Pill } from "./ui";
import {
  PromptInput,
  PromptInputTextarea,
  PromptInputFooter,
  PromptInputSubmit,
} from "./ai-elements/prompt-input";

export function ApartmentSearchEntry() {
  const { open, openVoice, chat } = useWorkspace();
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
      <PromptInput onSubmit={({ text }) => submit(text)} className="rounded-lg bg-card shadow-card">
        <PromptInputTextarea
          aria-label="Open AI apartment search"
          placeholder={example}
          className="min-h-20"
        />
        <PromptInputFooter className="justify-between">
          <div className="flex items-center gap-2"><Pill tone="sage">Demo Data</Pill><Button type="button" variant="ghost" title="Voice Demo" aria-label="Open Voice Demo" onClick={openVoice}><Mic className="size-5"/></Button></div>
          <PromptInputSubmit disabled={!chat.ready} className="size-10" title="Search apartments" aria-label="Search apartments">
            <ArrowUp className="size-4" />
          </PromptInputSubmit>
        </PromptInputFooter>
      </PromptInput>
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
