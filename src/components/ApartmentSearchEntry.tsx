import { ArrowUp, ArrowRight, Mic } from "lucide-react";
import { useWorkspace } from "./ApartmentWorkspace";
import { Button, Pill } from "./ui";
import {
  PromptInput,
  PromptInputTextarea,
  PromptInputFooter,
  PromptInputSubmit,
} from "./ai-elements/prompt-input";

export function ApartmentSearchEntry() {
  const { open, openVoice } = useWorkspace();
  return (
    <section aria-label="AI apartment search" className="space-y-3 pb-2">
      <div className="flex items-center justify-between"><h1 className="text-2xl font-semibold">Your next home.</h1><Pill tone="sage">AI Apartment Hunter</Pill></div>
      <PromptInput onSubmit={({ text }) => open(text)} className="rounded-lg bg-card shadow-card">
        <PromptInputTextarea
          aria-label="Open AI apartment search"
          placeholder="Tell me what feels like home…"
          onFocus={() => open()}
          className="min-h-20"
        />
        <PromptInputFooter className="justify-between">
          <div className="flex items-center gap-2"><Pill tone="sage">Demo Data</Pill><Button type="button" variant="ghost" title="Voice Demo" aria-label="Open Voice Demo" onClick={openVoice}><Mic className="size-5"/></Button></div>
          <PromptInputSubmit className="size-10" title="Open Apartment Hunter">
            <ArrowUp className="size-4" />
          </PromptInputSubmit>
        </PromptInputFooter>
      </PromptInput>
      <div className="flex gap-1 overflow-x-auto pb-1">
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
