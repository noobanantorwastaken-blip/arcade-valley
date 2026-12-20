# Arcade Valley

A lightweight browser arcade built with plain HTML, CSS and JavaScript. No build step or package installation is required.

## Included
- Four playable mini-games: Memory Match, Reaction Rush, Tap Sprint and Neon Snake.
- Player card with editable name and avatar.
- XP, levels, daily quests and achievements.
- Personal bests and a browser-local score board.
- Responsive layout for desktop and mobile.
- Optional small synthesized UI sounds with a mute toggle.\n- Five unlockable colour themes earned through leveling up.

## Deploy with Cloudflare Pages
1. Connect this repository to Cloudflare Pages.
2. Framework preset: **None**.
3. Build command: leave blank.
4. Build output directory: `.` (repository root).
5. Deploy.

Each push to the connected branch will trigger a new deployment.

## Progress storage
Player details, XP, daily challenge progress, achievements and scores are saved in the visitor's browser using localStorage. This first version does not have shared accounts or a global leaderboard. Those features require a backend and database before scores can be shared between visitors.

## Local preview
Open `index.html` in a browser, or serve the folder with any static file server.
