# Arcade Valley

A beginner-friendly browser arcade and game creation workshop. Built with plain HTML, CSS and JavaScript. No local installs or build step are required.

## Play
- Memory Match, Reaction Rush, Tap Sprint and Neon Snake.
- Player card, XP, levels, daily challenges and achievements.
- Five unlockable colour themes.
- Personal bests saved in the browser.

## Create in Studio
- Start a 2D or 3D project from a working template.
- Add starter objects from the simple toolbox.
- Edit JavaScript and press **Run** to preview in an isolated iframe.
- Save projects on the device and sync them to Supabase when cloud setup is enabled.
- Publish a project to the Community games list, or remix a published project.
- 3D previews use Three.js from jsDelivr.

## Supabase cloud-save setup
The browser app uses the Supabase project URL and publishable key. The publishable key is designed for browser use; Row Level Security protects project rows. Never put a Supabase secret key in this repository.

1. Open the Supabase SQL Editor for your project.
2. Run the SQL in `studio-schema.sql`. This creates the `studio_projects` table and owner/public read policies.
3. In Supabase Authentication settings, enable **Anonymous Sign-Ins**.
4. Reload Arcade Valley and open **Studio**. It will create a guest session and sync projects automatically.

**Important:** Guest projects are tied to that browser's anonymous session. Do not sign out or clear the browser's site data unless you are prepared to lose access to that guest account. Account linking / sign-in recovery can be added later. For a public site, enable CAPTCHA / Cloudflare Turnstile protection for anonymous sign-ins to reduce automated account abuse.

If the SQL has not been run or anonymous sign-ins are disabled, Studio still works with device-only saves.

## Cloudflare Pages
- Framework preset: **None**
- Build command: leave blank
- Build output directory: `/` (repository root)

Pushes to the connected GitHub branch trigger new deployments.

## Preview
Open `index.html` through a static file server. The Studio 3D preview needs network access to load Three.js from the CDN.
