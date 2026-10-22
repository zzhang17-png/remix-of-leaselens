import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useLocation } from "@tanstack/react-router";
import { useApartmentChat } from "@/lib/use-apartment-chat";
import { searchApartments } from "@/lib/apartment-search";
import { units } from "@/lib/data";
import { useStore } from "@/lib/store";
import { defaultDiscoverState, type DiscoverState } from "@/lib/discover-state";
import { VoiceDemo } from "./VoiceDemo";
import { DesktopApartmentSearch } from "./DesktopApartmentSearch";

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
          <DesktopApartmentSearch onClose={close} onVoice={() => setVoice(true)} />
        </div>
      )}
      {voice && pathname === "/" && <VoiceDemo chat={chat} onClose={() => setVoice(false)} onReturn={() => { setVoice(false); open(); }} onSelect={async (text) => { setActive(true); await chat.send(text); }} />}
    </Context.Provider>
  );
}
