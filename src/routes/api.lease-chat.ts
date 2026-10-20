import { createFileRoute } from "@tanstack/react-router";
import { generateResponse, streamResponse, GatewayError } from "@lovable.dev/ai-gateway";
import { chatRequestSchema, extractionSchema, type ChatEvent } from "@/lib/chat-contract";
import { searchApartments, lightOf } from "@/lib/apartment-search";
import { units } from "@/lib/data";
import { computeCost, defaultAssumptions } from "@/lib/cost";

export const Route = createFileRoute("/api/lease-chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const origin = request.headers.get("origin");
        if (origin && origin !== new URL(request.url).origin)
          return new Response("Forbidden", { status: 403 });
        if (Number(request.headers.get("content-length") ?? 0) > 300000)
          return new Response("Conversation too large", { status: 413 });
        const reader = request.body?.getReader();
        if (!reader) return Response.json({ error: "Invalid search request" }, { status: 400 });
        const decoder = new TextDecoder();
        let requestText = "";
        let bytes = 0;
        while (true) {
          const chunk = await reader.read();
          if (chunk.done) break;
          bytes += chunk.value.byteLength;
          if (bytes > 300000) {
            await reader.cancel();
            return new Response("Conversation too large", { status: 413 });
          }
          requestText += decoder.decode(chunk.value, { stream: true });
        }
        requestText += decoder.decode();
        let input: unknown;
        try {
          input = JSON.parse(requestText);
        } catch {
          input = null;
        }
        const parsed = chatRequestSchema.safeParse(input);
        if (!parsed.success)
          return Response.json({ error: "Invalid search request" }, { status: 400 });
        const data = parsed.data;
        const encoder = new TextEncoder();
        const body = new ReadableStream({
          async start(controller) {
            const emit = (event: ChatEvent) =>
              controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
            try {
              const schema = {
                type: "object",
                additionalProperties: false,
                properties: {
                  criteria: {
                    type: "object",
                    additionalProperties: false,
                    properties: {
                      location: { type: "string" },
                      budget: { type: ["number", "null"] },
                      budgetBasis: { type: "string", enum: ["rent", "total"] },
                      beds: { type: ["number", "null"] },
                      baths: { type: ["number", "null"] },
                      minSize: { type: "number" },
                      moveIn: { type: "string" },
                      pet: { type: "string", enum: ["any", "cats", "dogs", "pet-friendly"] },
                      confirmedPetsOnly: { type: "boolean" },
                      parking: { type: "boolean" },
                      amenities: { type: "array", items: { type: "string" } },
                      sunlight: { type: "string", enum: ["any", "morning", "afternoon", "bright"] },
                      priorities: {
                        type: "array",
                        items: {
                          type: "string",
                          enum: ["cost", "light", "quiet", "space", "commute", "walkability"],
                        },
                      },
                      commuteMax: { type: ["number", "null"] },
                      lifestyle: { type: "array", items: { type: "string" } },
                      sort: { type: "string", enum: ["relevance", "cost", "size"] },
                    },
                    required: [
                      "location",
                      "budget",
                      "budgetBasis",
                      "beds",
                      "baths",
                      "minSize",
                      "moveIn",
                      "pet",
                      "confirmedPetsOnly",
                      "parking",
                      "amenities",
                      "sunlight",
                      "priorities",
                      "commuteMax",
                      "lifestyle",
                      "sort",
                    ],
                  },
                  action: { type: "string", enum: ["search", "compare", "save", "explain"] },
                  targetIds: { type: "array", items: { type: "string" } },
                },
                required: ["criteria", "action", "targetIds"],
              };
              const extracted = await generateResponse(
                {
                  model: "openai/gpt-6-astra",
                  instructions: `You extract apartment search criteria, never create listings. Return complete updated criteria, retaining prior preferences unless explicitly changed. Current UTC date: ${new Date().toISOString().slice(0, 10)}. Current criteria: ${JSON.stringify(data.criteria)}. Visible results in exact order: ${JSON.stringify(data.visibleIds)}. Comparison selection: ${JSON.stringify(data.comparisonIds)}. Available listings (for name/ID references and amenity spelling only): ${JSON.stringify(units.map((u) => ({ id: u.id, name: u.building, amenities: u.amenities })))}. A monthly budget defaults to total including known fees; only explicitly base-rent budgets use rent. Cats only/confirmed pet eligibility sets confirmedPetsOnly true. Dog/cat ownership sets species and includes pet rent. General pet-friendly need not require verified-only results. Parking includes parking rent but waitlist is uncertain. Do not erase criteria for compare/explain/save. Resolve first two from visible order, named listings by ID, top choices from comparison selection if present. Compare returns at most three real IDs. A sunlight question updates sunlight preference and includes light priority; lowest-cost request sets cost sort/priority. Move-in uses ISO date; next month is first of next month. Broad LA/DTLA normalize to DTLA. Unmeasured lifestyle preferences go in lifestyle; no invented attributes. Amenities are hard requirements only if requested as must-haves. There is no destination-specific routing integration: retain commute destination, travel mode and duration requests as lifestyle text, keep commuteMax null, and do not add commute priority. Never use fixed demo commute minutes for USC or another destination. Questions about value/downside/cost/light of selected choices use compare action.`,
                  input: data.messages,
                  text: {
                    format: { type: "json_schema", name: "apartment_search", strict: true, schema },
                  },
                },
                { signal: request.signal },
              );
              const text = extracted.output
                .flatMap((item) => (item.type === "message" ? item.content : []))
                .filter((p) => p.type === "output_text")
                .map((p) => p.text)
                .join("");
              if (!text)
                throw new Error(
                  "The assistant did not return search preferences. Please rephrase your request.",
                );
              const extraction = extractionSchema.parse(JSON.parse(text));
              // No destination-specific routing is configured. Never apply demo commute minutes as real routing.
              extraction.criteria.commuteMax = null;
              extraction.criteria.priorities = extraction.criteria.priorities.filter(
                (p) => p !== "commute",
              );
              const outcome = searchApartments(
                units,
                extraction.criteria,
                data.assumptions,
                data.scenarios,
              );
              const targetIds = extraction.targetIds.filter((id) => units.some((u) => u.id === id));
              emit({
                type: "result",
                ...extraction,
                targetIds,
                matchedIds: outcome.matches.map((m) => m.unit.id),
                excluded: outcome.excluded,
              });
              const comparison = units
                .filter((u) => targetIds.includes(u.id) || data.comparisonIds.includes(u.id))
                .map((u) => ({
                  ...u,
                  photo: undefined,
                  costBreakdown: computeCost(u.cost, {
                    ...(data.assumptions[u.id] ?? defaultAssumptions),
                    parkingOn:
                      extraction.criteria.parking || Boolean(data.assumptions[u.id]?.parkingOn),
                    petOn:
                      extraction.criteria.pet !== "any" || Boolean(data.assumptions[u.id]?.petOn),
                  }),
                  lightSimulation: lightOf(u, data.scenarios[u.id]),
                }));
              const events = await streamResponse(
                {
                  model: "openai/gpt-6-astra",
                  input: data.messages,
                  instructions: `You are Lease Lens, an apartment hunter. Be concise, helpful and grounded. For search recommendations, give a short conversational explanation in 2–4 sentences and one meaningful tradeoff or uncertainty. Interactive property cards follow your explanation, so do not repeat full listing details or render property cards as HTML or Markdown. Keep side-by-side tables for explicit comparison questions only. Every factual claim must be supported by the supplied listing/calculation data. Never invent facts, listings, fees, availability or cross-platform/live search. No routing integration is configured: explain that commute times to a user destination cannot be verified, ask for destination/mode/duration when needed, and only use neighborhood and transit POI information; fixed demo workplace times do not apply. The catalog is fictional DEMO DATA. Current criteria ${JSON.stringify(extraction.criteria)}. Completed action ${extraction.action}; target IDs ${JSON.stringify(targetIds)}. Deterministic search results ${JSON.stringify(outcome.matches.map(({ unit, ...match }) => ({ ...match, listing: { ...unit, photo: undefined } })))}. Exclusions ${JSON.stringify(outcome.excluded)}. Comparison data ${JSON.stringify(comparison)}. Cost breakdowns distinguish base rent, recurring fees, parking/pet charges, utilities estimates, insurance, temporary credits, post-credit payments and lease-average costs. Light values are spring simulation intensity 0..1 or user's custom scenarios, not measurements. Yearless availability is unverified, not a live vacancy check. No noise report does not imply quiet. Explain meaningful tradeoffs and uncertainty. Don't override hard requirements or secretly relax budget. If no matches, explain which requirements blocked them and offer a specific refinement. Don't claim unknown fees are zero. Computed scores only: 60 hard-fit baseline plus 40 average requested soft fit minus uncertainty penalty. Compare selected targets side by side using a small markdown table (cost, light, space, pets/parking) and recommendation conditional on preferences. Ask at most one genuinely necessary question. Save/compare target selection updates have been sent to UI; don't claim successful save if target list is empty.`,
                },
                { signal: request.signal },
              );
              let completed = false;
              for await (const event of events) {
                if (event.type === "response.output_text.delta")
                  emit({ type: "delta", text: event.delta });
                if (event.type === "response.refusal.delta")
                  emit({ type: "delta", text: event.delta });
                if (event.type === "response.completed") completed = true;
              }
              if (!completed)
                throw new Error("The response ended early. Your search results are preserved.");
              emit({ type: "done" });
            } catch (error) {
              if (!request.signal.aborted) {
                if (error instanceof GatewayError)
                  console.error("Lease Lens AI failure", {
                    code: error.code,
                    outcome: error.outcome,
                    ids: error.ids,
                  });
                emit({
                  type: "error",
                  message:
                    error instanceof GatewayError
                      ? error.httpStatus === 402
                        ? "AI credits are unavailable. Add credits to continue; your search is preserved."
                        : "The AI request could not finish. Your search is preserved; try again when the service is available."
                      : "The assistant could not finish this request. Your search is preserved.",
                });
              }
            } finally {
              controller.close();
            }
          },
        });
        return new Response(body, {
          headers: { "Content-Type": "application/x-ndjson", "Cache-Control": "no-store" },
        });
      },
    },
  },
});
