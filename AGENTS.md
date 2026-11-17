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
- Use the pure browser-local conversation engine for Ask Lease Lens; preserve the unused server Gateway endpoint without calling it from demo chat, so presentations need no paid integration.
- Route informational apartment questions through the pure listing-answer module before preference extraction; derive summaries from shared listing records and retain the latest meaningful answer/search context through confirmations so questions cannot change eligibility or manual selections.
- Keep chat state separate from existing saved-listing state, restored after hydration; share the conversation across discovery and comparison.
- Keep manual Discover state and full-screen AI workspace state independent in a root provider so detail navigation preserves both; AI searches must never mutate manual filters or stored cost assumptions. Render message-bound recommendations through shared listing cards and use an explicit detail return marker.

- Keep renter onboarding and account profiles in a root provider; public browsing stays guest-accessible and only owner-scoped profiles sync to Cloud.
- Store additional fictional inventory in a shared typed data module and render voice simulation through the existing text-chat send path; this avoids duplicate matching engines.
- Keep mock mail, visits and verification progress in a hydration-restored root provider and pure shared state rules; confirmed local actions must never imply external delivery, bookings or verified listing facts.
- Use a wide desktop shell with top navigation and responsive grids; retain compact mobile layouts and bottom navigation so laptop presentation does not constrain existing tools.
- Route scripted noise verification through the shared chat send path with typed tool output; voice and text share conversation and confirmed mock action state.

- Calendar visits are the canonical tour records; adapt legacy tour consumers and import legacy storage once by stable ID to avoid disconnected or duplicate events.
- Mail drafting and simulated replies remain local; real Gmail sends use authenticated confirmed server actions, immutable durable request IDs, owner-scoped receipts, and the named demo connection only. Never retry ambiguous delivery or convert mock replies into real evidence.

- Keep simulated reply evidence separate from listing facts and cost assumptions; deterministic analysis uses only message content and explicit local verification confirmation.

- Recompute message-bound personalized scores through the shared conversation engine using snapshotted criteria and assumptions; exclude hard violations and omit unavailable destination routing factors rather than fabricating them.
- The shared conversation module owns sequential clarification and explicit handoff alternatives; alternative cards retain failed-constraint reasons and cannot silently enter eligible matching results.
- Dedicated AI Search consumes the root workspace chat without a second hook instance; its full-viewport shell and explicit detail-return marker preserve ongoing chat across navigation, and Profile opens that internal route in a new tab.
- Dedicated AI Search derives completed results mode from shared conversation output; local expand/edit controls preserve the conversation while result cards use document scrolling instead of a fixed-height dashboard.
- Both AI entry points render the shared search presentation with a single main content scroller below its header; latest assistant ID resets history focus and scroll after rendering, while an explicitly expanded inline composer never overlays results. Discover opens the workspace only on submission, not input focus.
- Browser storage events synchronize the shared conversation, intentional Save/Compare and validated mock-tool state between tabs without echo persistence; local storage remains last-writer-wins for simultaneous edits.
- Store unscheduled tour intent as canonical Calendar visits with empty date/time until the renter chooses them, so saved, detail and Calendar views share stable IDs without invented appointments.
- Compare renders only the root store's normalized manual selection IDs in the existing matrix; never consume conversation recommendations, so AI refinements cannot change the user's shortlist.
- Keep user-supplied listing uploads in a validated, browser-local directory separate from fictional inventory until source fields can support existing calculations; never fill missing facts with demo defaults.
- The MV3 Gmail companion opens editable Gmail compose URLs without inbox access or automatic delivery; keep it separate from simulated Mail and persist drafts with chrome.storage.local.
- Keep values shared by route search validation and split route components in browser-safe library modules so generated route chunks can import them consistently.
- Building covers use verified filename-to-building-ID mappings or explicit user assignments and committed Lovable Assets pointers; unavailable uploads retain placeholders and rendering labels stay visible on cards and details.
- Keep location choices and address-reviewed building assignments in a pure shared module; Discover and search use the same predicate while Map consumes filtered Discover rows. Preserve raw source neighborhoods; uncertain areas stay region-wide only. Explicit onboarding/profile location updates initialize persisted Discover location, never other filters; AI refinements remain independent.

- Derive empty-search adjustment counts in the pure search-guidance module using existing eligibility rules; suggestions change one preference only when explicitly chosen.
- Display furniture status through a shared explicit-status fallback to Not Specified; keep it separate from furniture evaluation and never derive it from photos.
- Google status uses authenticated identity-only checks with the two named demo connection keys; reject other accounts and keep existing Mail/Calendar simulated to prevent unintended access or delivery.
