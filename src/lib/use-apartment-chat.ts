import { useCallback, useEffect, useRef, useState } from "react";
import type { UIMessage, ChatStatus } from "ai";
import { criteriaSchema, emptyCriteria, type SearchCriteria } from "./apartment-search";
import { chatEventSchema } from "./chat-contract";
import { useStore } from "./store";
import { JOURNEY_KEY } from "./demo-preferences";
import { isNoiseVerification } from "./mock-tools";

const KEY = "lease-lens-ai-search-v1";
export function useApartmentChat(visibleIds: string[] | (() => string[]), comparisonMode = false) {
  const { state, setCompare, toggleSave, isSaved } = useStore();
  const [messages, setMessages] = useState<UIMessage[]>([]);
  const [criteria, setCriteria] = useState<SearchCriteria>(emptyCriteria);
  const [status, setStatus] = useState<ChatStatus>("ready");
  const [error, setError] = useState("");
  const [storageError, setStorageError] = useState("");
  const [ready, setReady] = useState(false);
  const abort = useRef<AbortController | null>(null);
  const textarea = useRef<HTMLTextAreaElement | null>(null);
  const messagesRef = useRef(messages);
  messagesRef.current = messages;
  useEffect(() => {
    try {
      const saved = localStorage.getItem(KEY);
      if (!saved) {
        const journey = JSON.parse(localStorage.getItem(JOURNEY_KEY) || "null");
        const initial = criteriaSchema.safeParse(journey?.preferences);
        if (initial.success) setCriteria(initial.data);
      }
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        if (typeof parsed === "object" && parsed && "criteria" in parsed && "messages" in parsed) {
          const c = criteriaSchema.safeParse(parsed.criteria);
          if (c.success) setCriteria(c.data);
          if (Array.isArray(parsed.messages)) {
            const restored = parsed.messages.filter(
              (m): m is UIMessage =>
                typeof m === "object" &&
                m !== null &&
                typeof m.id === "string" &&
                ["user", "assistant"].includes(m.role) &&
                Array.isArray(m.parts),
            );
            setMessages(restored);
          }
        }
      }
    } catch {
      setStorageError("Browser history is unavailable. This search will remain in this session.");
    }
    setReady(true);
    textarea.current?.focus();
    return () => abort.current?.abort();
  }, []);
  useEffect(() => {
    if (!ready || status === "submitted" || status === "streaming") return;
    try {
      localStorage.setItem(KEY, JSON.stringify({ messages, criteria }));
    } catch {
      setStorageError("Browser history could not be saved. This search remains in this session.");
    }
  }, [messages, criteria, ready, status]);
  useEffect(() => {
    const receive = (event: Event) => { if (event instanceof CustomEvent) { const parsed = criteriaSchema.safeParse(event.detail); if (parsed.success) setCriteria(parsed.data); } };
    window.addEventListener('lease-preferences', receive);
    return () => window.removeEventListener('lease-preferences', receive);
  }, []);
  const send = useCallback(
    async (content: string) => {
      if (!content.trim() || abort.current) return;
      setError("");
      const user: UIMessage = {
        id: crypto.randomUUID(),
        role: "user",
        parts: [{ type: "text", text: content }],
      };
      const assistantId = crypto.randomUUID();
      const history = [...messagesRef.current, user];
      if (isNoiseVerification(content)) {
        const reply: UIMessage = { id: assistantId, role: "assistant", parts: [
          { type: "text", text: "I can't confirm whether Solana Court 804 is quiet at night based on the available listing information. The demo listing reports street noise on the west face on Friday–Saturday nights; this is not a guarantee of unit-level conditions. But I can help you verify it before making a decision." },
          { type: "dynamic-tool", toolName: "verify_property", toolCallId: assistantId, state: "output-available", input: { request: content }, output: { unitId: "solana-804" } },
        ] };
        messagesRef.current = [...history, reply];
        setMessages(messagesRef.current);
        setStatus("ready");
        return;
      }
      setMessages([
        ...history,
        {
          id: assistantId,
          role: "assistant",
          parts: [
            {
              type: "dynamic-tool",
              toolName: "search_apartments",
              toolCallId: assistantId,
              state: "input-available",
              input: { request: content },
            },
          ],
        },
      ]);
      setStatus("submitted");
      textarea.current?.focus();
      const controller = new AbortController();
      abort.current = controller;
      const update = (fn: (m: UIMessage) => UIMessage) =>
        setMessages((ms) => ms.map((m) => (m.id === assistantId ? fn(m) : m)));
      try {
        const response = await fetch("/api/lease-chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            messages: history.map((m) => ({
              role: m.role,
              content: m.parts
                .filter((p) => p.type === "text")
                .map((p) => p.text)
                .join("\n"),
            })),
            criteria,
            comparisonIds: state.compare,
            visibleIds: comparisonMode
              ? state.compare
              : typeof visibleIds === "function"
                ? visibleIds()
                : visibleIds,
            assumptions: state.costAssumptions,
            scenarios: comparisonMode ? state.compareScenarios : state.sunScenarios,
          }),
        });
        if (!response.ok || !response.body)
          throw new Error("The assistant is unavailable. Your message is preserved.");
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let text = "";
        let done = false;
        while (true) {
          const next = await reader.read();
          buffer += decoder.decode(next.value, { stream: !next.done });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";
          for (const line of lines) {
            if (!line.trim()) continue;
            const event = chatEventSchema.parse(JSON.parse(line));
            if (event.type === "result") {
              setCriteria(event.criteria);
              if (event.action === "compare" && event.targetIds.length) setCompare(event.targetIds);
              if (event.action === "save")
                event.targetIds.forEach((id) => {
                  if (!isSaved(id)) toggleSave(id);
                });
              update((m) => ({
                ...m,
                parts: [
                  {
                    type: "dynamic-tool",
                    toolName: "search_apartments",
                    toolCallId: assistantId,
                    state: "output-available",
                    input: event.criteria,
                    output: {
                      matches: event.matchedIds.length,
                      matchedIds: event.matchedIds,
                      criteria: event.criteria,
                      assumptions: state.costAssumptions,
                      scenarios: comparisonMode ? state.compareScenarios : state.sunScenarios,
                      excluded: event.excluded,
                      action: event.action,
                    },
                  },
                ],
              }));
            }
            if (event.type === "delta") {
              text += event.text;
              setStatus("streaming");
              update((m) => ({
                ...m,
                parts: [...m.parts.filter((p) => p.type !== "text"), { type: "text", text }],
              }));
            }
            if (event.type === "error") throw new Error(event.message);
            if (event.type === "done") done = true;
          }
          if (next.done) break;
        }
        if (!done)
          throw new Error("The response stopped early. Your search results are preserved.");
        setStatus("ready");
      } catch (e) {
        if (controller.signal.aborted) setStatus("ready");
        else {
          const message =
            e instanceof Error ? e.message : "The assistant could not finish this request.";
          setError(message);
          setStatus("error");
          update((m) => ({
            ...m,
            parts: m.parts.map((p) =>
              p.type === "dynamic-tool" && p.state === "input-available"
                ? { ...p, state: "output-error", errorText: message }
                : p,
            ),
          }));
        }
      } finally {
        abort.current = null;
        textarea.current?.focus();
      }
    },
    [
      criteria,
      state.compare,
      state.costAssumptions,
      state.sunScenarios,
      state.compareScenarios,
      visibleIds,
      comparisonMode,
      setCompare,
      isSaved,
      toggleSave,
    ],
  );
  const reset = () => {
    abort.current?.abort();
    setMessages([]);
    setCriteria(emptyCriteria);
    setError("");
    setStatus("ready");
    textarea.current?.focus();
  };
  return {
    messages,
    criteria,
    setCriteria,
    status,
    error,
    storageError,
    ready,
    send,
    confirmLocal: (text: string) => {
      const message: UIMessage = { id: crypto.randomUUID(), role: "assistant", parts: [{ type: "text", text: `${text} This is a local demo action; nothing was sent or booked.` }] };
      messagesRef.current = [...messagesRef.current, message];
      setMessages(messagesRef.current);
    },
    reset,
    textarea,
    stop: () => abort.current?.abort(),
  };
}
