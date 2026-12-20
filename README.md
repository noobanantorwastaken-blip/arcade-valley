# Arcade Valley

A browser arcade and static-first game creation studio. It runs on plain HTML, CSS and JavaScript with no local install or build step. Cloudflare Pages can serve the repository root directly, while Supabase provides optional cloud project storage.

## Play
- Memory Match, Reaction Rush, Tap Sprint and Neon Snake.
- Player cards, XP, levels, daily challenges and achievements.
- Unlockable colour themes and personal bests.
- Creator projects and public game links.

## Create in Studio
- Start a 2D or 3D project and edit JavaScript in an isolated preview iframe.
- Use **Visual Build** for a 3D Workspace, object hierarchy, Properties, grouping and transform tools.
- Add cubes, spheres, cylinders, ground, lights and Groups; import small binary GLB models.
- Design game UI with draggable text, buttons and panels.
- Undo and redo edits; use Play/Stop for a basic gravity simulation.
- Import and export versioned \`.webplace\` scene files.
- Apply visual scene content to the script editor, then Run or Publish the game.
- Three.js/WebGL is the supported renderer. The editor uses browser ES modules and CDN-hosted dependencies.

## Engine layout

The \`/engine\` folder contains the static-first engine foundation:

- \`datamodel.js\` — Workspace and Instance hierarchy, parent/child relationships, properties and attributes.
- \`serializer.js\` — versioned \`.webplace\` JSON import/export and validation.
- \`history.js\` — bounded snapshot history for undo/redo.
- \`physics.js\` and \`physics-worker.js\` — worker-backed basic gravity and ground response for unanchored objects.
- \`asset-loader.js\` — GLB file handling and GLTF parsing.

The current scripting API is JavaScript inside a sandboxed iframe. Luau is not currently implemented; adding it correctly requires a separate Luau runtime, preferably WebAssembly, rather than passing Luau text to the JavaScript engine.

## Hosting and persistence

- **Cloudflare Pages** serves the static application from the repository root. No build command is required.
- **Supabase** stores cloud Studio projects and public project metadata. The browser-only local project mode still works when cloud setup is unavailable.
- **GitHub** stores the source code and runs the validation workflow. It is not used as a live game server.
- Shareable game pages use the existing \`/watch?v=...\` route. Publishing a project is required before other players can open a private project link.

### Supabase setup

1. Open the Supabase SQL Editor for the project configured in \`studio.js\`.
2. Run \`studio-schema.sql\`.
3. Enable **Anonymous Sign-Ins** in Supabase Authentication settings.
4. Reload Arcade Valley and open Studio. It creates a guest session and syncs projects when the schema and policies are ready.

Guest projects are tied to the browser's anonymous session. Keep the browser's site data and session if you need access to those guest projects. Never put a Supabase secret key in this repository; the browser app uses a publishable key and row-level security.

## Deliberate scope

This is a browser-native game editor inspired by Roblox Studio, not a Roblox Studio clone. WebGPU-only rendering, proprietary Roblox RBXM importing, Luau, advanced rigid-body physics, multiplayer servers and a full Monaco IDE are not included in this static-first version. The editor favours dependable WebGL, JavaScript, GLB assets and portable \`.webplace\` files first.

## Validation

A GitHub Actions workflow checks JavaScript syntax and required static engine files on pushes and pull requests. It does not build or replace the Cloudflare Pages deployment.

## Cloudflare Pages

- Framework preset: **None**
- Build command: leave blank
- Build output directory: \`.\` (repository root)

Pushes to \`main\` continue to trigger the connected Cloudflare Pages deployment.
