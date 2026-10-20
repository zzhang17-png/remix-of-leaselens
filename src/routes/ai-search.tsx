import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/ai-search")({
  head: () => ({
    meta: [
      { title: "Continue in Discover — Lease Lens" },
      {
        name: "description",
        content:
          "AI apartment search is now part of Discover, alongside manual filters and the same interactive demo listings.",
      },
      { property: "og:title", content: "Continue in Discover — Lease Lens" },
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
