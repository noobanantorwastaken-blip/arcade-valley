# Orbyte SMP — A Little Winter World 🎄

A Christmas/winter-themed Minecraft community portal and server starter kit for **Minecraft Java Edition 26.4.1**.

- **Server address:** `mcs.orbyte.fun`
- **Edition:** Java
- **Game version:** 26.4.1
- **Java runtime:** Java 25 or newer
- **Default port:** 25565/TCP
- **Website:** static HTML/CSS/JS; Cloudflare Pages can publish it with no build command and output directory `/`.

## The website

The public portal now includes:
- Responsive winter-themed design with an illustrated snowy village and animated snowfall.
- Server IP copy actions.
- Live online/offline and player-count checks through the public mcsrvstat.us API (unknown is shown if the check fails).
- Join instructions, server rules, FAQ and whitelist guidance.
- A timed snowball target mini-game with a local personal-best score.\n- A richer live status panel with player capacity, server MOTD, manual refresh and last-checked time.\n- A compact mobile navigation menu and signed-in account label.
- Reduced-motion support, keyboard-friendly native controls, and social preview metadata.

Files: `index.html`, `winter.css`, and `winter.js`.

### Website accounts (username + password, no email)

The portal includes its own account system. It is separate from Minecraft Java authentication and does not automatically add anyone to the Minecraft whitelist. The account backend uses Cloudflare Pages Functions and Cloudflare D1; it does not use Supabase email sign-in.

**One-time Cloudflare setup required before accounts can work:**

1. In the Cloudflare dashboard, open **Workers & Pages → D1 SQL Database** and create a database (for example, `orbyte-portal-accounts`).
2. Open that database's SQL console and run the SQL from [`migrations/0001_portal_accounts.sql`](migrations/0001_portal_accounts.sql).
3. Open the **arcade-valley Pages project → Settings → Functions → D1 database bindings**.
4. Add a binding with variable name exactly `DB` and select the database you created. Save the setting.
5. Let Pages deploy the latest GitHub commit. Then test by creating a new account on the website.

The account system stores usernames and salted PBKDF2 password hashes, not plaintext passwords. Sessions use random tokens stored as SHA-256 hashes and HttpOnly, Secure, SameSite cookies; login attempts are rate-limited per username. Usernames are 3–20 printable ASCII characters with no spaces; passwords must be 8–128 characters. There is no email recovery flow, so users must keep their password safe. Do not reuse a password from another service.

Cloudflare Pages Functions are deployed from the repository's root `functions/` directory. The D1 binding is a dashboard configuration and is not committed to GitHub.

## Server setup

The `server/` folder contains the Java server configuration, Windows and Linux launch scripts, and an optional Docker Compose template.

1. Use a host/computer that can keep the server running.
2. Install Java 25 or newer.
3. Download the official Minecraft 26.4.1 server JAR from [the release article](https://www.minecraft.net/en-us/article/minecraft-java-edition-26-4-1).
4. Place it in `server/` and name it `server.jar`.
5. Read the [Minecraft EULA](https://www.minecraft.net/en-us/eula). On first run, the server stops until the operator accepts it by setting `eula=true`.
6. Start with `server/start.bat` on Windows or `server/start.sh` on Linux/macOS.
7. Allow TCP port 25565 through the host firewall.

The Docker template defaults to `EULA=FALSE`. Copy `.env.example` to `.env` on the host and set `EULA=TRUE` only after reading and agreeing to the EULA. Never commit `.env`.

Read [server/OPERATOR-GUIDE.md](server/OPERATOR-GUIDE.md) for whitelist commands, safe operator practices, backups and troubleshooting.

## DNS

At the DNS provider for `orbyte.fun`, create an A record named `mcs` pointing to the Minecraft host's public IPv4 address. Add an AAAA record only if the host provides IPv6. Use **DNS only**, not Cloudflare's standard orange-cloud proxy, for the Minecraft Java TCP connection. If the host uses a non-default port, configure the SRV record it specifies.

Do not point the hostname anywhere until the actual host address and port are known.

## Starter server policy

The included properties use survival mode, normal difficulty, online authentication, whitelist enforcement, PvP disabled, and a protected spawn radius. Adjust these only deliberately.

## Validation

GitHub Actions runs a lightweight portal check on relevant pushes and pull requests. It verifies the JavaScript syntax and the presence of the website's core assets and sections.

## Important distinction

GitHub stores the files and Cloudflare Pages can serve the website. Neither one runs an always-on Minecraft server. Hosting, firewall configuration and DNS must be supplied separately by the server owner.
