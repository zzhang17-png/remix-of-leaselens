import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/ai-search")({
  head: () => ({
    meta: [
      { title: "AI Search — Lease Lens" },
      {
        name: "description",
        content:
          "Describe your apartment preferences and explore grounded demo recommendations with interactive property cards.",
      },
      { property: "og:title", content: "AI Search — Lease Lens" },
      {
        property: "og:description",
        content:
          "A conversational apartment search with transparent costs, sunlight estimates, and shared saved listings.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  beforeLoad: () => {
    throw redirect({ to: "/", hash: "discover", replace: true });
  },
});
