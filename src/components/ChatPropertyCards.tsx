import { units } from "@/lib/data";
import { useStore } from "@/lib/store";
import { chatRecommendations } from "@/lib/chat-recommendations";
import { UnitCard } from "./UnitCard";
import { BuildingMatchCards } from "./BuildingCard";
import { REAL_DATA_ENABLED } from "@/lib/data";

export function ChatPropertyCards({ output }: { output: unknown }) {
  const { state } = useStore();
  const matches = chatRecommendations(output, units, state.costAssumptions, state.sunScenarios);
  if (!matches.length) return null;
  if (REAL_DATA_ENABLED) {
    return (
      <div aria-label="Recommended apartments" className="mt-4 grid min-w-0 gap-4 md:grid-cols-2 xl:grid-cols-3">
        <BuildingMatchCards matches={matches} />
      </div>
    );
  }
  return (
    <div
      aria-label="Recommended apartments"
      className="mt-4 grid min-w-0 gap-4 md:grid-cols-2 xl:grid-cols-3"
    >
      {matches.map((match) => (
        <UnitCard key={match.unit.id} unit={match.unit} match={match} alternativeReasons={match.alternativeReasons} fromAI />
      ))}
    </div>
  );
}
