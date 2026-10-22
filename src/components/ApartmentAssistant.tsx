import { useEffect, useRef, useState } from "react";
import { RotateCcw, SlidersHorizontal, ArrowUp, ArrowRight, Mic } from "lucide-react";
import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
} from "./ai-elements/conversation";
import { Message, MessageContent, MessageResponse } from "./ai-elements/message";
import {
  PromptInput,
  PromptInputTextarea,
  PromptInputFooter,
  PromptInputSubmit,
} from "./ai-elements/prompt-input";
import { Shimmer } from "./ai-elements/shimmer";
import { Tool, ToolHeader, ToolContent, ToolInput, ToolOutput } from "./ai-elements/tool";
import { Button, Field, Input, Select, Pill } from "./ui";
import { preferenceLabels } from "@/lib/apartment-search";
import type { useApartmentChat } from "@/lib/use-apartment-chat";
import assistantMark from "@/assets/lease-assistant.png";
import { ChatPropertyCards } from "./ChatPropertyCards";
import { AgentActions } from "./DemoToolsProvider";
import type { StickToBottomContext } from "use-stick-to-bottom";

const examplePrompts = [
  "Find apartments that match my profile",
  "Find apartments near USC based on my profile.",
  "Which apartments have the best sunlight?",
];

export function ApartmentAssistant({
  chat,
  compact = false,
  integrated = false,
  workspace = false,
  workspaceVisible = false,
  onVoice,
}: {
  chat: ReturnType<typeof useApartmentChat>;
  compact?: boolean;
  integrated?: boolean;
  workspace?: boolean;
  workspaceVisible?: boolean;
  onVoice?: () => void;
}) {
  const scrollContainer = useRef<HTMLDivElement | null>(null);
  const scrollContext = useRef<StickToBottomContext | null>(null);
  const savedScroll = useRef(0);
  useEffect(() => {
    if (!workspace || !scrollContainer.current) return;
    try {
      savedScroll.current = Number(sessionStorage.getItem("lease-lens-ai-scroll") ?? 0);
    } catch {
      /* session-only fallback */
    }
    const frame = requestAnimationFrame(() => {
      if (!workspaceVisible || !scrollContext.current) return;
      scrollContext.current.stopScroll();
      const scroller = scrollContext.current.scrollRef.current;
      if (scroller) scroller.scrollTop = savedScroll.current;
    });
    return () => cancelAnimationFrame(frame);
  }, [workspace, workspaceVisible]);
  useEffect(() => {
    if (!workspaceVisible || !chat.messages.length) return;
    const timer = setTimeout(() => {
      if (chat.preferences.classroom) {
        scrollContext.current?.stopScroll();
        const scroller = scrollContext.current?.scrollRef.current;
        const recommendation = scroller?.querySelector('[aria-label="Recommended apartments"] article');
        if (scroller) scroller.scrollTop = recommendation ? scroller.scrollTop + recommendation.getBoundingClientRect().top - scroller.getBoundingClientRect().top : 0;
      }
      else void scrollContext.current?.scrollToBottom();
    }, 220);
    return () => clearTimeout(timer);
  }, [chat.messages.length, workspaceVisible, chat.status, chat.preferences.classroom]);
  const [expanded, setExpanded] = useState(false);
  const [draft, setDraft] = useState("");
  const [editing, setEditing] = useState(false);
  const busy = chat.status === "submitted" || chat.status === "streaming";
  const active = chat.messages.length > 0;
  const c = chat.criteria;
  const patch = (value: Partial<typeof c>) => {
    chat.setCriteria({ ...c, ...value });
    if (value.budgetBasis) chat.setPreferences({ ...chat.preferences, budgetConfirmed: true, pending: "none" });
  };
  const submit = async (text: string) => {
    if (!text.trim() || busy) return;
    setDraft("");
    await chat.send(text);
  };
  return (
    <div
      ref={scrollContainer}
      className={workspace ? "flex min-h-0 flex-1 flex-col gap-3" : "min-w-0 space-y-4"}
      onScrollCapture={(event) => {
        if (!workspace || !(event.target instanceof HTMLElement)) return;
        savedScroll.current = event.target.scrollTop;
        try {
          sessionStorage.setItem("lease-lens-ai-scroll", String(savedScroll.current));
        } catch {
          /* session-only fallback */
        }
      }}
    >
      {(active || compact || integrated || workspace) && (
        <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <img
              src={assistantMark}
              alt=""
              width={40}
              height={40}
              className="size-10 object-contain"
            />
            <div>
              <p className="font-semibold">Lease Lens</p>
              <p className="text-xs text-muted-foreground">Local demo assistant</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            {integrated && active && (
              <Button
                variant="ghost"
                size="sm"
                aria-expanded={expanded}
                onClick={() => setExpanded(!expanded)}
              >
                {expanded ? "Collapse conversation" : "Conversation history"}
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              title={workspace ? "New AI Search" : "Start a new search"}
              aria-label={workspace ? "New AI Search" : "Start a new search"}
              disabled={busy}
              onClick={chat.reset}
            >
              <RotateCcw className="size-4" />
              {workspace && "New AI Search"}
            </Button>
          </div>
        </div>
      )}
      {(active || workspace) && (
        <Conversation
          contextRef={scrollContext}
          className={
            workspace
              ? "min-h-0 flex-1"
              : integrated
                ? expanded
                  ? "h-[360px]"
                  : "h-[180px]"
                : compact
                  ? "h-[340px]"
                  : "h-[680px]"
          }
        >
          <ConversationContent data-chat-scroll className="gap-5 px-0 py-2">
            {!active && workspace && (
              <div className="py-8">
                <h1 className="text-2xl font-semibold">
                  Find a home that actually fits your life.
                </h1>
                <p className="mt-2 text-muted-foreground">
                  Tell Lease Lens what you're looking for. Your AI apartment hunter will help you
                  find your best match.
                </p>
              </div>
            )}
            {workspace && !active && <p className="text-sm text-muted-foreground">{chat.profileWelcome}</p>}
            {active && !compact && chat.preferences.pending === "none" && <section aria-label="Your Apartment Priorities" className="border-y border-border py-3">
              <div className="flex items-center justify-between gap-2"><h2 className="text-sm font-semibold">Your Apartment Priorities ✨</h2><Button variant="ghost" size="sm" onClick={() => setEditing(!editing)}>Edit Preferences</Button></div>
              <div className="mt-3 grid grid-cols-3 gap-2">
                <div><p className="mb-2 text-xs font-medium">Must-haves</p><div className="flex flex-wrap gap-1">{preferenceLabels({ ...c, sunlight: "any", priorities: [], lifestyle: [] }).map((label, i) => <Pill key={i} tone="sage">{label}</Pill>)}{chat.preferences.quietRequired && <Pill tone="sage">Quiet · unverified</Pill>}</div></div>
                <div><p className="mb-2 text-xs font-medium">Top priorities</p><div className="flex flex-wrap gap-1">{c.sunlight !== "any" && <Pill tone="sun">{chat.preferences.lightFirst ? "1st priority · " : ""}{c.sunlight} sunlight</Pill>}{c.priorities.filter(x => x !== "light").map(x => <Pill key={x}>{x}</Pill>)}{c.lifestyle.map(x => <Pill key={x} tone="muted">{x}</Pill>)}</div></div>
                <div><p className="mb-2 text-xs font-medium">Flexible</p><div className="flex flex-wrap gap-1">{chat.preferences.flexible === "amenities" && <Pill tone="muted">Building amenities</Pill>}{chat.preferences.flexible === "size" && <Pill tone="muted">Apartment size</Pill>}{chat.preferences.flexible === "commute" && <Pill tone="muted">Commute time</Pill>}{chat.preferences.low.length ? chat.preferences.low.map(x => <Pill key={x} tone="muted">{x}</Pill>) : chat.preferences.flexible === "none" && <span className="text-xs text-muted-foreground">None specified</span>}</div></div>
              </div>
            </section>}
            {(integrated && !expanded
              ? chat.messages.filter((m) => m.role === "assistant").slice(-1)
              : workspace && chat.preferences.classroom ? chat.messages.slice(-2) : chat.messages
            ).map((message) => (
              <Message key={message.id} from={message.role} className="max-w-full">
                <MessageContent className="w-full group-[.is-user]:bg-primary group-[.is-user]:text-primary-foreground">
                  {message.parts.map((part, i) =>
                    part.type === "text" ? (
                      <MessageResponse key={i}>{part.text}</MessageResponse>
                    ) : part.type === "dynamic-tool" && part.toolName === "verify_property" ? (
                      <AgentActions key={i} unitId="solana-804" onConfirm={chat.confirmLocal} />
                    ) : part.type === "dynamic-tool" ? (
                      <Tool key={i} defaultOpen={false} className="mb-0">
                        <ToolHeader
                          type="dynamic-tool"
                          toolName={part.toolName}
                          title="Apartment search"
                          state={part.state}
                        />
                        <ToolContent>
                          <ToolInput input={part.input} />
                          <ToolOutput output={part.output} errorText={part.errorText} />
                        </ToolContent>
                      </Tool>
                    ) : null,
                  )}
                  {!integrated &&
                    message.role === "assistant" &&
                    message.parts.some((part) => part.type === "text" && part.text.trim()) &&
                    message.parts.map((part, i) =>
                      part.type === "dynamic-tool" && part.toolName === "search_apartments" && part.state === "output-available" ? (
                        <ChatPropertyCards key={`cards-${i}`} output={part.output} />
                      ) : null,
                    )}
                </MessageContent>
              </Message>
            ))}
            {chat.status === "submitted" && (
              <Shimmer className="text-sm">Finding your fit…</Shimmer>
            )}
          </ConversationContent>
          <ConversationScrollButton />
        </Conversation>
      )}
      <PromptInput
        onSubmit={({ text }) => submit(text)}
        className="shrink-0 rounded-lg bg-card shadow-card"
      >
        <PromptInputTextarea
          ref={chat.textarea}
          aria-label="Apartment search message"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={
            active || compact
              ? "Refine your search or ask about the trade-offs…"
              : "Describe your dream apartment, budget, lifestyle, or must-haves..."
          }
          className={
            active || compact || workspace ? "min-h-20 text-sm" : "min-h-32 px-5 pt-5 text-base"
          }
        />
        <PromptInputFooter className="justify-between px-4 pb-4">
          <div className="flex items-center gap-2"><Pill tone="sage">Demo Data</Pill>{onVoice && <Button type="button" variant="ghost" aria-label="Open Voice Demo" title="Voice Demo" onClick={onVoice}><Mic className="size-5" /></Button>}</div>
          <PromptInputSubmit
            status={chat.status}
            onStop={chat.stop}
            disabled={!chat.ready || (!busy && !draft.trim())}
            className="size-10 rounded-md"
            title={busy ? "Stop response" : "Search apartments"}
          >
            {!busy && <ArrowUp className="size-4" />}
          </PromptInputSubmit>
        </PromptInputFooter>
      </PromptInput>
      {(chat.error || chat.storageError) && (
        <p role="alert" className="text-sm text-concern">
          {chat.error || chat.storageError}
        </p>
      )}
      <div
        className={workspace ? "flex shrink-0 gap-2 overflow-x-auto pb-1 [&>button]:max-w-64 [&>button]:shrink-0" : "flex flex-wrap gap-2"}
      >
        {(chat.preferences.pending === "budget" ? ["All-inclusive", "Rent only", "Not sure yet"] : chat.preferences.pending === "priority" ? ["Natural sunlight", "Short commute", "More space"] : chat.preferences.pending === "flexible" ? ["Building amenities", "Apartment size", "Commute time"] : active
          ? compact
            ? [
                "Which is the best value?",
                "Which has better sunlight?",
                "What are the biggest downsides?",
              ]
            : [
                "Prioritize sunlight",
                "Show cheaper options",
                "Compare the top two",
              ]
          : examplePrompts
        ).map((prompt) => (
          <Button
            key={prompt}
            size="sm"
            variant="ghost"
            disabled={busy || !chat.ready}
            onClick={() => void submit(prompt)}
            className={chat.preferences.pending !== "none" ? "h-auto min-h-11 max-w-full shrink-0 rounded-full border border-border bg-secondary px-3 py-2 text-sm text-secondary-foreground" : "h-auto min-h-8 max-w-full justify-start whitespace-normal py-2 text-left text-muted-foreground"}
          >
            <ArrowRight className="size-3 shrink-0" />
            {prompt}
          </Button>
        ))}
      </div>
      <div
        className={
          workspace
            ? "max-h-40 shrink-0 overflow-y-auto border-t border-border pt-2"
            : "border-t border-border pt-3"
        }
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-muted-foreground">Your preferences</span>
          <Button
            size="sm"
            variant="ghost"
            disabled={busy}
            aria-expanded={editing}
            onClick={() => setEditing(!editing)}
          >
            <SlidersHorizontal className="size-4" />
            {editing ? "Close preferences" : "Edit Preferences"}
          </Button>
        </div>
        <div className={workspace && !editing ? "hidden" : "mt-2 flex flex-wrap gap-1.5"}>
          {preferenceLabels(c).map((label, i) => (
            <Pill key={`${label}-${i}`} tone="sage">
              {label}
            </Pill>
          ))}
          {!preferenceLabels(c).length && (
            <span className="text-sm text-muted-foreground">No preferences yet</span>
          )}
        </div>
        {editing && (
          <fieldset disabled={busy} className="mt-4 grid min-w-0 gap-3 sm:grid-cols-2">
            <Button variant="primary" onClick={() => { setEditing(false); void submit("Refresh recommendations using my updated preferences"); }}>Update recommendations</Button>
            <Field label="Top priority"><Select value={chat.preferences.topPriority} onChange={e => { const topPriority = e.target.value === "space" ? "space" : e.target.value === "commute" ? "commute" : e.target.value === "light" ? "light" : "none"; chat.setPreferences({ ...chat.preferences, topPriority, lightFirst: topPriority === "light", priorityAnswered: true }); chat.setCriteria({ ...c, sunlight: topPriority === "light" ? "bright" : "any", priorities: topPriority === "space" ? [...c.priorities.filter(x => x !== "light" && x !== "space"), "space"] : c.priorities.filter(x => x !== "light" && x !== "space") }); }}><option value="none">No preference</option><option value="light">Natural sunlight</option><option value="commute">Short commute · unverified</option><option value="space">More space</option></Select></Field>
            <Field label="Flexible preference"><Select value={chat.preferences.flexible} onChange={e => { const flexible = e.target.value === "amenities" ? "amenities" : e.target.value === "size" ? "size" : e.target.value === "commute" ? "commute" : "none"; chat.setPreferences({ ...chat.preferences, flexible, flexibleAnswered: true, low: flexible === "amenities" ? ["Gym", "Pool"] : [] }); }}><option value="none">None specified</option><option value="amenities">Building amenities</option><option value="size">Apartment size</option><option value="commute">Commute time</option></Select></Field>
            <Field label="Location">
              <Input
                value={c.location}
                onChange={(e) => patch({ location: e.target.value })}
                placeholder="DTLA"
              />
            </Field>
            <Field label="Budget">
              <Input
                type="number"
                min={0}
                value={c.budget ?? ""}
                onChange={(e) => patch({ budget: e.target.value ? Number(e.target.value) : null })}
              />
            </Field>
            <Field label="Price basis">
              <Select
                value={c.budgetBasis}
                onChange={(e) =>
                  patch({ budgetBasis: e.target.value === "rent" ? "rent" : "total" })
                }
              >
                <option value="total">All-in monthly total</option>
                <option value="rent">Base rent</option>
              </Select>
            </Field>
            <Field label="Move in by">
              <Input
                type="date"
                value={c.moveIn}
                onChange={(e) => patch({ moveIn: e.target.value })}
              />
            </Field>
            <Field label="Bedrooms">
              <Select
                value={c.beds ?? "any"}
                onChange={(e) =>
                  patch({ beds: e.target.value === "any" ? null : Number(e.target.value) })
                }
              >
                <option value="any">Any</option>
                <option value="0">Studio</option>
                <option value="1">1 bedroom</option>
                <option value="2">2 bedrooms</option>
              </Select>
            </Field>
            <Field label="Bathrooms">
              <Select
                value={c.baths ?? "any"}
                onChange={(e) =>
                  patch({ baths: e.target.value === "any" ? null : Number(e.target.value) })
                }
              >
                <option value="any">Any</option>
                <option value="1">1+</option>
                <option value="2">2+</option>
              </Select>
            </Field>
            <Field label="Minimum size">
              <Input
                type="number"
                min={0}
                value={c.minSize}
                onChange={(e) => patch({ minSize: Number(e.target.value) })}
              />
            </Field>
            <Field label="Pets">
              <Select
                value={c.pet}
                onChange={(e) =>
                  patch({
                    pet:
                      e.target.value === "cats"
                        ? "cats"
                        : e.target.value === "dogs"
                          ? "dogs"
                          : e.target.value === "pet-friendly"
                            ? "pet-friendly"
                            : "any",
                  })
                }
              >
                <option value="any">Any</option>
                <option value="cats">Cats</option>
                <option value="dogs">Dogs</option>
                <option value="pet-friendly">Pet-friendly</option>
              </Select>
            </Field>
            <Field label="Pet verification">
              <Select
                value={String(c.confirmedPetsOnly)}
                onChange={(e) => patch({ confirmedPetsOnly: e.target.value === "true" })}
              >
                <option value="false">Include uncertain policies</option>
                <option value="true">Confirmed eligibility only</option>
              </Select>
            </Field>
            <Field label="Parking">
              <Select
                value={String(c.parking)}
                onChange={(e) => patch({ parking: e.target.value === "true" })}
              >
                <option value="false">Optional</option>
                <option value="true">Required</option>
              </Select>
            </Field>
            <Field label="Sunlight">
              <Select
                value={c.sunlight}
                onChange={(e) =>
                  patch({
                    sunlight:
                      e.target.value === "morning"
                        ? "morning"
                        : e.target.value === "afternoon"
                          ? "afternoon"
                          : e.target.value === "bright"
                            ? "bright"
                            : "any",
                  })
                }
              >
                <option value="any">Any</option>
                <option value="morning">Morning</option>
                <option value="afternoon">Afternoon</option>
                <option value="bright">Bright daytime</option>
              </Select>
            </Field>
            <Field label="Required amenities">
              <Input
                value={c.amenities.join(", ")}
                onChange={(e) =>
                  patch({
                    amenities: e.target.value
                      .split(",")
                      .map((s) => s.trim())
                      .filter(Boolean),
                  })
                }
                placeholder="Gym, In-unit laundry"
              />
            </Field>
            <Button
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() =>
                patch({
                  ...c,
                  location: "",
                  budget: null,
                  beds: null,
                  baths: null,
                  minSize: 0,
                  moveIn: "",
                  pet: "any",
                  parking: false,
                  amenities: [],
                  sunlight: "any",
                  confirmedPetsOnly: false,
                  priorities: [],
                  lifestyle: [],
                  commuteMax: null,
                  sort: "relevance",
                })
              }
            >
              Reset filters
            </Button>
          </fieldset>
        )}
      </div>
    </div>
  );
}
