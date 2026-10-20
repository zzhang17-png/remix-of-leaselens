import { ArrowUp, ArrowRight } from "lucide-react";
import { useWorkspace } from "./ApartmentWorkspace";
import { Button, Pill } from "./ui";
import {
  PromptInput,
  PromptInputTextarea,
  PromptInputFooter,
  PromptInputSubmit,
} from "./ai-elements/prompt-input";

export function ApartmentSearchEntry() {
  const { open } = useWorkspace();
  return (
    <section aria-label="AI apartment search" className="space-y-3 border-y border-border py-5">
      <h2 className="text-2xl font-semibold">Find a home that actually fits your life.</h2>
      <p className="text-muted-foreground">
        Tell Lease Lens what you're looking for. Your AI apartment hunter will help you find your
        best match.
      </p>
      <PromptInput onSubmit={({ text }) => open(text)} className="rounded-lg bg-card shadow-card">
        <PromptInputTextarea
          aria-label="Open AI apartment search"
          placeholder="Describe your dream apartment, budget, lifestyle, or must-haves..."
          onFocus={() => open()}
          className="min-h-24"
        />
        <PromptInputFooter className="justify-between">
          <Pill tone="sage">Demo Data</Pill>
          <PromptInputSubmit className="size-10" title="Open Apartment Hunter">
            <ArrowUp className="size-4" />
          </PromptInputSubmit>
        </PromptInputFooter>
      </PromptInput>
      <div className="flex flex-wrap gap-1">
        {[
          "Find a sunny 1-bedroom under $2,500.",
          "I need a pet-friendly apartment with parking.",
          "Help me find the lowest actual monthly cost.",
          "Which apartment is the best fit for me?",
        ].map((prompt) => (
          <Button
            key={prompt}
            size="sm"
            variant="ghost"
            className="h-auto max-w-full whitespace-normal py-2 text-left"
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
