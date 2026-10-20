<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Keep apartment matching in a pure shared module; AI extracts criteria but deterministic rules own eligibility, costs, scores, and uncertainty.
- Use the Gateway SDK only inside server execution boundaries; validate complete conversation input and stream typed updates to AI Elements.
- Keep chat state separate from existing saved-listing state, restored after hydration; share the conversation across discovery and comparison.
- Keep traditional Discover at / and conversational discovery at /ai-search; render chat recommendations from structured listing IDs through shared cards so browsing remains independent of chat preferences.
