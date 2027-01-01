# Changelog

The site and the plugin are versioned separately. The site version is in
`packages/web/package.json`, the plugin's in `packages/plugin/pom.xml`. Bump the one you
change: patch for a fix, minor for a feature or visible change. A change to the database
schema bumps the site, and the plugin too if it reads or writes the changed tables.

The site shows its version in the footer, the staff sidebar and Settings. The plugin logs
its version on startup and reports it to Settings > Plugin connection.

## Site 0.13.3

- Approving an application can carry an optional message, sent to the applicant. Needs VoidApply 0.2.7 to deliver it.

## Site 0.13.2

- A waiting application says when the account is already on the whitelist or has played here, so staff can check it
  belongs to the applicant before approving.

## Site 0.13.1

- The sidebar lists all of the suggestion board's admin pages, with how many suggestions are waiting, instead of one
  link that only opened up once you were there. The count needs VoidSuggest 0.5.3.
- The sidebar keeps its scroll position from page to page.

## Site 0.13.0

- **Settings > Apply message**: write the Discord message with the Apply button, choose its channel, and post or
  update it. Needs VoidApply 0.2.0 and a database migration (`application_panel`, plus two columns on
  `application_bot`).
- The staff panel has its sidebar back, grouped into Members, Moderation and Settings, with counts of what is
  waiting. Settings is split into a page for each thing instead of one long one.
- The overview lists what needs attention. Applications show the answers beside the decision.
- Staff pages end with one line instead of the whole site footer.
- As part of another website, the browser icon is that website's.
- `/api/me` returns the sidebar as `menu`.

## Site 0.12.0

- As part of another website, the staff panel now looks like the rest of it: the same header and footer, and the
  panel's pages in one row under the header instead of a sidebar. Whoever runs the suggestion board gets its admin
  pages there too, as a Suggestions tab.
- One "Staff panel" link in the account menu for everyone who can use it.
- Settings is much shorter: compact cards in two columns.
- `/api/me` also lists the pages the person may open.

## Site 0.11.0

- Applications: a new staff page for Discord membership applications sent to the VoidApply plugin. Approve or deny,
  correct a username, retry a failed step, and see what needs attention. Decisions made in Discord show here.
- Application questions can be added, edited, reordered and previewed under Applications > Questions, by the owner
  and whoever is picked under **Settings > Application questions access**.
- New permissions: View applications, Approve and deny applications, Edit application questions.
- A Bedrock player's linked Java account is looked up and recorded.

## Site 0.10.1

- When the site is part of another website, the ban pages no longer show a Staff button. Staff use "Staff panel" in
  the account menu.

## Site 0.10.0 / Plugin 0.8.0

Site
- Whitelist: a Whitelist page, and a button on player profiles, to add players to the server's whitelist and take
  them off, including players who have never joined (Java, and Bedrock by gamertag).
- The owner chooses who can open it under Settings > Whitelist access, by role or by individual staff member.
- Can run in a folder of another website (`BASE_PATH`), with that site's header and theme, and reuse its Discord
  sign-in (`SHARED_SIGNIN_PATH`). `deploy/move-into-site.sh` moves an existing install.
- "Create profile & punish" is now "Add profile". Bedrock players who haven't joined can be found.
- Changes sent from another website's pages are refused.

Plugin
- Applies whitelist changes made on the site, kicks a player who is removed while online (when the whitelist is on),
  and reports the server's whitelist back, so changes made in game show on the site. Turn off with
  `whitelist.sync: false` on all but one server if several share a database.

## Plugin 0.7.1

- `/vunban` and `/vunmute` only lift bans and mutes still in force. Expired ones are left as they are, with no
  audit entry or Discord post.

## Site 0.9.0 / Plugin 0.7.0

Plugin
- `/vban`, `/vmute`, `/vkick`, `/vwarn`, `/vunban`, `/vunmute` and `/vhistory` now follow the website's permissions:
  the staff member's Discord roles, found through the Minecraft account linked on the site. Staff need that account
  linked (the console is not restricted). The Bukkit command permissions are still needed as well.
- Punishments issued or lifted in game are written to the audit log and posted to the Discord webhook, with the
  staff member's site name. Rule links, templates, appealable and IP bans are supported for staff menus in other
  plugins, through `VoidBansPlugin.staff()`.
- `/vunban` and `/vunmute` accept an optional reason.
- Staff who carry the `voidbans_alerts_off` metadata do not receive punishment alerts.

Site
- Staff roles are re-read from Discord every five minutes, so in-game permissions follow role changes without the
  person having to open the site.

## Plugin 0.6.1

- Loading the plugin while the server is running (PlugMan or similar) now picks up the players who
  are already connected. Before, they showed as offline on the site until they reconnected,
  because only a join event marked someone online.

## Site 0.8.0 / Plugin 0.6.0

Site
- Lockdown: a button on the new Overview page kicks everyone but staff and shows joiners a
  maintenance message. It asks for confirmation both ways, needs the new `server.lockdown`
  permission (owners always have it, tick it on other roles in Settings), posts to the Discord
  webhook (new "Server locked down or reopened" event, on by default) and is audit-logged. A
  banner shows on every staff page while it is on, and the public home page says so too.
- New Overview page as the staff landing page: players online, pending appeals, punishments in
  the last 24 hours, active bans, recent punishments and plugin connection status.
- The punishment list can be searched (player, ID, reason, staff) and filtered by type and status,
  and player names link to their profile.
- Appeals has a Resolved tab showing past decisions, who made them and when.
- Player profiles list other accounts seen on the same IPs, banned ones first. Needs the same
  permissions as viewing IPs and sessions.
- Public punishment page: a temporary punishment shows how long is left, and the appeal status
  shows beside the punishment status.
- New home page: three short steps, plus a server address with a copy button, a rules link and a
  Discord invite. The address and invite are set in Settings > Home page and hidden when blank.

Plugin
- New commands: `/vmute`, `/vkick`, `/vwarn`, `/vunmute`, `/vhistory` and `/voidbans reload`.
  `/vban` and `/vmute` take an optional duration (`/vban Steve 7d griefing`, `1d12h`, `perm`).
  Names tab-complete. Staff can't punish linked staff from in game, same as the site.
- Each command has its own permission (`voidbans.command.*`). `voidbans.staff` still grants them
  all. **Anyone given `voidbans.staff` through LuckPerms now also bypasses lockdown.**
- Muted players can no longer get around a mute with `/msg`, `/me` and similar. The blocked
  commands are listed under `mute.blocked-commands`.
- Bans are checked when the connection is made, off the main thread, so a slow database can no
  longer stall the whole server at login. `login.on-database-error` chooses whether players are
  let in or turned away if the database can't be reached.
- Mute checks no longer query the database on every chat message.
- A mute issued on the site is shown to the player straight away.
- Staff with `voidbans.alerts.alts` get a message when a player joins from the IP of a banned
  account (`alt-alerts` in config.yml).
- Durations in staff alerts read "7d" or "2h 30m" instead of raw ISO text.
- Lockdown (see above): the plugin picks it up within a few seconds and it survives a restart.
- New config keys: `alt-alerts`, `mute`, `login`, and messages `lockdown` and `database-error`.
  Copy them from the repo's config.yml. Plugin 0.6.0 reads them from the jar's defaults if they
  are missing, so nothing breaks if you don't.

## Site 0.7.2

- The refusal message on the sign-in page now just says "Access denied."

## Site 0.7.1

- People who sign in with Discord but aren't staff are now refused straight away with
  "Access denied." Before, they were bounced back to the
  sign-in page with no message, a staff record was created for them, and the audit log said
  they had signed in successfully.
- A refused sign-in creates no session and no staff record, and is logged as "Sign-in refused
  (not staff)". If someone who used to be staff signs in after losing their role, their stored
  roles are cleared so access really ends.

## Site 0.7.0

- The Discord bot now shows as online while the site is running, with a "Watching <your site>"
  status. It only holds the connection open and gives the bot no new abilities. Set
  `BOT_PRESENCE=false` to turn it off, or `BOT_ACTIVITY` to change the text.

## Site 0.6.0 / Plugin 0.5.0

Site
- New IDs are 6 characters with no `VB-` prefix, for example `7K2P9X`. Older `VB-` IDs keep
  working everywhere, and the site still accepts either form.
- The punishment list and a player's history show how long ago something happened ("6 hours
  ago", "2 days ago") and switch to a date once it is a week old. Hovering shows the exact date
  and time.

Plugin
- Ban, kick, mute and warning messages show the site address and the ID instead of a link,
  because links aren't clickable on a disconnect screen. New `{site_host}` placeholder.
- Generates the shorter IDs, and retries on the rare clash with an existing one.
- Update your `messages:` block from the repo's config.yml to get the new wording.

## Site 0.5.0 / Plugin 0.4.0

Site
- Staff can warn players. It has its own permission (`punish.warn`), so tick "Issue warnings"
  on the roles that should have it in Settings. It isn't granted automatically.
- A warning doesn't need the player to be online. The punishment list and profile show whether the
  player has seen it yet.
- Kicks and warnings show as "Issued" or "Delivered" instead of "Inactive".
- "Ban ID" is now just "ID" or "punishment ID" across the site, since kicks, mutes and warnings
  have one too.

Plugin
- Shows a warning in chat and as an on-screen title. If the player is offline, it is shown the
  next time they join.
- The in-game label is now "ID" instead of "Ban ID".
- A message added in a newer version now works on an older `config.yml` by falling back to the
  default inside the jar, so warnings show up without editing the config. Messages already in
  your config are left as they are.

## Plugin 0.3.1

- Kick screens now show the Ban ID and a link to the site. They had only a heading and the
  reason. IP ban screens also gained the ID and link.
- All ban, kick and mute messages are laid out more clearly: a bold heading, spacing between
  the sections, and the link on its own line.
- `config.yml` is only written the first time the plugin runs, so an existing server has to copy
  the new `messages:` block across from the repo's config.yml. The plugin doesn't overwrite it.

## Site 0.4.0 / Plugin 0.3.0

Site
- A kick is refused with a clear message if the player isn't online.
- Kicks are recorded as inactive straight away. They used to stay "Active, permanent" forever.
- The owner can permanently delete a punishment from a player's history, from the profile or
  the punishment list. It asks first, removes the appeal and attachments with it, and is
  recorded in the audit log.
- Removed `punish.unkick`, which had nothing left to revoke. A migration clears it from roles.
- Webhook wording for mutes, bans and kicks is fixed ("muted", "banned", "kicked").

Plugin
- Acts on kicks and bans issued from the dashboard for players who are online, within about two
  seconds. Before, a kick from the site did nothing, and a ban only applied at the next login.
- Needs the site's migration first, since it adds a `deliveredAt` column.

## Site 0.3.0

- Punishment permissions are now per action: permanent ban, temporary ban, permanent mute,
  temporary mute and kick can each be granted separately, and so can revoking bans, mutes and
  kick records. A role only sees the buttons it can use, and the server checks the exact action.
- The role editor groups permissions under headings with plain names, with a select-all per group.
- Replaces `bans.issue` and `bans.revoke`. A migration gives existing roles every new permission
  they already had the old one for, so nobody gains or loses access on upgrade.

## Site 0.2.1

- The contact address on the privacy and terms pages now comes from the `CONTACT_EMAIL`
  setting instead of being written into the code. Without it the pages say "the server staff".

## Repository

- Removed the deployment guide and the example Caddyfile. The README now covers building and
  running only.
- `docker-compose.yml` no longer joins another project's Docker network. `web` is published on
  `127.0.0.1:3300`. A setup that needs a different network can use a `docker-compose.override.yml`,
  which git ignores.

## Plugin 0.2.1

- Fixed session lengths being inflated. 0.2.0 closed every old, never-closed session with
  the current time, so a session from last week could show a length of days and push the
  30 day playtime into the hundreds of hours. Sessions with no recorded end are now marked
  "Not recorded" and skipped in playtime totals instead of being given an invented end.
- To fix sessions already damaged by 0.2.0, run `deploy/repair-sessions.sql` (preview first,
  see the comments at the top of the file).

## Site 0.2.0 / Plugin 0.2.0

Site
- New interface: dark purple theme, public header and footer, staff sidebar, mobile menu
- Punishing opens a step-by-step dialog (bottom sheet on phones) with rule search
- Audit log page with filters and CSV export, new `audit.view` permission
- Sign-ins, failed sign-ins, access denials and rate-limit hits are now logged
- Settings shows connected plugin servers
- Session log is a headed table; only a live session shows "Online now"
- Fixed logout redirecting to the internal address
- Added the PolyForm Noncommercial license

Plugin
- Reports a heartbeat so the site can show it as connected
- Closes sessions on quit, rejoin, shutdown and after a crash or restart
- Reports its real version (was showing `${project.version}`)

## 0.1.0

First working version: ban lookup, appeals, staff dashboard, rules, templates, notes,
attachments, Discord webhook, in-game enforcement.
