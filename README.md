# Orbyte SMP — Christmas Edition

This repository contains the Christmas-themed server landing page and the files to run a **Minecraft Java Edition 26.4.1** server.

- Public address planned: **mcs.orbyte.fun**
- Minecraft version: **26.4.1**
- Java runtime: **Java 25 or newer**
- Default game port: **25565/TCP**
- Website: static HTML, suitable for Cloudflare Pages (build command blank, output directory `/`).

## Important: website vs. game server

Cloudflare Pages hosts the website only. GitHub stores these files; neither one runs a Minecraft server continuously. The actual server must run on a Minecraft host, VPS, or always-on computer. The website checks the address using the public mcsrvstat.us status API; it does not pretend the server is online.

## Start the Java server

1. Use a host/computer with Java 25+ installed.
2. Download the **official 26.4.1 server JAR** from the Minecraft release notes: https://www.minecraft.net/en-us/article/minecraft-java-edition-26-4-1
3. Put the downloaded file in this `server/` folder and name it `server.jar`.
4. Copy `server/server.properties` into the server's working folder (or use this folder as the working folder).
5. Run `server/start.sh` on Linux/macOS or `server/start.bat` on Windows.
6. On the first run, the server creates `eula.txt` and stops. Read the Minecraft EULA at https://www.minecraft.net/en-us/eula. Only if you agree, change `eula=false` to `eula=true`, then start it again.
7. Keep the server process running. Configure the host firewall to allow TCP port 25565.

The scripts use 4 GB as a starting memory allocation. Adjust `-Xms` and `-Xmx` to match the host's available memory.

## Docker option

The `server/compose.yaml` file is a template for a Docker-capable host. It defaults to `EULA=FALSE` and will not start until the operator has read and agreed to Mojang's EULA. On the host, copy `server/.env.example` to `server/.env`, then set `EULA=TRUE` only after accepting the EULA. Never commit the `.env` file.

## Domain setup

At the DNS provider for `orbyte.fun`, create an **A record** named `mcs` pointing to the Minecraft host's public IPv4 address. If the host provides IPv6, add an AAAA record too. For a normal Minecraft Java connection, set the DNS record to **DNS only** (not proxied through Cloudflare's orange cloud): standard Cloudflare proxying does not proxy Minecraft TCP traffic. If the host uses a port other than 25565, configure an SRV record for `_minecraft._tcp.mcs` pointing to the hostname and port supplied by that host.

Do not create the DNS record until you have the actual server host address. The hostname alone does not make a server exist.

## Server settings

The starter config is survival, normal difficulty, online-mode enabled, whitelist enabled, and PvP disabled. Add players from the server console with `whitelist add PlayerName`. Keep `online-mode=true`; do not disable account authentication.

## Backups

Stop the server cleanly before copying the world folder. Keep backups somewhere separate from the server machine.

## Folder layout

- `index.html` — Christmas server website
- `server/server.properties` — starter server configuration
- `server/start.sh`, `server/start.bat` — Java launch scripts
- `server/compose.yaml` — optional Docker template
