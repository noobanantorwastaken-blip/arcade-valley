# PIXAZY

**Your people. Your space.**

PIXAZY is a community chat platform being built on the existing Arcade Valley repository.

## Current foundation

- Static frontend hosted with Cloudflare Pages.
- Supabase project: `azkwgyvtuuaumlhyaycy.supabase.co`.
- First interface milestone: server rail, channel list, chat timeline, message composer and member panel.
- The current chat interactions are a frontend preview. Messages typed in preview mode are not saved or shared.
- The existing Arcade Valley game files are being kept while the community platform is developed.

## Deploy

Cloudflare Pages can continue using the repository's root directory with no build command and output directory `/`. GitHub commits to the connected deployment branch should trigger a Pages deployment.

## Supabase setup

1. Open the Supabase project at `https://azkwgyvtuuaumlhyaycy.supabase.co`.
2. Open **SQL Editor**.
3. Run the contents of [`pixazy-schema.sql`](pixazy-schema.sql).
4. In **Project Settings → API**, copy the project URL and the publishable/anon client key. The client key is designed to be public; never put a service-role key in browser code.
5. The frontend still needs the public client key and a secure username-only authentication flow before accounts and live chat can be enabled.

### Username-only accounts

The product goal is username + password with no email shown or requested from users. Supabase Auth's standard password sign-in is email/phone based, so PIXAZY must implement username mapping in a trusted server-side Edge Function. That function will use a private server-side secret and return a normal user session. Do not put the Supabase service-role key in HTML or JavaScript, and do not store plaintext passwords in a custom table.

## Current implementation status (honest checklist)

- [x] Frontend startup crash fixed; no missing invite-button handler.
- [x] Local preview messages persist per channel and server in this browser.
- [x] Local preview servers can be selected and revisited.
- [x] Theme preferences and preview selections are saved safely with invalid-storage recovery.
- [x] Atomic Supabase server-creation RPC added; it creates the owner membership and starter channels together.
- [ ] Real username/password accounts are not connected to the browser yet.
- [ ] Shared server lists, persistent messages and realtime chat are not connected to the browser yet.
- [ ] Orbs, Plus purchases and bot execution remain intentionally disabled previews.

The frontend must not claim that a local preview is a live/shared feature. The public Supabase key is still needed for browser integration, and private service-role credentials must stay server-side.

## Database server creation

The latest SQL adds `public.create_pixazy_server(p_name, p_description)`. Once the schema is run, an authenticated client can call this RPC to create a server, its owner membership and starter channels in one database transaction. Channel creation/update is restricted to server staff.

## Planned milestones

1. Replace the legacy portal with PIXAZY branding and community layout.
2. Connect secure username/password accounts.
3. Add real server creation, membership and channel management.
4. Add persistent realtime messages, reactions and direct messages.
5. Add profiles, roles, moderation tools and discovery.

## Security baseline

- Keep Supabase Row Level Security enabled.
- Never expose service-role keys or other private credentials in the browser or repository.
- Validate membership on the server/database for every message and moderation action.
- Treat browser-side preview messages as temporary UI only.


## PIXAZY feature previews

The interface now includes local preview flows for username/password account screens, server creation, settings and themes, PIXAZY Plus, Orbs and a bot catalogue. These previews do not create real accounts, paid subscriptions, balances or installed bots.

### Backend work required

- Username + password authentication must be implemented with a trusted Supabase Edge Function. Supabase Auth's standard password endpoint expects email or phone identifiers; never expose a service-role key or store plaintext passwords.
- Server creation should create the server, owner membership and starter channels in a trusted transaction/RPC.
- Save user theme preferences to profiles after authentication.
- Award and spend Orbs only through trusted functions; never allow browser-side wallet edits.
- Plus needs verified subscription entitlements. No checkout is enabled in this preview.
- Bot installation and commands require server-side permission checks and a controlled execution environment.


## Auth-first launch behavior

The current frontend now requires account signup or login before showing the app. It does not seed a demo server, fake members, sample chat messages, or an Orbs starting balance. The server rail and member list are populated only from authenticated Supabase data. Creating a server calls the database RPC so the server, owner membership, and starter channels are created together. Messages are read, written, and subscribed to through Supabase.

### Required one-time setup before accounts can work

1. Run the latest `pixazy-schema.sql` in the Supabase SQL Editor.
2. In Supabase Edge Function secrets, ensure the standard `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` values are available. The service-role key stays inside Supabase and must never be added to GitHub or browser config.
3. Deploy `supabase/functions/username-auth/index.ts` as the `username-auth` Edge Function using `supabase/config.toml`.
4. Copy the Supabase **publishable/anon** key (not service role) into `pixazy-config.js` where the placeholder is.
5. Wait for Cloudflare Pages to deploy the latest GitHub commit, then test signup and login.

If the public key or Edge Function is missing, the app remains locked at the signup/login screen and displays a setup message rather than letting guests into a fake preview.
