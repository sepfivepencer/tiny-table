# Together architecture

This document describes the boundaries behind Together's two execution modes and the security model of the optional Supabase backend.

## System context

Together serves two evaluation needs from the same React application:

1. A recruiter or reviewer can open a complete interactive demo without credentials.
2. A developer can connect Supabase and inspect a multi-user implementation with explicit database authorization.

`App.tsx` owns that choice. Demo mode is the default. Live mode requires both public Supabase environment variables and either the live-mode control or `?mode=live`. `components/SupabaseApp.tsx` is dynamically imported, which keeps the Supabase client and live components outside the initial demo chunk.

```mermaid
flowchart TD
  Entry["React entry"] --> Mode["App mode router"]
  Mode -->|default| DemoApp["DemoApp"]
  Mode -->|configured live mode| SupabaseApp["Lazy SupabaseApp"]

  DemoApp --> Provider["DemoProvider"]
  Provider --> Reducer["demoReducer"]
  Reducer <--> BrowserState["Validated localStorage"]

  SupabaseApp --> Auth["Supabase Auth"]
  SupabaseApp --> Data["Postgres API"]
  SupabaseApp --> Realtime["Realtime messages"]
  SupabaseApp --> Media["Storage media bucket"]
```

## Demo data flow

`demo/data.ts` supplies realistic campus data. Every interaction dispatches a typed action to one reducer. The provider serializes the resulting state to `together_demo_state_v2` and validates stored structure before restoring it. Invalid or stale data is discarded, so a malformed browser value cannot strand the reviewer on a broken screen.

The demo deliberately does not imitate network latency or authentication. Its role is to make product behavior inspectable, not to claim multi-user behavior without a backend.

## Live data flow

After Auth restores a session, the live shell requests four independent surfaces:

- groups for the current user's memberships
- posts from the user's group and friend network
- accepted friendships for direct messaging
- the pending notification count

Views then own focused queries and mutations. Group and direct-message screens subscribe to `messages` inserts and remove their channels during cleanup.

### Group creation

The browser creates a group, its initial channels, and the creator membership in sequence. A channel or membership failure triggers deletion of the new group, whose foreign keys clean any completed child writes.

```mermaid
sequenceDiagram
  participant UI as CreateGroupModal
  participant DB as Supabase Postgres
  UI->>DB: insert group
  DB-->>UI: group id
  UI->>DB: insert channels
  alt channel failure
    UI->>DB: delete group
  else channels created
    UI->>DB: insert owner membership
    alt membership failure
      UI->>DB: delete group
    else complete
      UI-->>UI: open new group
    end
  end
```

### Media lifecycle

`lib/media.ts` writes to one public `media` bucket using an authenticated user's ID as the first path segment. Posts, group messages, DMs, and avatars use the same lifecycle helper.

1. Upload the file to `${userId}/{scope}/{uuid}.{extension}`.
2. Store only the public URL in the application row.
3. If the database mutation fails, remove the uploaded object.
4. For avatars, update the profile row and Auth metadata together.

The bucket rejects SVG and limits uploads to known image/video MIME types. Reads are public by product choice. Mutations are restricted by Storage policies.

## Relational model

```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : provisions
  PROFILES ||--o{ GROUPS : creates
  GROUPS ||--o{ CHANNELS : contains
  GROUPS ||--o{ GROUP_MEMBERS : has
  PROFILES ||--o{ GROUP_MEMBERS : joins
  PROFILES ||--o{ FRIENDSHIPS : requests
  PROFILES ||--o{ POSTS : authors
  POSTS ||--o{ POST_LIKES : receives
  POSTS ||--o{ POST_COMMENTS : receives
  PROFILES ||--o{ MESSAGES : sends
  CHANNELS ||--o{ MESSAGES : scopes
  PROFILES ||--o{ NOTIFICATIONS : receives
  GROUPS o|--o{ NOTIFICATIONS : targets
  POSTS o|--o{ NOTIFICATIONS : targets
```

`messages.channel_id` remains text because it represents either a channel UUID or a canonical DM identifier made from two sorted user UUIDs. A trigger fills `channel_ref` for group channels, preserving cascade behavior without changing the client protocol.

## Trust boundary

The browser receives only the public anon key. RLS and column grants are the authority. The initial migration enforces the following policy shape:

| Surface | Read rule | Mutation rule |
| --- | --- | --- |
| Profiles | Signed-in users | User updates only their profile fields |
| Groups | Signed-in users | Creator controls group metadata and deletion |
| Channels | Public group or member-visible private group | Creator controls topics |
| Membership | Member, creator, or public-group visibility | Self-join for public groups; creator approval for private groups |
| Friendships | Participants | Sender requests; recipient accepts or rejects |
| Posts | Own, friend, or shared-group network | Author creates, updates, and deletes |
| Likes/comments | Visible post | Actor-owned writes; post owner may also delete comments |
| Messages | Group member or accepted DM participant | Sender writes only to an accessible channel |
| Notifications | Recipient, plus applicant access to group applications | Event-specific validation checks actor, target, and related row state |
| Storage | Public read | User may mutate only their own scoped path |

Column grants prevent the client from changing ownership columns, timestamps, relationship keys, or derived counters even when it can update a row. Security-definer helpers are kept in a non-API `private` schema and expose only narrow boolean checks to authenticated policy evaluation.

## Integrity automation

The migration also provides:

- profile creation after an Auth user is inserted
- case-insensitive unique names and handles
- an anonymous-safe name availability RPC, with the unique index still handling races
- automatic `updated_at` values
- derived post like/comment counters
- explicit `notifications.post_id` and `group_id` targets
- group-channel classification for message cascades
- Realtime publication for message inserts

## Performance boundary

The default demo and live Supabase application are separate JavaScript chunks:

| Asset | Raw | Gzip |
| --- | ---: | ---: |
| Initial demo JavaScript | 240.95 kB | 74.90 kB |
| Lazy live-app JavaScript | 345.91 kB | 86.37 kB |
| Shared CSS | 110.82 kB | 18.58 kB |

All six demo views are eager within the demo chunk. This is intentional at the current size because navigation is immediate and the additional route-loader complexity would not materially improve the measured first load.

## Verification and limits

CI runs strict TypeScript checking, 10 Vitest tests, a production build, and a high-severity production dependency audit. Browser QA covers the primary desktop and mobile demo flows.

The current limits are explicit:

- Realtime invalidation is limited to messages.
- Public media requires a future private-delivery design if the product changes its privacy model.
- Cover images are preview-only.
- Client compensation reduces common orphan writes but is not a substitute for a server-side transaction or RPC.
- The SQL migration has not been executed against the user's target Supabase project in this repository-building environment.

The next backend milestone should run the migration under a local Supabase stack and add integration tests for RLS, Storage path policies, private-group approval, and canonical DM access.
