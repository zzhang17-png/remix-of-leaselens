import { createFileRoute } from "@tanstack/react-router";
import { DesktopApartmentSearch } from '@/components/DesktopApartmentSearch';

export const Route = createFileRoute("/ai-search")({
  head: () => ({
    meta: [
      { title: "Personalized AI apartment search — Lease Lens" },
      {
        name: "description",
        content:
          "Find your apartment through profile-aware conversations, interactive preferences and honest demo recommendations.",
      },
      { property: "og:title", content: "Personalized AI apartment search — Lease Lens" },
      {
        property: "og:description",
        content:
          "A conversational apartment search with transparent costs, sunlight estimates, and shared saved listings.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DesktopApartmentSearch,
});
