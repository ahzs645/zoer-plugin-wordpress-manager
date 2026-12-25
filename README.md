# WordPress Manager for Zoer

Independent source and releases for the `wordpress-manager` native plugin. This repository owns its interface and isolated workers. Zoer provides reviewed host services, shared controls and provider credential storage. The first extracted release is **0.5.0**; **0.5.1** adds the shared public type snapshot and reliable source resolution, preserving the existing plugin ID and site/account/backup/transfer state.

## All themes & plugins (0.12.8)

Choose **WordPress → All themes & plugins** from the header or the phone menu. The [workspace overview](docs/releases/0.12.7.md) lists development projects and saved sources across sites. Select a repository, its Git history or a linked site to continue. **Check running sites** shows installed versions separately, including third-party extensions.

For a **Site unavailable** entry, choose **Unlink** and confirm the project, repository and folder. This removes only that development link and stops its live updates. Git history, files, saved library entries and other sites stay intact. A saved or automatically discovered project can still appear without a link. The action requires one identifiable unavailable link for that folder. If several unavailable sites share the same folder, restore the sites to identify them in Development.

## Extension library

**WordPress → Extension library** manages your own plugins and themes by GitHub repository. Add repositories individually, add a manifest from GitHub, JSON or an already imported repository, and export the combined library with its manifest sources and snapshots. Search the saved extensions, copy an `@wordpress` chat reference, edit sources, or explicitly review and save a refreshed manifest. The feature lives entirely in WordPress Manager and uses its existing scoped catalog and host services. Adding references does not clone, install or activate code. See [the guide and chat support](docs/extension-library.md) and [example manifest](docs/examples/wordpress-library.json).

## Static website export (unreleased)

**Partial.** On a managed DDEV site, **Push & pull → Export static website** now provides a native public-site export workflow: choose the whole website or selected page paths, check sampled pages and compatibility findings, build, preview and download a static ZIP. **Portable relative links** supports reuse under different website folders; **Links under a destination path** uses an explicit path. Options bound pages, assets and output size. Saved exports show progress and findings, can be cancelled or retried, and can be deleted through their menu. Completed downloads remain available when the source site is stopped.

The exporter saves rendered query results and gives discovered core pagination states separate static paths. It does not install a WordPress export plugin or modify the source. Forms are disabled in the snapshot; search, AJAX, accounts, checkout and external services need explicit alternatives. JavaScript-only routes and undiscovered dependencies are not automatically converted. Direct remote-site export, structured JSON/Markdown output and automatic hosting deployment are not included. The matching Zoer host is required. A development build is deployed and qualified on the real platform for selected DDEV exports, including query pagination and downloaded artifacts served independently of WordPress. Whole-site exports stop explicitly on broken required source pages. See [static export behavior, reuse options and qualification](docs/proposals/wordpress-static-export.md).

## Hostinger websites with Zoer Connect (unreleased)

**Create Hostinger website → WordPress with Zoer Connect** (Hostinger connections, and Publish → More Hostinger options) creates a site ready for Push to live, on any connected Hostinger account: choose the account's hosting plan (plans of every connected account are in one list), a free temporary domain, an unassigned account domain or another owned domain, and confirm `CREATE <domain>`. Zoer then, on the host:

1. starts Hostinger's website setup with WordPress (`POST /api/hosting/v1/orders/{id}/onboardings`) and waits for it to complete;
2. uploads the pinned Zoer Connect release (0.9.1, SHA-256 checked) with Hostinger's file upload and activates it;
3. signs in as the generated administrator, generates the connection key in Tools → Zoer Connect and adds the site as a Zoer Connect site, so it appears in Push to live.

It takes about 5 to 15 minutes; progress, **Retry** (continues from the last finished step) and **Delete this site** are under *Websites created here*. The administrator gets a generated password that is kept only as a host-only secret until pairing finishes, then deleted; open the site's admin later through Hostinger. The administrator email defaults to the one used by the account's other WordPress sites. **Delete this site** asks for `DELETE <domain>` and permanently deletes only websites created here (`DELETE /api/hosting/v1/websites/{domain}`), with their Zoer Connect connection. **Empty website** keeps the earlier target for publishing through Hostinger's import. Needs the matching Zoer host (`/wordpress-manager/connections/:id/test-sites`).

**Existing Hostinger websites with Zoer Connect.** *Make a local copy* on a Hostinger website that has no Zoer connection checks, without a key, whether Zoer Connect is installed and active there (again every 10 minutes while the page is open; `POST /wordpress-manager/hostinger/zoer-connect-check`). When it is, **Connect automatically** signs in through Hostinger's one-click admin login, generates the connection key in Tools → Zoer Connect, turns on Pull and saves the site as a Zoer Connect site (`POST /wordpress-manager/sites/:id/connect-zoer-connect`); the key is never shown or logged. A new key replaces the site's previous one, so this only runs when pressed. Zoer also accepts a site whose WordPress address still says `http://` when it is connected over HTTPS. The **Development** tab of a live site lists its local copies (*Develop on this copy*) and offers *Make a local copy*, since plugins and themes are built on a local copy. Needs the matching Zoer host.

## One-press Push to live (unreleased)

**Push to live** is one form: *Code only* (chosen themes and plugins) or *Everything* (database, themes, plugins and media; live accounts stay), optional exclusions and database/address options under **Options**, then **Push to live** or **Test run**. One press starts three runs on the Zoer server that wait for each other, so nobody comes back to start the next step:

1. `transfer.push` with `exportPullId`, `previewId`, `autoSelect` and `finishAutomatically` is requested first, so Zoer asks for approval once, right away;
2. `transfer.local-export` (with `portableUrls`) exports the local site. First it runs the bundle command `wordpress.portable-urls` on the local site: theme and plugin text files that spell out the local site's own address (its Zoer address, `home` and `siteurl`; Site Editor patterns keep image and link URLs in full) get site-relative URLs (`https://<local host>/wp-content/a.jpg` → `/wp-content/a.jpg`, also JSON-escaped and protocol-relative forms), which work locally and on every live site. Zoer copies files byte for byte and Zoer Connect replaces addresses only in the database (WP Migrate DB Pro likewise copies theme and plugin files unchanged; it only filters a temporary copy of `wp-config.php`), so this is done on the source. Originals are kept in `/var/www/.zoer-portable/<export ID>/`; the export's summary names the count. The push still refuses a file that keeps a local address (for example one over 4 MiB);
3. `transfer.preview` with `exportPullId` waits for that export, then compares it with the live site.

The push waits for the export and the comparison, sends only the files the comparison found new or changed (and the database for *Everything*), approves its own staged import and finishes it. When nothing differs it ends as *Already up to date* and sends nothing. **Stop before going live so I can review** (under Options) keeps the old approve-then-Finish pause. A failed export or comparison fails the push without sending anything (the comparison records its failure; the dialog also withdraws a push left waiting). The dialog shows five stages (approve, export, compare, upload, update the live site) and can be closed: reopening it, or the line under **Local and live**, shows where the push is. Roll back and Clean up stay on the finished push. The approval Zoer shows for the push is the only confirmation (no address is typed). The address step adds `runtime.exec.v1` to `transfer.local-export` and the `wordpress.portable-urls` command, which needs the host's upgrade review (Extensions → Apply upgrade → Enable). A plugin update during a push makes Zoer ask for the approval again (it is bound to the plugin code); the run card then says *Approve again after the update*. A worker that is still starting (`sandbox-unavailable`, which Zoer retries within seconds) shows as *Starting*.

**Create a live site** (Local and live on a local site with no live site, when a Hostinger account is connected) is one process: choose the plan (preselected when there is one) with its generated temporary domain and press **Create and publish**. **Create and publish** starts the local export, the comparison and the push, and Zoer shows its approval for the push to that exact domain at once. That approval is the only confirmation: the website is created when it is approved (WordPress Manager then sends Hostinger's `CREATE <domain>` phrase itself), and declining it, or no answer within 15 minutes, cancels the three runs and creates nothing. The push (`siteId` `await:<domain>`, `confirmTarget` `https://<domain>`) waits on the Zoer server, up to 3 hours, until a Zoer Connect site with exactly that address is listed, binds to it and sends what the comparison (`transfer.preview` with the same `await:<domain>`, which waits the same way and needs no approval) finds the new WordPress lacks, finishing by itself; no page has to stay open. When the WordPress page next sees the paired site, it links a local site without a live site to it (`site-link:`). Plans saved by earlier builds still request their push when the website is ready. No manifest change: `await:<domain>` fits the existing `siteId` pattern (the run's site lock is on that name until it binds). The plan is a `go-live:<local site>` catalog record, so it carries on after a reload or in another tab (one push per plan); it is removed once its push succeeded. Everything pushes create the tables a new site lacks. **New site → Hostinger website** creates such a website without a local source. A website WordPress Manager created (its receipt matches the site's address and account and is finished) also has **Delete this website** in its site menu: the same `DELETE <domain>` phrase as *Websites created here*, a warning when it is a local site's main live site, and it leaves any card it was another live site on. A local site that already has a live site offers **Deploy to a new Hostinger website** under Local and live: the same process creates a separate website on a temporary domain and pushes everything into it, while the existing live site stays linked and unchanged (the new website is listed on its own; push to it later from its Transfers → Push). One such deployment runs per local site at a time.

**Overview and Caching.** Overview opens with a one-card site summary: WordPress (on a running local DDEV site with its update check in the same line: *Up to date* or *X available* with **Update**, which keeps the backup-first review), PHP, where it runs, plugin and theme updates, and for a live site the public website verdict, which opens **Caching**. Live sites have a **Caching** section (`caching` route) with the public website check (Recheck, Clear caches and recheck) and, for Hostinger websites, the hosting cache as three rows: Clear cache, Development mode (Turn on / Restore caching) and WordPress detection (Rescan). A local site's resources are folded under *Resources*.

**Site stacks.** A card holds a local site, its main live site and every other live site it was deployed to (`site-deploy:<live site>` records, any Hostinger account, each with its account badge), all selectable. Local and live lists the others under *Also live at* with Push, *Make main live site* and *Remove from card*; Push to live opens on the chosen one. **Rename card** (card menu) names the card (`site-group-name:<card>`) without changing the sites, their WordPress titles or Hostinger.

**Provider accounts.** Live sites show the Hostinger account they are on (from their Hostinger record, or the account Zoer created the website on), in the site list, the phone picker and the site header. The site list filter offers each connected account next to *All sites* and *Local only*; an account keeps its live sites together with their local copies. Provider accounts only connects accounts: creating, retrying and deleting websites is in **New site → Hostinger website** (an empty website for Hostinger's import stays under Publish → Other ways to publish). **New site → Blank local site** asks for one runtime (DDEV by default, or Playground) and has one Create button.

The live site's **Transfers → Push** uses the same form with a local-site picker; pushing a saved download of another site is under *Push a saved download instead*.

**Push to live from a chat.** A named Full-access Zoer chat that references the local site and `@wordpress` can run the same three actions; `transfer.push`'s description gives the recipe. `transfer.local-export` takes `code: { themes, plugins }` (folder slugs) for a Code only export instead of `exportOptions`, and a push without `importOptions` uses the dialog's: Code only's (review, late activation, kept active plugins and theme, database untouched), or for Everything the dialog's defaults as far as the live site's Zoer Connect supports them. A push missing `confirmTarget` or the replacement policy names the field and the live address it expects. Zoer allows a chat three plugin runs per message, exactly the export, comparison and push. Approve a Test run (`dryRun: true`) before a real push. No manifest capability change.

**Site page.** *Local and live* is the same card on Overview and on **Push & pull** (formerly *Publish*): the pair, Push to live, Pull from live, Compare, and the last push in one line; from a live site, its local copies. A live site's Push & pull adds its Zoer Connect tools (Download to Zoer, Find & replace, Back up database, Export), each opening Transfers on that tool. Hostinger-account publishing, new Hostinger websites and Hostinger backups are folded under *Other ways to publish*. Site Health is one summary line with only the checks that need attention; site details and resources are folded.

## Site page layout (unreleased)

Site names in the desktop list wrap to two lines, with the full name on hover. Standalone cards and grouped site rows use the same status dots, with the status shown on hover. For a standalone external site, use **Card menu → Edit name in Zoer** to save a display name. On phones, open **Site actions → Site name & URL**. Clearing the field restores the provider name.

**Site cards.** The desktop site list has collapse buttons and drag handles. Drag a handle to move a card, or focus it and press Up/Down; Escape cancels a drag. Order and collapsed state are saved in this browser, including when the list is filtered. The phone site picker follows the saved order. A standalone card shows its website’s favicon; a group uses its first site’s favicon by default. **Card menu → Choose card favicon** selects another member. Missing icons fall back to a globe. Favicons require the matching Zoer host’s read-only `/wordpress-manager/sites/:id/favicon` service, which returns bounded, cached images through the scoped bridge without changing the page’s image policy. This source change has not been deployed or qualified against a live Zoer instance.

A site's page has seven sections: **Overview** (Local and live, WordPress core updates, Site Health), **Plugins & themes** (one list with a Plugins | Themes switch), **Development**, **Publish** (Push to live and Hostinger publishing), **Backups** (download, automatic recovery points, restore into a new local site), **Activity** and **Security** (local DDEV sites; formerly *Scan & report*). Earlier routes keep working: `themes` opens the Themes half, `updates` and `history` open Activity.

- **Running transfers.** A banner above the sections names any transfer running on the site, its stage and progress. While a transfer writes to the site (a refresh into a local copy, a push, Find & Replace, an import control), plugin and theme changes, backups, Push/Pull, Stop and Move to trash wait for it. **View progress** opens Activity.

- **Kubernetes WordPress pilot (partial).** When the operator enables the runtime,
  copy and backup-restore dialogs offer **Kubernetes pilot** alongside DDEV. The
  pilot uses the same resumable, verified transfer protocol and preserves its
  local administrator on the default import path. Managed pilots can be transfer
  sources and linked refresh destinations. **Kubernetes pilot → Sleep settings**
  controls idle sleeping and browser wake without recreating the site. Inventory
  polling does not count as activity, and active or paused workflows block sleep
  and Stop. **Site actions → Move to trash** stops the pilot and takes its
  preview offline while preserving its volumes and address. **Trash → Restore**
  returns it to the list stopped. Pilot Trash has no automatic purge. On a host
  with pilot erasure enabled, **Delete everything** reviews and permanently
  reclaims both site volumes. Storage remains node-local, and admin auto-login and full computer
  tools are unavailable. Live qualification is recorded in Zoer's dated
  `output/ui-audit/2026-10-20-kubernetes-transfers/REPORT.json`.
- **Activity** gathers what used to be split across three places: running transfers with their controls, recent failures that can be retried (*Needs attention*), the transfer history for this site or all sites, plugin and theme change receipts, and Hostinger publishing receipts. Publish no longer repeats them.
- **Phones and narrow panels.** The site header scrolls away with the content; a sticky *Section* picker replaces the tab strip when the panel is narrower than the seven tabs. The phone site picker lists each live site followed by its local copies. Changing section starts at the top.
- **Plugin rows** keep the common change as a button; Delete and *Develop from a repository* are in the row's menu. Slug-only names are shown readably (UpdraftPlus, Twenty Twenty-Five). A stopped local site says to start it instead of listing nothing.
- Recovery points and transfer summaries read as text (*Before refreshing from live*, *45.8 MB*), every collapsible shows a chevron, and the scanner's capability check is cached for five minutes.

## Transfer review pass (0.12.2)

*Everything* pushes compare by SHA-256 and upload only the database and files that differ; Push to live, Pull from &lt;site&gt; and Transfers were reviewed and consolidated; local exports free earlier bridge stagings themselves and `wpcli.read` locks only itself. The read-lock change needs the host's capability review (Extensions → Enable). See [release notes](docs/releases/0.12.2.md).

## Stack files and theme Site Editor changes (0.12.0)

The **Development** tab exports a site's plugins and themes as `zoer-wordpress.json` (Playground source names: `wordpress.org/plugins`, `url` with `sha256`, `git:directory`), as a Playground blueprint or into a repository, and applies one from a repository, a GitHub link or a paste. A theme developed from a repository can save its Site Editor changes into the repository and remove matching Site Editor copies, and **Push to live** warns when Site Editor copies would not travel or would hide the update (Zoer Connect 0.7.0). Needs the matching Zoer host and upgrade review. See [release notes](docs/releases/0.12.0.md).

## Local ⇄ live and public verification (0.11.0, released with 0.12.0)

Every site's **Overview** starts with **Local and live**: **Push to live** (one guided dialog: readiness, *Code only* or *Everything*, export, compare, push, review, Finish; *Everything* replaces the live database, themes, plugins and media but keeps the live user accounts, core and must-use plugins, and by default compares by SHA-256 so only the database and files that differ are uploaded; while a transfer such as a refresh holds the local site, the dialog shows it and waits) and **Pull from live** (refresh the copy). After Finish, `publication.verify` checks what anonymous visitors receive (home and changed pages, desktop and mobile, changed CSS/JS) against Zoer Connect 0.6.0's publication identity and reports **Current on checked pages**, **Old content detected**, **Check failed** or **Not verifiable**, separately from the transfer result. **Clear caches and recheck** clears WordPress, hosting and CDN layers with separate receipts and rechecks with a bounded backoff. Needs the matching Zoer host (`endpoint-public` scope) and upgrade review. See [release notes](docs/releases/0.11.0.md) and [public verification](docs/public-verification.md). **Development** now builds themes as well as plugins (needs the matching Zoer host), and *Transfer history* is part of **Transfer & publish** (now **Activity**). Proposals: [portable site stack manifest](docs/proposals/site-stack-manifest.md), [theme development pathway](docs/proposals/theme-development.md) (steps 1–3 partly implemented).

## Repository plugin development (0.10.1)

Stable **0.10.1** publishes the repository development workflow as a normal GitHub Release. It upgrades both earlier stable installations and `0.10.1-dev` builds. See [release notes and installation](docs/releases/0.10.1.md).

Clone/import any plugin source through Zoer's Repos page. Open **WordPress → Plugin development**, choose the repository, then **Inspect repository and prepare build** for a root plugin. Inspection reads its PHP header, manifest, nested npm packages, `.nvmrc` and package-manager declarations. It proposes a build and a `dist/<slug>` install folder; enabling builds explicitly runs the selected scripts in a short-lived build container, or on an attached development computer if you choose one. The nested npm helper caches dependency installs, uses the declared pinned Node/npm pair when available, builds assets and stages a `.distignore` package. Custom commands/folders support other layouts.

Use **Create local WordPress site** or **Link site** for an existing local DDEV site, including a local copy of a live website. **Replace installed plugin** selects the existing folder and preserves activation when its code is updated. Review saved bytes, install and separately review activation for a new plugin. Edit through Repos Files/Chat/Terminal; build-on-save prepares changes, and **Review local update → Update local site** installs them. Build failures, stale reviews and changed site files block the update. Code rollback preserves current database content. Remote publishing remains the existing transfer workflow.

Builds use **Build job** by default and need no development computer. **Need a Terminal or Chat in these files? → Start development computer** adds one; repositories on build jobs keep building there. See [the step-by-step workflow and troubleshooting](docs/repository-development.md). After importing/installing or replacing a plugin, its **Development** action lives on **local site → Plugins → that plugin**. The linked repository is displayed there; an unlinked installed plugin offers **Develop from repository**, with the site and folder fixed.

The plugin owns the development interface and site linkage. The host supplies reusable `/repository-development` inventory, attached computer and build primitives under `workspace:repositories`; it does not grant Git provider credentials, Git publishing or arbitrary computer access. Existing repository/site links, job receipts and settings remain intact. Old Repos WordPress-development bookmarks open this plugin tab. No WordPress development tab remains in Repos.

## Backup restore compatibility (unreleased)

The data-only UpdraftPlus/Hostinger database converter accepts even-length `0x...` byte literals, including binary content hashes saved by Simply Static. It preserves their bytes in the guarded snapshot and continues to reject SQL expressions and malformed literals. This source fix requires a WordPress Manager package upgrade before it is available on a running installation. The UpdraftPlus upload picker still expects five components; split media archives must first be combined into one verified uploads archive without changing the originals.

## Features

Development source adds a **database-only refresh** for an existing linked DDEV
copy, preserving its files, local settings and optionally matching saved pages and
blocks. It takes a recovery backup and refuses design identity collisions. This
is not part of published 0.10.1 until a new package is installed. See the
[live-to-local refresh and code release workflow](docs/live-to-local-refresh.md).

Development source also adds **Code updates — keep live data** to the existing
Publish local changes interface. Select explicit themes/plugins, export and
compare their files, then publish through staged review. The worker refuses
database/media/environment resources and checks selected code for source URLs,
source paths and known credential patterns before creating an import. It keeps
unselected authentication integrations and destination settings. Saved block
content requires a separate content update. This is a development feature until
released; see the [code publication workflow](docs/code-publication.md).

- Hostinger overview offers **Make a local copy**, including connector/Pull setup and the existing verified-download-to-DDEV workflow.
- DDEV, Playground, Hostinger and Zoer Connect site inventory, previews and administrator handoffs.
- Local WordPress creation, start/stop, rename and recoverable removal.
- Hostinger account API/browser login, plan inventory, free temporary domain generation, reviewed website creation, cache purge/bypass and installation detection.
- UpdraftPlus five-component sets and Hostinger hPanel website `.tar.gz` + database `.sql.gz` backups restore into a new DDEV site (`backup.restore-local`); portable backups with optional Files retention.
- Core version checks, backup-before-update review and publishing preflight; plugin/theme search, install, activation, updates, removal and rollback safeguards.
- Opt-in resumable large-database exports with source-pause acknowledgement and table/row/part progress (Zoer Connect 0.5.0 and the matching Zoer host required).
- Pull, push, database filters, media/theme/plugin selection, serialized replacements, staged review, recovery, resumable progress, local copies and transfer history, all as this plugin's resumable actions (0.8.0).
- Inbound transfers checkpoint before download and final verification. On hosts with bounded file-set verification, large downloads verify in batches with file progress. A timed-out Pull or local export offers **Recover download** using its original ID and saved selection; completed files are reused, and an expired source requires a new pull.
- Existing isolated DDEV inventory, health, user, snapshot, backup and bounded WP-CLI actions.

Provider capabilities remain visible. Hostinger acceptance must be followed by content verification; hPanel remains a recovery/manual import fallback when an accepted import does not replace the site's root. A stopped/unsupported runtime does not gain operations simply by installing this plugin.

## Build and release

The [local Playground demo](docs/local-demo.md) runs the packaged workspace in Zoer’s development demo with a sample WordPress site on your machine.

```sh
bun install --frozen-lockfile
bun run sdk check
bun run typecheck
bun run test
bun run build
bun run zoer-plugin validate dist/package
bun run release
```

`dist/package` contains the manifest, workers, reviewed computer command resources (including the scanner runtime), and bundled `native/index.js` / `native/style.css`. `dist/release` contains a deterministic ZIP and digest descriptor. Push `v<manifest version>` to publish those assets through GitHub Actions (`release.yml` runs the same typecheck, tests, build and `validate` as `check.yml`, with the same Bun, 1.4.4 from `packageManager`). Releases are signed with the host's documented `ZOER_PLUGIN_SIGNING_KEY` and `ZOER_PLUGIN_KEY_ID` repository secrets; without both the release fails, unless it is started manually on the tag with `allow_unsigned` (`gh workflow run release.yml --ref v<version> -f allow_unsigned=true`). Private keys never belong in this repository. Workflow actions are pinned to commit SHAs. `zoer-plugin` is the CLI from `@zoer/plugin-cli`; run it under **Bun**.

Zoer can build a committed source through Repos → Plugin using `zoer-plugin.json`, or install the ZIP/GitHub release through Plugins. This plugin repository is public; its release artifacts are publicly readable. Review the added `workspace:native`, `workspace:wordpress` and repository-development `workspace:repositories` permissions. Use normal versioned upgrades/rollback, keeping `wordpress-manager` as the ID. The plugin negotiates WordPress host contract version 1; install the accompanying Zoer host changes first.

## WordPress-side plugins (`wordpress-plugins/`)

The PHP plugins installed *into* WordPress sites moved here from the Zoer repository (Zoer `docs/plugin-shared-services.md`, section 16.3, phase P1). Neither is part of the Zoer package built above: `scripts/build.ts` copies only `plugin/` and the native module, and `typecheck`/`test` cover only `src`, `tests` and `scripts`.

- `wordpress-plugins/zoer-connect` is a Git submodule pinned to the public [Zoer Connect repository](https://github.com/ahzs645/zoer-connect). Run `git submodule update --init wordpress-plugins/zoer-connect` after cloning. Connector changes, tests (`make test`), builds (`make build`), release tags and the update feed belong in that repository; commit here only to move the pin. `branch = main` allows an explicit `git submodule update --remote`.
- `wordpress-plugins/zoer-content-modules` is the standalone Content Modules plugin. Build and test it from its folder as its README describes (`php tests/package.php`, `node tests/upload.cjs`, `python3 build.py`, which writes `dist/zoer-content-modules-<version>.zip` plus a SHA-256 sidecar).

Zoer Connect **0.5.2** migrates WordPress update checks and downloads to the public `zoer-connect` GitHub Releases. Its final compatibility bridge remains in `zoer-connect-releases` for older installations; future connectors and release jobs use the source repository directly.

The submodule pin tracks the released Zoer Connect **0.10.0**, whose connection keys gain a separate **Code** permission, required in addition to Push for transfers that write plugins or themes (new keys start with it off; keys stored before 0.10.0 that have Push keep code access), and whose update manifests can carry an Ed25519 signature (see its `releases/0.10.0.md`). **0.9.1** replaces a request fence copied from another site (for example by a hosting backup restore) instead of stopping with "Existing MU fence differs". **0.9.0** fixes migration gaps found in a WP Migrate DB Pro review (source-pause exports import everywhere, 16 MiB rows, key reset protection, another installation's tables, JSON- and binary-aware replacement, subdirectory destinations, translations; see its `releases/0.9.0.md`). **0.8.0** added an optional release-candidate update channel (Tools → Zoer Connect → Settings → Updates). **0.7.0** added the read-only `GET /theme-overrides/<theme>` used by Push to live's Site Editor warning, **0.6.0** publication identity and per-layer cache receipts, and **0.5.4** the request-protection fix (after updating from 0.5.x, a destination's import setup must be confirmed again). 0.5.3, 0.7.0, 0.8.0, 0.9.0, 0.9.1 and 0.10.0 were released at the owner's direction without the live hosting/updater qualification that 0.5.1 and 0.5.2 received.

The Zoer Connect operating guide and the historical handoff are in [`docs/zoer-connect-operations.md`](docs/zoer-connect-operations.md) and [`docs/zoer-connect-handoff.md`](docs/zoer-connect-handoff.md). Agents editing an existing Zoer-managed DDEV site from outside Zoer use the [site-edit skill](.agents/skills/zoer-wordpress-site-edit/SKILL.md).

## Host API and reuse

Domain code is in `src/components/extensions`, `src/lib/queries`, `src/lib/wordpress-transfer` and the typed API client. All supported HTTP calls pass through `host.request("api.request", ...)` with the reviewed `/wordpress-manager` scope. WordPress-specific runtime calls use `/wordpress-manager/workspace`; no broad `/computers` or secrets endpoint is exposed. Downloads use existing exact-resource host links. Shared `@zoer/plugin-ui/controls` and `@zoer/plugin-ui/workspace` are supplied by Zoer at runtime; React and React Query share the host instances. Native UI is trusted code in the viewer's page, not an isolation boundary. Workers are separately isolated.

Other plugins can consume the host-owned `wordpress-site` adapter through an explicitly selected existing site, operation grants and `requiredAdapters`. Versioned operations cover public inspection, core status/check, extensions, health, backup metadata and sanitized deployment history. They do not grant production mutations or archive content. `wordpressSite(context, alias)` is available in the Zoer SDK for isolated workers. Trusted native plugins can use `createWordPressWorkspaceClient(host)` for the full typed WordPress API after reviewing `workspace:wordpress`; host confirmations and recovery checks still apply. the host's `examples/plugins/wordpress-maintenance` demonstrates a second consumer. Publishing/restores/core installation keep their reviewed workspace workflows.

See [Zoer's architecture guide](https://github.com/ahzs645/zoer/blob/main/docs/wordpress-plugin.md) for the exact contract and boundaries. The API types (`@zoer/api-types`), the shared UI declarations (`@zoer/plugin-ui`, types only, not host control implementations) and the `zoer-plugin` CLI (`@zoer/plugin-cli`) come from the published Zoer SDK release that the package.json `overrides` name (currently [sdk-v0.3.0](https://github.com/ahzs645/zoer-plugins/releases/tag/sdk-v0.3.0)), so builds need no sibling checkout. `bun run sdk check` verifies that every `@zoer/*` dependency resolves through one release; move to a new one deliberately with `bun run sdk use release <version>` and commit `package.json` with `bun.lock`.

## Verification

Unit tests cover transfer/replacement options, capability availability, grouping, lifecycle restrictions, clipboard parsing, progress/history labels and bridge cancellation/session fencing. The build rejects unexpected or dynamic native imports and local filesystem paths, and scopes plugin CSS including portaled dialog content. CI typechecks, tests, builds, validates and archives every push. Host tests cover runtime/upload restrictions, per-site operation grants/revocation, sanitized outputs and installed-worker file permissions. Browser integration is checked against Zoer's real cluster; UI unit stubs supply shared-module imports only.

Live testing against a real Zoer, including by an agent working inside a Zoer computer, follows [`docs/live-testing.md`](docs/live-testing.md): setup, dev-push installs and upgrade review, the test-site rules, the open tests and the `tools/live-gate/` helpers (API, snapshots, push/rollback controls, UI smoke check).

## One-operation local copies (0.5.8)

Hostinger and connected external sites expose **Overview → Make a local copy**. It, **Pull** beside a copy and a copy's **Pull from live** open one dialog, **Pull from <site>**, whose **Into** list holds the site's earlier copies and **A new local copy**. Without Zoer Connect, the setup steps open instead; connection status, downloads to the Zoer server and backups stay in **Transfers**, whose separate *Local copies* button is gone.
Choose a name or an existing copy to refresh, then create. The Zoer host must
provide `/connect/:siteId/copy-workflows`: the server persists the destination,
prepares a complete read-only Pull, verifies the download and runs the existing
DDEV import without a second browser action. Closing the dialog does not stop
work. After a backend restart, Resume continues the saved job. Pause and Cancel
are available during download; cancellation retains the paused Pull in advanced
transfers. Imports retain their existing backup, guards and retry behavior.

Unpaired sites show connector setup guidance and a **Restore from backup instead**
route to the supported UpdraftPlus or Hostinger backup import. Hostinger sites can open
WordPress through the existing authorized login flow. Automatic connector
installation/pairing and SSH-only exports are not implemented. A public URL or
hosting account connection alone cannot export the database. The finished copy
links to WordPress update checks and reviewed plugin activation. Source plugins
start inactive; email, cron and outgoing WordPress HTTP remain blocked locally.

## Matching website connections (0.5.9)

A Hostinger installation and an external Zoer Connect entry with the same HTTPS installation address appear as one website. Hostinger supplies hosting, admin, cache and publishing controls; the saved external connection supplies transfers, backups and local copies. Both existing deep links open the combined view. Local copies and transfer-history filters include either original connection.

Matching preserves installation paths and ports, and does not infer aliases from titles, `www`, redirects or hosting accounts. Multiple matches remain separate. **Show connections separately** / **Combine connections** saves a display preference in this browser. Credentials, permissions, backend IDs and historical job ownership are preserved; the backend and other plugins still see the original inventory entries. Transfers saved independently under the Hostinger connection can be accessed by showing connections separately.

## Shared host services (0.6.0)

0.6.0 moves WordPress Manager onto Zoer's generic plugin services (Zoer `docs/plugin-shared-services.md`, phase P2). It needs a Zoer release with the shared services (runtime operations S8/S9, OAuth browser sign-in S7a and endpoint keys S7b); older hosts refuse the manifest.

- **Permissions.** The WordPress-only names became the generic ones: `runtime:read`, `runtime:lifecycle`, `runtime:commands:read`, `runtime:snapshots`, `runtime:backups`. Zoer treats each pair as the same permission, so the rename alone needs no review. New and reviewed: `runtime:manage`.
- **Local site lifecycle.** New DDEV sites (`site.create`), Move to trash (`site.archive`), the **Trash** dialog (`sites.trash` with `includeArchived`, `site.restore`) and **Remove from Zoer** (`site.removal-plan`, then `site.remove`: `destructive`, approval always, the plan fingerprint and the typed phrase) run as plugin actions on `runtime.create/list/archive/restore/removal-plan/remove.v1`. Sites created by WordPress Manager are recorded as its own; older DDEV sites stay manageable because the DDEV connector allows adoption. Playground sites (a Docker profile, not a runtime connector) keep the workspace routes and the Zoer Computers trash.
- **Hostinger.** "Sign in with Hostinger" uses Zoer's connection dialog (`connections.connect`, alias `hostinger`, several accounts) and then loads the account's websites (`POST /wordpress-manager/connections/oauth`). Accounts already connected to WordPress Manager in Zoer can be loaded from the same panel. API tokens are unchanged. `hostinger.check` verifies one account through host bearer auth.
- **Zoer Connect sites.** "Connect existing site" adds the site as a Zoer endpoint (`endpoints.add`, alias `site`): Zoer confirms, probes the status route and keeps the key. `site.test` then applies the Zoer Connect checks; a site that fails them is offered for removal. Transfers, backups and local copies keep using the Zoer host routes, which read the same endpoints.
- **Workers.** Runtime refusals carry the next one-use ticket; inventories report a refused site and continue. WP-CLI arguments use the host's bounds (1–24 single-line arguments of at most 500 characters).

Transfers still run on the Zoer host (`/wordpress-manager/*`); moving them into this plugin is phase P3 (0.7.0, below).

## Plugin transfer engine (0.7.0)

0.7.0 adds a second implementation of transfers that runs inside this plugin on Zoer's shared services (Zoer `docs/plugin-shared-services.md`, phase P3). It needs the Zoer release with the P3 host changes (runtime transfer peers, `fileset.describe` block digests, runtime-only command bundles, removal-plan approval highlights, the `wordpress-manager.transfers-to-plugin` migration).

- **Engine switch, per site.** Every site stays on the **legacy** engine (Zoer host routes, unchanged) until the user switches that one site to the **plugin** engine in its transfer area and confirms it is a non-production test target. The choice is a catalog record `site-engine:<siteId>`; every plugin-engine action refuses a site without it, before any network call. Production sites are never switched implicitly.
- **Actions** (`worker/transfers.js`, resumable S1 slices; one transfer per site at a time through the lock `site-transfer:<siteId>`):
  - `transfer.pull` / `transfer.local-export` — Zoer Connect site or local DDEV site → verified, sealed file set (`site-export` file rules, S3 downloads, block digests converted to SHA-256) plus a `pull` catalog record.
  - `transfer.preview` — compares a pull with a destination (20 paths per request) and stores the classification for a selective push.
  - `transfer.push` / `transfer.replace` — external writes, approval always, resume manual after a restart: import manifest with 256 KiB block digests, `zbt1-v1` batch upload with the destination's cursor as authority, then the import steps; review and verification park the run (`needs-user`) until `transfer.push.control` approves, finishes or rolls back (resumable since 0.7.1: one approval drives a rollback or cleanup to its end).
  - `copy.local` — pull (or a given pull), new or refreshed DDEV site (S9), staging through the DDEV bridge (S3 runtime peer), the reviewed import scripts in `computer/wordpress/` (S8 `runtime.exec.v1`), its own address (S5), plugins inactive, HTTP check.
  - `backup.restore-local` — five-part UpdraftPlus set uploaded into a file set (`updraft-set` rules) restored into a new DDEV site; the database is converted to data-only SQL by `prepare-updraft.php` (a port of the host's Python preparation, checked against it by the parity harness).
- **Dry runs.** `dryRun: true` on every action: pull downloads into a scratch set and keeps nothing; push and replace build and check the plan and send nothing that writes; local copy restores into a scratch site `zoer-dryrun-<id>` that goes to the trash; restore inspects the archives and plans without creating a site.
- **Parity harness.** `bun tools/parity/transfers.ts --zoer <Zoer checkout>` runs both engines in one process against fake Zoer Connect sites (no servers, no network) and compares file sets byte for byte, import manifests, remote calls in order, destination results, the Updraft preparation and the import scripts. Unit tests (`tests/transfers.test.ts`) use the same fakes.
- **Migration.** `ZOER_URL=… ZOER_TOKEN=… bun tools/migrate-host-transfers.ts [--apply]` runs the operator migration (dry run by default): legacy pulls become retained file sets and `pull` records, profiles become presets, history, local-copy links, deployments and recovery points become catalog records. Engines are not switched by it.
- **New reviewed permissions:** `workspace:filesets`, `workspace:catalog`, `runtime:files`, `runtime:commands:write`, `routes:hosted` (+ `hostedRoutes` family `wp`), the two file rule sets and five runtime command bundles.

Known differences from the legacy engine: push batches are capped by the endpoint body limit (8 MiB − 128 KiB instead of up to 64 MiB); a retried upload slice re-reads the destination cursor first; pulls refuse executable files under `wp-content/uploads` that are not "silence" placeholders already at the pull (the legacy engine refused them only at local copy); artifact reuse between pushes and the remote pause during an import are not used; a remote DDEV site whose Zoer Connect reports its DDEV canonical home instead of the endpoint address is refused as "does not match this connection"; a database import must finish within one 14-minute command.

## Plugin transfer engine fixes (0.7.1)

0.7.1 is the result of the live gate runs of the plugin engine on Zoer Connect test sites. Same Zoer host requirements as 0.7.0. The permission fingerprint changes (upgrade review): `transfer.push.control` became resumable and `transfer.push` may write up to 12 MiB per slice (`worker:output:12582912`); the other output limits rose to 4 MiB, which Zoer does not fingerprint.

- **Prepare speed.** A pull or local export polls the source's export inside one slice until it is ready (no 2 s pause between steps, like the legacy runner), instead of one remote step per slice: a small dry run went from 905 slices / 80 min to 5 slices / about a minute.
- **Slice budgets.** Every slice counts its runtime calls (Zoer refuses the 251st `runtime.invoke` or runtime-peer request; the workers stop at 200 across all phases) and its stdout bytes against `maxOutputBytes` (host-call lines included; 80 KiB kept for the checkpoint). Long loops (preview pages, uploads, manifest declarations, bridge polling, local-copy plans) continue in the next slice instead of being cut off. Tested with a 20,000-file site.
- **Publish a local site.** A running local site's **Publish local changes** menu opens a chooser of existing paired Zoer Connect destinations, including saved endpoints absent from a hosting provider's current inventory. **Continue to Push** binds the export controls and source list to that local site. Prepare an export, compare/review the selected files and database options, request the push, confirm the destination, then verify and **Finish**. The separate hosting-account pathway remains available. Enable Push and private staging storage in the destination's WordPress **Tools → Zoer Connect** first; enabling them does not publish automatically.
- **Transfer format and progress.** Connect transfers use verified binary batches (negotiated up to about 8 MiB), rather than one HTTP upload per file or a Flatpak package. The destination still backs up, checks and applies files individually, and stages/activates database tables separately for recovery. Progress reports the current phase and its available file/table counters; upload completion is not publication completion. When a connector advertises `compactImportResponses`, workers request compact summaries; older connectors retain their full-response contract. This reduces response traffic, not the per-file recovery work or journal rewrite cost.
- **Local export inventory.** The fixed WP-CLI table/plugin/theme reads run in sequence. If an ended worker is still being cleaned up, only that exact temporary failure receives a bounded retry (35 seconds of waiting shared across the inventory). Generic failures, cancellation and unknown outcomes remain visible. This does not retry transfer writes or relax the host's worker guard.
- **Push idempotency.** The import is created in its own slice after a checkpoint with its ID and manifest digest; a retry or resume re-posts the identical manifest and Zoer Connect returns the same import. Finish first checks native status, so a lost acknowledgment of an already completed import can be reconciled without repeating the write. Import controls allow the same 8 MiB response bound as Push; an oversized acknowledgment asks for a status refresh rather than blindly retrying a supposed network failure.
- **Delete removes the site's export.** Deleting a pull or local export (`remove: true`) also removes the export on the site or DDEV bridge, so the site accepts the next export; failures to do so are shown.
- **Failed-run cleanup.** A failed pull or local export deletes its partial file set and the source's export and marks its record failed, like a cancel; failed runs are written to the transfer history.
- **Local exports.** The bridge gets the legacy route's body (`sourceUrl` = the site's Zoer address, the full-snapshot filters as an object); bridge refusals fail at once with the bridge's message, only transport errors retry.
- **Files Zoer Connect refuses.** Push and preview leave out files the destination's import would refuse (hidden files such as `.htaccess`, executable uploads, protected files; the rules of `StageStore::validateManifest`) and list them as "skipped: not accepted by Zoer Connect" in the plan, the review and the result. The WordPress-side rule is unchanged.
- **Resumable import controls.** One approved Roll back or Clean up drives every rollback phase (`rollback_reset` … `rolled_back`) or cleanup batch to its end across slices, continuing a rollback from wherever it stopped. Finished push cards follow a later rollback or cleanup of their import.
- **Clean failures.** A definite refusal by the site (an HTTP error answer) ends a push or control with a failure result and the site's message instead of "outcome unknown"; a refused import still before the fence is cancelled and cleaned up in the same run. The push dry run lists tables the destination lacks while "Create missing tables" is off.
- **Pause during upload.** Upload and import stretches end every 30 s and at the end of the upload, so a pause parks the push within about 30 s instead of at review.
- **Review.** The review reason lists the skipped files and reads as sentences; the run card lists them too. The preview's result is its summary.
- **Site paused by a transfer.** The transfer dialog and its run cards open even while a push or rollback fences the site; Recent transfers keeps failures of the last seven days.

## One transfer engine (0.8.0)

0.8.0 removes WordPress Manager's dependence on Zoer's legacy WordPress transfer engine, which Zoer deletes in phase P4 (Zoer `docs/plugin-shared-services.md`, section 16.5). Every managed site uses the plugin transfer engine of 0.7.x. Same Zoer host requirements as 0.7.0; run Zoer's data migration `wordpress-manager.transfers-to-plugin` (or `tools/migrate-host-transfers.ts --apply`) before Zoer removes the legacy engine so earlier transfers stay visible. The permission fingerprint is unchanged (checked with Zoer's `computePermissionFingerprint`: no upgrade review).

- **No engine switch.** The per-site "Transfer engine" control, its typed-host confirmation and the "Plugin engine (test)" badge are gone. The workers no longer read `site-engine:<siteId>` records or refuse a site with `engine_legacy`: pull, local export, preview, push, Find & Replace, import controls, local copy and backup restore work on any managed site. Leftover `site-engine:` records are deleted by the UI once per page load; nothing depends on them.
- **No legacy transfer routes.** The UI no longer calls Zoer's legacy pulls, local exports, pushes and replacements, transfer profiles, transfer history, local copies, copy workflows, pull download tickets, backup restores or the Playground UpdraftPlus import. `tests/host-routes.test.ts` fails if any shipped source references them. The remaining host calls are `/wordpress-manager/sites*`, `/security-sites`, `/connections*` (with `/oauth`), `/connect/:siteId` (+ `/test`), `/hostinger/websites`, `/deployments*`, `/recovery-points`, `/extension-search`, `/extension-actions/*`, `/admin-link` and `/workspace/*` (contract, connectors, Playground computers and login handoffs).
- **Replacements.** Site transfers show their run cards (the site page summary, the Transfers dialog); the Backups tab lists downloads from `pull:` records; the Transfer history tab lists `history:` records (migrated ones are marked "Earlier engine") merged with recent runs; "Make a local copy" uses `copy.local`; "Restore from backup" uses `backup.restore-local` (DDEV only: the Playground restore was a legacy route and is gone).
- **Inventory for the transfer panels.** Zoer Connect sites: `site.test` with `diagnostics: true` reads the site's `/diagnostics` through its endpoint (output limit raised to 2 MiB, below the fingerprinted 4 MiB). Local DDEV export sources: three bounded `wpcli.read` runs (`db tables`, `plugin list`, `theme list`), each with its own lock (`readId`), so reads neither wait for the site's transfers nor refuse one another; post types are not in the bridge's read-only WP-CLI allowlist, so local sources cannot filter by post type.
- **Migrated data.** Migrated pulls and local exports (`fs_<pullId>` + `pull:` records, `engine: "legacy-migrated"`) are ready push and copy sources, with or without the `status` field. Migrated `local-copy:` records are listed and can be refreshed; `site-link:` records group local copies under their source site in the sidebar (after Zoer P4, `/sites` always returns `sourceSiteId: null`). Migrated `deployment:` and `recovery-point:` records supplement Zoer's deployment receipts and the Hostinger recovery points; a newly recorded recovery point is also kept in the catalog because Zoer's site details never listed them.
- **Deployments** (DDEV → Hostinger publish, plan/apply/verify) still run on Zoer's `/wordpress-manager/deployments*` routes. They never used the legacy push engine (they upload a DDEV export bundle to Hostinger and call Hostinger's WordPress import), so they cannot move onto `transfer.push`, which imports into Zoer Connect sites.
- **Parity harness.** `tools/parity/transfers.ts` is historical and pinned to Zoer `6b614068` (the last commit before P4 deleted the legacy engine); with a later checkout it exits and says so.

Risks: restore and `copy.local` were not gate-tested on live sites before the switch; every site, including any production site, now runs pushes and Find & Replace through the plugin engine (each still needs Zoer's approval and stops for review before activating).

## Backup, logs and local tooling (0.9.0)

0.9.0 adds Hostinger backup restore, extension controls and saved update receipts, and the local scan/report and isolated profiling interface below. The scanner interface requires the matching reviewed Zoer host capability; upgrading this package alone does not install it.

## Hostinger backup restore

**New site → Restore from backup → Backup format → Hostinger** accepts the matching website `.tar.gz` archive and MariaDB `.sql.gz` dump downloaded from hPanel. Choose both original filenames from the backup folder; the account, domain and timestamp must match. Each file is limited to 1 GiB and the pair to 2 GiB. Verified uploads resume when the same files are chosen after a reload. The dry run inspects the archive without creating a site; large archive counts are explicitly partial, and SQL validation happens during the actual restore.

The real restore uses the existing DDEV local-copy guard, administrator preservation, staged table cutover, serialized URL replacement, content checksums and HTTP verification. It accepts exactly one standard-root WordPress installation and one database with InnoDB tables and literal INSERT values. It rejects multisite, nested installations, links, special files, unsafe paths, executable uploads, unsupported SQL, files over 64 MiB, expanded archives over 2 GiB and databases over 512 MiB. Uploaded configuration and SQL are never evaluated. The destination uses its installed WordPress core; archived core, server configuration, hidden configuration, cache/drop-ins, must-use plugins, Zoer Connect and known archived database-backup folders are omitted. Restored plugins begin inactive; email, cron and outbound WordPress HTTP stay disabled locally. Review core/theme/plugin compatibility before publication.

This adds the `hostinger-backup` file rules and a reviewed `wordpress.hostinger.prepare` runtime command bundle. Install through the normal plugin upgrade review; it needs no Zoer backend deployment. Existing Updraft uploads and restore runs remain compatible.

## Local copy and restore settings

Make a local copy and Restore from backup show their settings as collapsible panels with one-line summaries, like WP Migrate: **Database**, **Find & Replace**, **Files** and **After the import**. Run cards list their stages (pull, check, create, stage, import, place files, verify) and, when finished, the import summary (tables, rows, URL replacements, users, converted collations).

**What to copy** (`copy.local`, unreleased). A local copy or refresh takes WP Migrate's pull settings; every choice is checked by the worker (`copy.js` `copyOptions`) before anything changes, and the dialog shows the same refusals before you start. Settings can be saved by name and loaded for any site (`refresh-preset:` catalog records).

| Setting | Input | Notes |
|---|---|---|
| Database / files | `scope`: `complete`, `database`, `files` (and the earlier `without-media`) | Refresh only for anything but `complete`. `files` refreshes themes, plugins and media and keeps the database and settings. |
| Media | `media`: `all`, `since-last`, `none` | `since-last` (refresh only) downloads uploads changed since the newest download of the site with media and places them beside the copy's own. |
| Themes, plugins | `themes`, `plugins`: `{ mode: all\|active\|selected\|except, items }` | Only those folders are placed; the others stay as they are. |
| Remove deleted files | `removeStale` | Refresh only. In each theme and plugin folder placed, local files the source no longer has are deleted after placing (`finish-copy.php` from the placed-file list). Hidden files and folders (such as `.git`), `node_modules` and logs, which Zoer Connect never exports, are kept; single-file plugins, uploads, must-use plugins and folders the source did not send are untouched. |
| Database filters | `database`: `excludeRevisions`, `excludeSpam`, `postTypes`, `tables` | Unselected post types are removed from the copy, as in WP Migrate. `tables` is refresh-only and must include `posts` (and `options` unless database-only); other tables stay local. |
| Active plugins | `activePlugins`: `none`, `local`, `source` | Full copies only. `none` (default) leaves every plugin inactive; `local` keeps the copy's activation (refresh); `source` takes the live site's list. Outgoing mail and HTTP stay blocked and cron stays off either way. |
| Find & replace | `replacements`: `paths`, `custom` | After the address rules: the source's `ABSPATH` → `/var/www/html` (plain and JSON-escaped), then up to 40 custom rows (literal, case-insensitive literal, or delimited regex) in order, inside serialized values too. |
| Pace | `pace`: `gentle` | Two chunks per request and a pause between slices, for shared hosts (also on `transfer.pull`). |

A copy from an existing download (`pullSetId`) keeps that download's selection; only the import options apply to it. A copy removes its own export from the source once its download is verified, so sources that allow one export at a time (Zoer Connect before 0.6) accept the next refresh. Translations need the `languages` capability (Zoer Connect 0.9.0). Multisite networks are not supported yet; see [the multisite proposal](docs/proposals/multisite-local-copies.md).

**User accounts** (`users` input of `copy.local` and `backup.restore-local`):

- `local` (default, the earlier behavior): the source's `users` and `usermeta` tables are not imported. Posts are assigned to the local administrator and comments keep no account (`user_id` 0).
- `source`: users and user meta are copied with their IDs, so authors, comments and plugin tables that reference users (memberships, sign-in links) stay consistent. As in WP Migrate, user meta keys and the roles option that start with the source table prefix take the local prefix; the source's roles are used when they define `administrator`. Login sessions, application passwords and earlier local-admin markers are dropped. The local DDEV administrator is added back with its own ID, or the next free ID, and the login `zoer-local-admin` and an `@localhost.invalid` address when the source already uses its login or e-mail. It is marked with `zoer_local_administrator` so later refreshes find it again, and `wordpress.copy.finish` checks that account by ID. Zoer's DDEV Admin handoff keeps signing in (live-tested: it chose the local `admin`, not the copied lowest-ID administrator).

- `exact`: like WP Migrate's default, the source's users and user meta replace the local ones exactly, with the same prefix rewrite and dropped sessions, application passwords and markers, but no local administrator is added. You sign in with the source's logins.

In both copying modes the importer checks, before the cutover, that Zoer's Admin button can still sign in. The DDEV bridge signs in as the `admin` login when it exists (which must then be an administrator) or else as the only administrator. If neither holds, the run stops with a message naming the problem and nothing is replaced.

The importer (`import-copy.php`, rules in `LocalCopyRules.php`) replaces the source address in one longest-match pass across both schemes and the protocol-relative, JSON-escaped (`\/`) and URL-encoded forms, so a local address that contains the source host is never rewritten twice. Values without a match pass through unchanged at any size; matching values are rewritten up to 16 MiB, including inside serialized data. Post GUIDs are kept. The copy sets `blog_public` to 0 and keeps its own `home`, `siteurl`, admin e-mail, cron and upload paths. After the HTTPS check, `wordpress.copy.finish` drops the `zc_b_*` tables the cutover set aside. A refresh already takes a DDEV backup first.

**Collations.** Local copies and backup restores (UpdraftPlus and Hostinger dumps go through the same importer) create each staged table from the source's `CREATE TABLE` after its DDL checks. A `COLLATE` the local server does not report in `SHOW COLLATION` is then rewritten to the closest one it has (`LocalCopyRules::collationFallbacks`): MySQL 8's case-insensitive `_0900_` collations, such as `utf8mb4_0900_ai_ci`, become `utf8mb4_unicode_520_ci`, else `utf8mb4_unicode_ci`; the case-sensitive and binary ones become `utf8mb4_bin`; and, as in WP Migrate, `utf8mb4_unicode_520_ci` becomes `utf8mb4_unicode_ci` on servers without it. Only collation names change, quoted text and identifiers are left alone, and the rewritten DDL passes the same checks again. The import summary and run card list each conversion with its table count. A collation without a supported fallback stops the import before any table is staged.

## Updates and extension logs

**Plugins & themes** shows the supported Activate, Deactivate and Update actions on each row, with Delete in the row's menu. Delete uses the existing reviewed `uninstall` plan, confirmation and recovery workflow. Active themes cannot be deleted or deactivated; must-use plugins and drop-ins have no mutation controls. Available updates and automatic-update On/Off values come from the provider inventory. Missing policy values say **Not reported**; changing automatic-update policy remains in WordPress or the hosting dashboard. Security claims require a provider check; unscanned inventory on a local site says known vulnerabilities haven't been checked, with a link to **Security**.

**Overview** shows managed DDEV core updates and their latest operation. **Activity** lists saved extension-change receipts for the selected website and its explicitly matched connections. Receipts include requested/completed times, operation, extensions, status and expandable details, with plugin/theme filters and refresh. A queued Hostinger request says **Accepted · waiting for verification**. Direct WordPress/hPanel changes and failed extension requests are not included in this receipt list (failures remain in Zoer's audit log); core history is limited to its latest operation. Website health after a change is not recorded in these receipts. Opening Activity does not run Site Health.

## External security scanning component

`security/zoer-wordpress-security` is a pinned submodule of our independent, private [Zoer WordPress Security repository](https://github.com/ahzs645/zoer-wordpress-security). Initialize it with `git submodule update --init security/zoer-wordpress-security` when your Git credentials can read that repository. CI does not initialize the private submodule: `security/runtime/` commits the reviewed ZIP and its source/version/digest descriptor. Builds verify its full SHA-256 and size against the reviewed constants, and `sourceCommit` against the pinned Git submodule. With scanner source initialized, builds also rebuild deterministically and require identical ZIP and descriptor bytes. Updating the scanner requires reviewing and refreshing its source pin, committed artifact and digest constants together; the Zoer host must approve that runtime digest separately. No CI credential or automatic upstream download is added. Its standalone entry point is `python3 tools/security-scan.py --help`; see the component README for private snapshot, direct database, pinned AMWScan and official core checksum inputs.

The public plugin's committed runtime ZIP contains readable scanner Python sources, bundled open-source tooling and licenses. Private access to the scanner repository does not make the packaged runtime code private. The runtime contains no site snapshots, scan reports or credentials. Tailwind excludes security tooling sources so initializing the private source does not alter native UI styles.

The standalone CLI scans snapshots and explicitly selected existing databases without executing uploaded WordPress configuration/plugins. Findings and per-check coverage stay separate; failed, skipped, truncated and unavailable checks never produce a clean verdict. It has no automatic cleanup or account deletion. Reports, website source archives and credentials must remain outside Git and the site's public filesystem.


## Local scan, review and performance interface

0.9.1 packages scanner runtime **0.2.2** with exact Linux mount checks for quarantine. Two separate bind mounts can share a device number and still reject an atomic rename, so the runtime checks the kernel mount identities and rejects a selected plugin directory containing a mount boundary. A supported DDEV host storage layout uses one shared parent mount, with the webroot and private recovery directory beneath it; private recovery stays outside the webroot. Host provisioning owns that persistent layout. Installing this plugin alone does not remount an existing site, and the UI continues to use the host's actual quarantine capability and refusal reason.

**Security** (formerly *Scan & report*) is a local DDEV workspace. It requires the corresponding Zoer host security runtime; upgrading this UI package alone does not install that host capability. Hosts without the endpoint show an upgrade-required message. External/provider sites retain the existing pull or restore to local-copy workflow and do not receive a direct scan control.

Choose files, database and core checks, then **Run scan** for read-only inspection. Reports retain progress/history, per-check coverage/errors, findings and a full JSON download. Incomplete coverage stays prominent; no-findings results apply only to the checked scope. Core detections are grouped separately only when the host verifies the exact scanned file hash against an official checksum. Existing Databases navigation reuses its inventory entry; phpMyAdmin appears only when the host supplies a supported service link. Direct Security bookmarks and its site refresh use metadata-only local inventory (arriving from another section keeps the full site list, with status from the metadata-only list); opening it does not bootstrap site PHP, create a database or run Site Health. Normal WordPress inventory/overview inspection can execute site PHP.

Remediation is separate from scanning. **Review quarantine** is offered only for eligible plugin-file findings; **Review core repair** requires a reported core mismatch or missing file. Quarantine remains partial where the runtime cannot move files atomically into private storage; its control is disabled with the filesystem reason while core repair stays separate. The host prepares an exact file manifest and fingerprint. Core plans show the bound WordPress release, version-file baseline, missing-file state and replacement byte digests. Applying it requires the matching typed phrase. Findings never trigger automatic cleanup. Action history includes the recorded remediation status, scope, errors and private recovery location, including imported operator actions when the host supplies them.

**Tooling versions** distinguishes installed, repository and runtime versions/digests and supports an explicit upstream version check. Checking does not install scanner updates. **Performance profile** is opt-in isolated WP-CLI tooling: enable it, then run Stage or Hook profiling. It executes the local site's WordPress code and does not install a WordPress plugin. The compatible pinned official profile-command **2.1.5** supports Stage and Hook with WP-CLI **2.12.0**; Queries remains unavailable with a compatibility explanation. Stage output can still report database timing and query counts. Saved profile summaries show rounded timing and query/row counts; detailed rows are expandable and Download profile preserves the raw JSON values and tooling metadata. No global WP-CLI upgrade or automatic production deployment is performed.

## Refresh an existing copy without media

In a linked local site's **Overview → Pull from live**, select **Database and code — keep existing media**.
This refreshes the complete database plus themes/plugins and excludes uploads from the remote
export, verified file set and placement step. It is available only for an existing completed copy
of the same source. The existing integrity-checked recovery backup runs before changes.
Source accounts can be copied while retaining the local administrator. Plugins start inactive
and the local outbound/cron guard stays in place. Core, must-use plugins and local configuration
remain managed by the local runtime. Existing local files absent from the export are not deleted.

Qualified on the named OTE local copy on 2026-10-18: 2,034 artifacts / 94,007,105 bytes,
no uploads in the export, successful import and unchanged uploads metadata fingerprint.
Desktop/phone refresh-scope switching and source-account controls were exercised through Expect.
