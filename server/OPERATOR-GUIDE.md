# Orbyte SMP — Operator guide

This guide is for the owner and trusted operators. The public website is not an admin panel and does not expose console access.

## First boot checklist

- [ ] Choose a host that can keep the server process running.
- [ ] Install Java 25 or newer for Minecraft Java 26.4.1.
- [ ] Put the official server JAR in this directory as `server.jar`.
- [ ] Read the Minecraft EULA. Only set `eula=true` if you agree to it.
- [ ] Start the server and confirm it reaches the `Done` message.
- [ ] Add the first trusted operator and whitelist members from the server console.
- [ ] Configure the host firewall for TCP 25565.
- [ ] Point `mcs.orbyte.fun` to the host using DNS-only records.
- [ ] Test a connection from a separate Minecraft client.
- [ ] Make a backup before inviting everyone.

## Safe first-run commands

Run these in the server console (without a leading slash):

```text
op YourMinecraftName
whitelist add FriendMinecraftName
whitelist list
list
save-all flush
```

Only grant operator access to people who genuinely need it. Operators can change the world and server settings.

## Whitelist management

The server is configured with both `white-list=true` and `enforce-whitelist=true`.

- Add: `whitelist add PlayerName`
- Remove: `whitelist remove PlayerName`
- List: `whitelist list`
- Reload from disk: `whitelist reload`

Use exact Java profile names. Do not disable `online-mode` to work around authentication problems.

## Backups and recovery

1. Run `save-all flush` in the console.
2. Stop the server cleanly with `stop`.
3. Copy the complete world folder (and any other data folders you use) to storage outside the server machine.
4. Keep more than one dated backup.
5. Test recovery occasionally by restoring a copy somewhere separate.

Never rely on the live world folder as its own backup. Do not upload world files, logs, credentials, or `.env` files to a public Git repository.

## Security baseline

- Keep `online-mode=true`.
- Keep the whitelist enforced until you intentionally change access policy.
- Keep RCON disabled unless you have a specific secure management requirement.
- Never expose RCON to the public internet.
- Give operator status sparingly; use the least privilege possible.
- Keep the server JAR and Java runtime current for the chosen Minecraft release.
- Back up before changing versions, datapacks, plugins, or world-generation settings.

## Troubleshooting

**The website says OFFLINE:** the website checks the public status API. Confirm the server process is running, the port is reachable, and DNS points to the correct host.

**Players cannot connect:** confirm they use Java 26.4.1, the whitelist includes their username, TCP 25565 is allowed, and DNS has propagated.

**The server cannot bind to the port:** another process may already be using it, or the host may not have assigned that port. Check the host's networking panel.

**The server exits on first launch:** read the EULA and accept it only if you agree. The launch scripts intentionally stop on first run until this is done.

## What this repository does not do

GitHub stores the project and Cloudflare Pages can publish the static website. Neither one runs the Minecraft game process. This repository does not automatically create hosting, open firewall ports, or change DNS.
