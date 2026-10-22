import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useLocation } from "@tanstack/react-router";
import { ArrowLeft, Sun, Calculator, MapPin, Columns2 } from "lucide-react";
import { useApartmentChat } from "@/lib/use-apartment-chat";
import { searchApartments } from "@/lib/apartment-search";
import { units } from "@/lib/data";
import { useStore } from "@/lib/store";
import { defaultDiscoverState, type DiscoverState } from "@/lib/discover-state";
import { VoiceDemo } from "./VoiceDemo";
import { ApartmentAssistant } from "./ApartmentAssistant";
import { Button } from "./ui";

interface WorkspaceContext {
  chat: ReturnType<typeof useApartmentChat>;
  open: (prompt?: string) => void;
  active: boolean;
  openVoice: () => void;
  discover: DiscoverState;
  patchDiscover: (patch: Partial<DiscoverState>) => void;
}
const Context = createContext<WorkspaceContext | null>(null);
export function useWorkspace() {
  const value = useContext(Context);
  if (!value) throw new Error("Workspace provider missing");
  return value;
}

export function ApartmentWorkspaceProvider({ children }: { children: ReactNode }) {
  const { state } = useStore();
  const { pathname } = useLocation();
  const [voice, setVoice] = useState(false);
  const [active, setActive] = useState(false);
  const [discover, setDiscover] = useState(defaultDiscoverState);
  const ids = useRef(units.map((u) => u.id));
  const chat = useApartmentChat(() => ids.current);
  ids.current = searchApartments(
    units,
    chat.criteria,
    state.costAssumptions,
    state.sunScenarios,
  ).matches.map((m) => m.unit.id);
  const discoverScroll = useRef(0);
  const pending = useRef("");
  const visible = active && (pathname === "/" || pathname === "/profile");
  const close = () => {
    setActive(false);
    requestAnimationFrame(() => window.scrollTo(0, discoverScroll.current));
  };
  useEffect(() => {
    if (!visible && !voice) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("keydown", escape);
    chat.textarea.current?.focus();
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", escape);
    };
  }, [visible, voice]);
  useEffect(() => {
    if (visible && chat.ready && pending.current) {
      const prompt = pending.current;
      pending.current = "";
      void chat.send(prompt);
    }
  }, [visible, chat.ready, chat.send]);
  const open = (prompt = "") => {
    if (!active) discoverScroll.current = window.scrollY;
    pending.current = prompt;
    setActive(true);
    if (prompt && chat.ready && visible) {
      pending.current = "";
      void chat.send(prompt);
    }
  };
  const busy = chat.status === "submitted" || chat.status === "streaming";
  return (
    <Context.Provider
      value={{
        chat,
        open,
        active,
        openVoice: () => setVoice(true),
        discover,
        patchDiscover: (patch) => setDiscover((s) => ({ ...s, ...patch })),
      }}
    >
      <div inert={visible || voice}>{children}</div>
      {active && (
        <div
          role="dialog"
          inert={voice}
          aria-modal="true"
          aria-label="AI Apartment Hunter"
          className={visible ? "ai-workspace phone-surface fixed inset-0 z-50 flex flex-col bg-background" : "hidden"}
        >
          <header className="flex shrink-0 items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-6">
            <Button variant="ghost" size="sm" onClick={close}>
              <ArrowLeft className="size-4" />
              {pathname === "/profile" ? "Back to Profile" : "Back to Discover"}
            </Button>
          </header>
          <div className="mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col px-4 py-3 sm:px-6">
            <div className="grid shrink-0 grid-cols-2 gap-1 pb-3">
              {[
                {
                  label: "Best Sunlight",
                  icon: Sun,
                  prompt:
                    "Find apartments with the best afternoon sunlight using the sunlight simulation.",
                },
                {
                  label: "True Cost",
                  icon: Calculator,
                  prompt: "Which apartment has the lowest actual monthly cost after known fees?",
                },
                {
                  label: "Commute Match",
                  icon: MapPin,
                  prompt:
                    "Help me evaluate my commute. Ask for my destination, travel mode and maximum duration; explain routing limitations.",
                },
                {
                  label: "Compare Homes",
                  icon: Columns2,
                  prompt:
                    "Compare my selected apartments, or the first two recommendations, on cost, sunlight and trade-offs.",
                },
              ].map((action) => (
                <Button
                  key={action.label}
                  size="sm"
                  variant="outline"
                  disabled={busy || !chat.ready}
                  onClick={() => void chat.send(action.prompt)}
                >
                  <action.icon className="size-4" />
                  {action.label}
                </Button>
              ))}
            </div>
            <ApartmentAssistant chat={chat} workspace workspaceVisible={visible} onVoice={() => setVoice(true)} />
          </div>
        </div>
      )}
      {voice && pathname === "/" && <VoiceDemo chat={chat} onClose={() => setVoice(false)} onReturn={() => { setVoice(false); open(); }} onSelect={async (text) => { setActive(true); await chat.send(text); }} />}
    </Context.Provider>
  );
}
