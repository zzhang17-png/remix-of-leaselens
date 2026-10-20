import { useApartmentChat } from "@/lib/use-apartment-chat";
import { useStore } from "@/lib/store";
import { ApartmentAssistant } from "./ApartmentAssistant";

export function AIComparison() {
  const { state } = useStore();
  const chat = useApartmentChat(state.compare, true);
  return (
    <section className="border-y border-border py-5">
      <h2 className="mb-4 text-lg font-semibold">Ask Lease Lens about your shortlist</h2>
      <ApartmentAssistant chat={chat} compact />
    </section>
  );
}
