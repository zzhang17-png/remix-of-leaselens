import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { defaultPreferences, generateChecklist, getUnit, seedCommunity } from "./data";
import { confirmTourBooking, type TourBookingDetails } from './tour-booking';
import type {
  ChecklistItem,
  CommunityPost,
  Concern,
  CostAssumptions,
  FeedbackEntry,
  Observation,
  Preferences,
  SavedStatus,
  SavedUnit,
  SunScenario,
  Tour,
} from "./types";

import { useDemoTools } from "@/components/DemoToolsProvider";
import { asTour, addVisit, updateVisit, logActivity } from "./mock-tools";
import { normalizeCompareIds, toggleCompareId } from "./compare-selection";
import { clearedStoredPreferences, PREFERENCES_CLEARED_EVENT } from './privacy-data';

const KEY = "lease-lens-v1";

interface State {
  preferences: Preferences;
  saved: SavedUnit[];
  /** real-data mode: saved building IDs (unit saves are unchanged) */
  savedBuildings: string[];
  compare: string[];
  costAssumptions: Record<string, CostAssumptions>;
  sunScenarios: Record<string, SunScenario>;
  compareScenarios: Record<string, SunScenario>;
  tours: Tour[];
  observations: Observation[];
  concerns: Concern[];
  community: CommunityPost[];
  feedback: FeedbackEntry[];
  notInterestedSent: string[];
}

const initialState: State = {
  preferences: defaultPreferences,
  saved: [],
  savedBuildings: [],
  compare: [],
  costAssumptions: {},
  sunScenarios: {},
  compareScenarios: {},
  tours: [],
  observations: [],
  concerns: [],
  community: seedCommunity,
  feedback: [],
  notInterestedSent: [],
};

export interface Toast {
  id: number;
  message: string;
  undo?: (() => void) | undefined;
}

interface Ctx {
  state: State;
  hydrated: boolean;
  update: (fn: (s: State) => State) => void;
  toggleSave: (unitId: string) => void;
  isBuildingSaved: (buildingId: string) => boolean;
  toggleSavedBuilding: (buildingId: string) => void;
  isSaved: (unitId: string) => boolean;
  setStatus: (unitId: string, status: SavedStatus) => void;
  removeSaved: (unitId: string) => void;
  toggleCompare: (unitId: string) => void;
  setCompare: (ids: string[]) => void;
  setAssumptions: (unitId: string, a: CostAssumptions) => void;
  setScenario: (unitId: string, s: SunScenario) => void;
  useScenarioInCompare: (unitId: string) => void;
  addConcern: (c: Omit<Concern, "id" | "date">) => void;
  updateConcern: (id: string, patch: Partial<Concern>) => void;
  addObservation: (o: Omit<Observation, "id">) => void;
  updateObservation: (id: string, patch: Partial<Observation>) => void;
  removeObservation: (id: string) => void;
  planTour: (unitId: string, date: string, time: string) => void;
  confirmTour: (input: TourBookingDetails) => string | null;
  updateTour: (id: string, patch: Partial<Tour>) => void;
  updateChecklistItem: (tourId: string, itemId: string, patch: Partial<ChecklistItem>) => void;
  addChecklistItem: (tourId: string, question: string, topic: string) => void;
  addPost: (p: Omit<CommunityPost, "id" | "date">) => void;
  updatePost: (id: string, patch: Partial<CommunityPost>) => void;
  addFeedback: (f: Omit<FeedbackEntry, "id" | "date">) => void;
  setPreferences: (p: Preferences) => void;
  resetDemo: () => void;
  toast: (message: string, undo?: () => void) => void;
  toasts: Toast[];
  dismissToast: (id: number) => void;
}

const StoreContext = createContext<Ctx | null>(null);

const uid = () => Math.random().toString(36).slice(2, 10);
const today = () => new Date().toISOString().slice(0, 10);

export function StoreProvider({ children }: { children: ReactNode }) {
  const tools = useDemoTools();
  const [state, setState] = useState<State>(initialState);
  const [hydrated, setHydrated] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toastId = useRef(0);
  const remoteWrite = useRef(false);
  useEffect(() => {
    const receive = (event: StorageEvent) => {
      if (event.key !== KEY || !event.newValue) return;
      try {
        const parsed = JSON.parse(event.newValue) as State;
        if (!Array.isArray(parsed.saved) || !Array.isArray(parsed.compare) || !parsed.saved.every(s => typeof s.unitId === 'string') || !parsed.compare.every(id => typeof id === 'string')) return;
        remoteWrite.current = true;
        setState(s => ({ ...s, saved: parsed.saved, compare: normalizeCompareIds(parsed.compare), ...(parsed.preferences ? { preferences: parsed.preferences } : {}) }));
      } catch { /* ignore invalid remote state */ }
    };
    window.addEventListener('storage', receive);
    return () => window.removeEventListener('storage', receive);
  }, []);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as State;
        setState({ ...initialState, ...parsed, compare: normalizeCompareIds(parsed.compare), tours: [] });
      }
    } catch {
      /* ignore corrupt storage */
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    if (remoteWrite.current) { remoteWrite.current = false; return; }
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      setToasts((t) => [
        ...t,
        { id: ++toastId.current, message: "Storage is full — photos may not be saved." },
      ]);
    }
  }, [state, hydrated]);

  const update = useCallback((fn: (s: State) => State) => setState(fn), []);
  useEffect(() => {
    const clear = () => setState(s => clearedStoredPreferences(s));
    window.addEventListener(PREFERENCES_CLEARED_EVENT, clear);
    return () => window.removeEventListener(PREFERENCES_CLEARED_EVENT, clear);
  }, []);

  const toast = useCallback((message: string, undo?: () => void) => {
    const id = ++toastId.current;
    setToasts((t) => [...t, { id, message, undo }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 7000);
  }, []);

  const dismissToast = useCallback(
    (id: number) => setToasts((t) => t.filter((x) => x.id !== id)),
    [],
  );

  const value = useMemo<Ctx>(() => {
    const isSaved = (unitId: string) => state.saved.some((s) => s.unitId === unitId);

    return {
      state: { ...state, tours: tools.state.visits.map(asTour) },
      hydrated,
      update,
      toasts,
      toast,
      dismissToast,
      isSaved,
      isBuildingSaved(buildingId) {
        return state.savedBuildings.includes(buildingId);
      },
      toggleSavedBuilding(buildingId) {
        const removing = state.savedBuildings.includes(buildingId);
        setState((s) => ({
          ...s,
          savedBuildings: s.savedBuildings.includes(buildingId)
            ? s.savedBuildings.filter((id) => id !== buildingId)
            : [...s.savedBuildings, buildingId],
        }));
        if (removing) toast("Removed from Saved", () => setState(s => ({
          ...s, savedBuildings: s.savedBuildings.includes(buildingId) ? s.savedBuildings : [...s.savedBuildings, buildingId],
        })));
      },
      toggleSave(unitId) {
        const existing = state.saved.find((s) => s.unitId === unitId);
        if (existing) {
          setState((s) => ({ ...s, saved: s.saved.filter((x) => x.unitId !== unitId) }));
          toast("Removed from Saved", () =>
            setState((s) => ({ ...s, saved: s.saved.some(x => x.unitId === unitId) ? s.saved : [...s.saved, existing] })),
          );
        } else {
          const entry: SavedUnit = { unitId, status: "Considering", savedAt: today() };
          setState((s) => ({ ...s, saved: [...s.saved, entry] }));
          toast("Saved to My Space.", () =>
            setState((s) => ({ ...s, saved: s.saved.filter((x) => x.unitId !== unitId) })),
          );
        }
      },
      setStatus(unitId, status) {
        setState((s) => ({
          ...s,
          saved: s.saved.some((x) => x.unitId === unitId)
            ? s.saved.map((x) => (x.unitId === unitId ? { ...x, status } : x))
            : [...s.saved, { unitId, status, savedAt: today() }],
        }));
      },
      removeSaved(unitId) {
        const existing = state.saved.find((s) => s.unitId === unitId);
        setState((s) => ({ ...s, saved: s.saved.filter((x) => x.unitId !== unitId) }));
        toast("Removed from Saved. Tour notes kept.", () => {
          if (existing) setState((s) => ({ ...s, saved: [...s.saved, existing] }));
        });
      },
      toggleCompare(unitId) {
        setState((s) => {
          if (!s.compare.includes(unitId) && s.compare.length >= 3) {
            toast("Compare holds three apartments — remove one before adding another.");
            return s;
          }
          return { ...s, compare: toggleCompareId(s.compare, unitId) };
        });
      },
      setCompare(ids) {
        setState((s) => ({ ...s, compare: normalizeCompareIds(ids) }));
      },
      setAssumptions(unitId, a) {
        setState((s) => ({ ...s, costAssumptions: { ...s.costAssumptions, [unitId]: a } }));
      },
      setScenario(unitId, sc) {
        setState((s) => ({ ...s, sunScenarios: { ...s.sunScenarios, [unitId]: sc } }));
      },
      useScenarioInCompare(unitId) {
        setState((s) => {
          const sc = s.sunScenarios[unitId];
          if (!sc) return s;
          return { ...s, compareScenarios: { ...s.compareScenarios, [unitId]: sc } };
        });
        toast("Custom scenario now used in Compare.");
      },
      addConcern(c) {
        setState((s) => ({
          ...s,
          concerns: [...s.concerns, { ...c, id: uid(), date: today() }],
        }));
        toast("Concern saved to My Space.");
      },
      updateConcern(id, patch) {
        setState((s) => ({
          ...s,
          concerns: s.concerns.map((c) => (c.id === id ? { ...c, ...patch } : c)),
        }));
      },
      addObservation(o) {
        setState((s) => ({ ...s, observations: [...s.observations, { ...o, id: uid() }] }));
        toast("Observation recorded.");
      },
      updateObservation(id, patch) {
        setState((s) => ({
          ...s,
          observations: s.observations.map((o) => (o.id === id ? { ...o, ...patch } : o)),
        }));
      },
      removeObservation(id) {
        const existing = state.observations.find((o) => o.id === id);
        setState((s) => ({ ...s, observations: s.observations.filter((o) => o.id !== id) }));
        toast("Observation deleted.", () => {
          if (existing)
            setState((s) => ({ ...s, observations: [...s.observations, existing] }));
        });
      },
      confirmTour(input) {
        const unit = getUnit(input.unitId);
        if (!unit) return null;
        const checklist: ChecklistItem[] = generateChecklist(input.unitId).map((q) => ({
          id: uid(),
          topic: q.topic,
          question: q.question,
          status: "To check",
          answer: "",
        }));
        tools.setState(s => confirmTourBooking(s, unit, { ...input, checklist }));
        setState((s) => ({
          ...s,
          saved: s.saved.some((x) => x.unitId === input.unitId)
            ? s.saved.map((x) => (x.unitId === input.unitId ? { ...x, status: "Tour planned" } : x))
            : [...s.saved, { unitId: input.unitId, status: "Tour planned", savedAt: today() }],
        }));
        toast("Demo tour confirmed. Confirmation added to your LeaseLens Inbox.");
        return input.id;
      },
      planTour(unitId, date, time) {
        const checklist: ChecklistItem[] = generateChecklist(unitId).map((q) => ({
          id: uid(),
          topic: q.topic,
          question: q.question,
          status: "To check",
          answer: "",
        }));
        const id = crypto.randomUUID();
        tools.setState(s=>logActivity(addVisit(s,{id,unitId,date,time,notes:"",checklist,title:"Apartment Tour",type:"Personal Apartment Tour"}),unitId,`Tour planned · ${date} at ${time}`,id));
        setState((s) => ({
          ...s,
          saved: s.saved.some((x) => x.unitId === unitId)
            ? s.saved.map((x) => (x.unitId === unitId ? { ...x, status: "Tour planned" } : x))
            : [...s.saved, { unitId, status: "Tour planned", savedAt: today() }],
        }));
        toast("Tour planned in this demo — nothing was booked with the property.");
      },
      updateTour(id, patch) {
        const {completed,...rest}=patch;
        tools.setState(s=>updateVisit(s,id,{...rest,...(completed===undefined?{}:{status:completed?'Completed' as const:'Planned' as const})}));
      },
      updateChecklistItem(tourId, itemId, patch) {
        tools.setState(s=>({...s,visits:s.visits.map(t=>t.id===tourId?{...t,checklist:t.checklist.map(c=>c.id===itemId?{...c,...patch}:c)}:t)}));
      },
      addChecklistItem(tourId, question, topic) {
        tools.setState(s=>({...s,visits:s.visits.map(t=>t.id===tourId?{...t,checklist:[...t.checklist,{id:uid(),topic,question,status:"To check" as const,answer:"",custom:true}]}:t)}));
      },
      addPost(p) {
        setState((s) => ({
          ...s,
          community: [{ ...p, id: uid(), date: today(), mine: true }, ...s.community],
        }));
        toast("Posted in this demo — stored on this device only.");
      },
      updatePost(id, patch) {
        setState((s) => ({
          ...s,
          community: s.community.map((p) => (p.id === id ? { ...p, ...patch } : p)),
        }));
      },
      addFeedback(f) {
        setState((s) => ({ ...s, feedback: [...s.feedback, { ...f, id: uid(), date: today() }] }));
        toast("Feedback saved in this demo.");
      },
      setPreferences(p) {
        setState((s) => ({ ...s, preferences: p }));
      },
      resetDemo() {
        setState(initialState);
        try {
          localStorage.removeItem(KEY);
        } catch {
          /* ignore */
        }
        toast("Demo data reset.");
      },
    };
  }, [state, hydrated, toasts, toast, dismissToast, update, tools]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): Ctx {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}
