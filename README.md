# Together

**A campus community network where group membership shapes chat, discovery, and feed visibility.**

校园社群网络：打开即可体验完整交互，也可以接入 Supabase 运行真实认证、Realtime 聊天、RLS 和媒体存储。

[Live demo](https://sepfivepencer.github.io/together-social/) · [Architecture](./docs/architecture.md) · [Database migration](./supabase/migrations/202608060001_initial_schema.sql)

[![Quality checks](https://github.com/sepfivepencer/together-social/actions/workflows/ci.yml/badge.svg)](https://github.com/sepfivepencer/together-social/actions/workflows/ci.yml)
[![Deploy demo](https://github.com/sepfivepencer/together-social/actions/workflows/pages.yml/badge.svg)](https://github.com/sepfivepencer/together-social/actions/workflows/pages.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-1c211d.svg)](./LICENSE)

![Together desktop feed](./assets/readme/feed-desktop.png)

## Why this project is worth opening

This repository is designed to be evaluated without setup friction:

- **Zero-config product demo.** `npm run dev` opens a populated, persistent experience with posts, likes, groups, channels, DMs, notifications, search, and profile flows. No account or environment variables are required.
- **A real backend path, not a mock API.** Add two Supabase environment variables and open `?mode=live` to use Auth, Postgres, Realtime, Storage, and ten relational tables.
- **Authorization lives in the database.** The migration includes row-level security, column grants, ownership rules, DM participant checks, network-scoped posts, and user-scoped Storage writes.
- **The demo does not tax the first load.** The Supabase application is lazy-loaded as a separate chunk. The default demo bundle is 240.95 kB, or 74.90 kB gzip.
- **Evidence is checked on every push.** TypeScript strict mode, 10 Vitest tests, a production build, and a production dependency audit run in CI.

## Product surface

| Area | What works |
| --- | --- |
| Feed | Create posts, like, comment, attach media, open profiles, and keep network-scoped visibility in live mode |
| Groups | Discover public/private groups, join or request access, switch channels, create owner-only topics, and manage members |
| Messaging | Realtime group chat and friend-only DMs, text and Storage-backed image/video messages, search, pin, and mute |
| Notifications | Friend requests, group approvals, membership events, comment deep links, read state, and quiet mode |
| Profile | Editable identity, friends, recent posts, avatar upload, and responsive profile presentation |
| Demo state | Seeded campus data, reducer-driven interactions, validated local persistence, and one-click reset |

<table>
  <tr>
    <td width="70%"><img src="./assets/readme/feed-desktop.png" alt="Desktop feed" /></td>
    <td width="30%"><img src="./assets/readme/messages-mobile.png" alt="Mobile messages" /></td>
  </tr>
  <tr>
    <td align="center">Desktop feed</td>
    <td align="center">Mobile messaging</td>
  </tr>
</table>

## Architecture at a glance

```mermaid
flowchart LR
  Visitor["Visitor"] --> Router["App mode router"]
  Router -->|default| Demo["Interactive demo"]
  Demo --> Reducer["Typed reducer"]
  Reducer <--> Local["Validated localStorage"]
  Router -->|?mode=live + env| Live["Lazy Supabase app"]
  Live --> Auth["Supabase Auth"]
  Live --> DB["Postgres + RLS"]
  Live --> RT["Realtime messages"]
  Live --> Storage["Scoped media bucket"]
```

The important boundary is deliberate: the browser uses only the public Supabase anon key. UI conditions improve the experience, while RLS and column grants decide what a signed-in user may read or mutate. See [the architecture notes](./docs/architecture.md) for data flows, policy coverage, and constraints.

## Technical decisions

### Two modes, one product surface

The default path is a deterministic demo for reviewers. The live application is loaded only when Supabase is configured and live mode is selected. This keeps the repository immediately useful while preserving an inspectable backend implementation.

| Mode | Entry | Persistence | Multi-user |
| --- | --- | --- | --- |
| Demo | Default | Validated `localStorage` state | No |
| Live | `?mode=live` with env vars | Supabase Auth, Postgres, Storage | Yes |

### Database-enforced trust boundary

The initial migration defines:

- 10 application tables with foreign keys, indexes, checks, and counter/timestamp triggers
- profile provisioning from `auth.users` and an anonymous-safe name availability RPC
- RLS for profiles, groups, channels, membership, friendships, posts, likes, comments, messages, and notifications
- friend-only DM access using canonical participant IDs
- Realtime publication for message inserts
- a public `media` bucket whose writes are restricted to `${auth.uid()}/{avatars|posts|messages}/...`
- a distinct `notifications.post_id` foreign key, so post events never overload group identifiers

### Failure-aware media and group writes

Media is uploaded before its database row is created. If the row fails, the new Storage object is removed. Group creation also cleans up the group when channel or owner-membership creation fails. These compensating actions keep client-driven workflows from leaving common orphan states.

## Run locally

Requirements: Node.js 20 or newer.

```bash
git clone git@github.com:sepfivepencer/together-social.git
cd together-social
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The interactive demo is ready immediately.

Useful commands:

```bash
npm run typecheck  # strict TypeScript check
npm test           # 10 reducer, persistence, and UI tests
npm run build      # production bundle
npm run check      # typecheck + tests + build
```

## Connect Supabase

1. Create a Supabase project.
2. Apply [`supabase/migrations/202608060001_initial_schema.sql`](./supabase/migrations/202608060001_initial_schema.sql) with the Supabase CLI or SQL editor.
3. Create at least one account, then optionally run [`supabase/seed.sql`](./supabase/seed.sql). The seed is idempotent and safely skips an empty Auth project.
4. Copy the environment template and add the project URL and public anon key.

```bash
cp .env.example .env.local
```

```dotenv
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-public-anon-key
```

Run the app and open [http://localhost:3000/?mode=live](http://localhost:3000/?mode=live).

Never place a Supabase service-role key in this frontend project.

## Repository map

```text
├── App.tsx                         # Demo/live mode router and code split
├── demo/                           # Zero-config product demo, reducer, and tests
├── components/SupabaseApp.tsx      # Authenticated live application shell
├── components/                     # Feed, groups, DMs, profile, discovery, notifications
├── lib/                            # Configuration, Supabase client, media lifecycle
├── supabase/migrations/            # Reproducible schema, RLS, triggers, Storage, Realtime
├── supabase/seed.sql               # Idempotent local seed
├── docs/architecture.md            # System design and security notes
├── assets/readme/                  # Recruiter-facing product screenshots
└── .github/workflows/              # CI and GitHub Pages deployment
```

## Verification snapshot

Latest local verification on Node 22:

```text
TypeScript strict check     passed
Vitest                      10 tests passed across 3 files
Production build            passed
Production dependency audit 0 vulnerabilities
Initial demo JS             240.95 kB / 74.90 kB gzip
Lazy live-app JS            345.91 kB / 86.37 kB gzip
CSS                         110.82 kB / 18.58 kB gzip
```

The responsive demo was also exercised at 375 px, 768 px, and 1280 px. The checked flows include post creation, likes, group discovery and join, group messages, DMs, notification clearing, mobile conversation navigation, console errors, horizontal overflow, and lazy-chunk loading.

## Current constraints

- Demo mode is a single-browser simulation. It intentionally has no backend or cross-device synchronization.
- Realtime subscriptions cover messages. Feed, groups, friendships, and notifications refetch through user actions or navigation.
- Media is publicly readable by product choice; write, update, and delete access remains user-scoped.
- Cover-image changes are currently session previews. Avatar and post/message media persist through Storage.
- The migration is statically reviewed in this repository, but still needs execution against the target Supabase project before live-mode deployment.

These are explicit boundaries, not hidden promises. They also define the next useful work: integration tests against a local Supabase stack, private media delivery, and broader Realtime invalidation.

## License

[MIT](./LICENSE) © 2026 Spencer Woo
