# Phase 1: Real Google Connections

## Current findings
- Lovable's per-user Gmail (`google_mail`) and Google Calendar (`google_calendar`) connectors are available and enabled.
- Neither service has a workspace OAuth client configured yet. A workspace admin or owner must configure and link these clients before real consent can work; offline access must be enabled.
- Profile already has real renter sign-in through `RenterProvider`. Server functions already attach renter authentication in `src/start.ts`.
- Existing Mail, Calendar, Gmail Companion and apartment chat are local demo tools. They will remain unchanged.

## Scope
Add only a **Google Connections** section to the existing Profile page, with separate service rows:
- Connect Gmail / Connect Google Calendar
- Real connection status, connected Google account email and last successful connection-check time
- Reconnect and Disconnect controls, plus a Revoke Access link to Google's third-party account permissions
- Loading, disconnected, connected, authorization failure and permission-expired states
- Guests see a sign-in requirement; no anonymous or shared-account connections

No email sends, Gmail drafts, reply reads, calendar creation or tour bookings in Phase 1. No mock connection states and no automatic publishing.

## Required setup
A workspace admin/owner must create the Google OAuth web client in **App User Connectors** and then link it separately to Gmail and Calendar. One Google OAuth client can support both products, but each renter authorizes each service separately.

Register this exact authorized Google redirect URI:
`https://connector-gateway.lovable.dev/api/v1/app-users/oauth2/callback`

This callback domain belongs to Lovable; the builder cannot verify lovable.dev or lovable.app. Do not substitute the published app URL or add a callback forwarder. If Google demands domain ownership verification, that must be resolved by the OAuth client/domain owners before proceeding.

Enable the Gmail and Calendar APIs and offline access. For a presentation, explicitly add eligible test users if the Google OAuth app is in Testing. Testing grants expire after seven days; publish the OAuth app or use Internal audience when appropriate. Gmail read access may require Google's restricted-scope verification for public rollout.

## Permissions and limitations
- Gmail: `https://www.googleapis.com/auth/gmail.send` and `https://www.googleapis.com/auth/gmail.readonly`, plus `https://www.googleapis.com/auth/userinfo.email` to show account identity. No modify, delete, labels, compose or full-mail scope.
- Google does **not** offer a standard Gmail scope restricted to LeaseLens-created threads. Readonly permission is mailbox-wide. Later server code must enforce an owner-scoped allowlist of stored LeaseLens thread IDs and never list or retrieve unrelated inbox messages. We cannot honestly claim Google itself enforces thread-only access.
- Calendar: default to `https://www.googleapis.com/auth/calendar.app.created`, plus `https://www.googleapis.com/auth/userinfo.email`. This limits future tours to a dedicated LeaseLens-created secondary calendar instead of requesting access to existing personal calendars. That calendar will only be created in a later phase after explicit confirmation. Primary-calendar events would require the broader `calendar.events.owned` scope.
- Phase 1 requests these future-action permissions but performs only account-identity/connection checks. It will not send test mail, read message bodies or create test events. Use the gateway's required-scope validation; display connected only after credential storage and a successful read-only check. Actual send/event execution remains unverified until a later user-confirmed phase.
- Disconnect removes the service connection through Lovable and deletes its encrypted app record only after success. Do not promise this revokes all Google grants; Revoke Access opens Google's account permissions page for provider-level revocation and clearly warns it may affect both services using the same OAuth client.

## Implementation approach
1. Link the configured per-user clients; stop with a clear setup-needed state if configuration or offline access is missing.
2. Add authenticated server functions to start consent, complete consent, check each service and disconnect it. Never use builder/workspace Gmail credentials for renters.
3. Open consent in a popup from the user's click. Validate completion origin, popup source and connector. Exchange the one-time code on the authenticated server, then store the encrypted connection handle under renter ID and service. Reconnect replaces the stored handle.
4. Add a minimal return endpoint that only relays the one-time outcome to the opener; it exposes no private data and logs no code/query string. It does not redeem or store credentials.
5. Add Profile's independent Google Connections section, with query state keyed by signed-in renter. Clear renter-specific UI on sign-out. “Last sync” means the last successful connection check, not an inbox/calendar sync.
6. Keep account identity, last successful check and connection state server-side; never store connection handles/tokens in browser storage or expose them to the client.

## Files to change or add
**Existing:**
- `src/routes/profile.tsx`: insert the new section only; retain existing content, order and style.
- `roadmap.md`: track Phase 1 and verification.
- `AGENTS.md`: record connector boundaries and credential storage rules.
- `src/start.ts`: inspect/preserve existing authentication middleware; no replacement needed.

**New:**
- `src/components/GoogleConnections.tsx`: service controls, statuses and errors.
- `src/lib/google-connections.ts` and tests: browser-safe service definitions and permission/state rules.
- `src/lib/google-connections.functions.ts`: authenticated consent/check/disconnect functions.
- `src/integrations/lovable/appUserConnector.ts`: Lovable's server-only connector helpers.
- `src/lib/connectionKeyCrypto.server.ts`: encrypted credential handling compatible with the published Worker runtime.
- `src/lib/appUserConnections.server.ts`: owner-keyed server-only persistence.
- `src/routes/api/public/oauth/google/return.ts`: lightweight consent outcome page with no private reads or writes.
- A Cloud migration: server-only encrypted connection table and non-secret connection-check metadata. RLS enabled; no browser access to credential records.

No changes to demo Mail/Calendar, Gmail Companion, apartment data, search, recommendations, furniture or other detail tabs.

## What can be real later
Google consent, connection checks, Gmail sending and thread IDs, allowlisted reply retrieval, and Calendar event creation can all be real through these connectors. The existing Cloud backend is needed for secure per-renter credentials, stored thread/event IDs, ownership checks and explicit-confirmation workflows. Phase 1 needs no AI model. Later flexible reply summaries need a separately scoped server AI call, with the original reply visible beside the summary; the current local demo AI must remain independent.

## Verification
- Test scope lists, renter ownership boundaries, encrypted storage, reconnect replacement, no unauthorized calls and failure classification.
- Exercise signed-out Profile, signed-in disconnected state, consent cancellation, popup blocking and authorization errors.
- With configured clients and renter consent, verify both account emails, successful checks, reload persistence, reconnect and disconnect.
- Check Profile at desktop and mobile sizes and verify the existing demo links remain unchanged.
- Report any blocked real-consent checks explicitly; never claim an unperformed send/calendar action was verified.
